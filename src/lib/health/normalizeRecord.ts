import { createHash } from "node:crypto";

import { isSupportedAsleepSleepValue, mapAppleTypeToMetric } from "@/lib/health/metricMappings";
import type { NormalizedHealthRecord } from "@/types/health";

export type RawAppleInput = {
  appleType: string;
  sourceName: string | null;
  unit: string | null;
  valueText: string | null;
  startDate: string;
  endDate: string;
};

export type NormalizeFailureReason =
  | "unsupported_type"
  | "unsupported_sleep_value"
  | "invalid_date"
  | "invalid_interval"
  | "invalid_value"
  | "invalid_workout_duration";

function parseDate(input: string): Date | null {
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}

function normalizeNumericValue(rawValue: string | null): number | null {
  if (rawValue === null || rawValue.trim() === "") {
    return null;
  }

  const parsed = Number(rawValue);
  return Number.isFinite(parsed) ? parsed : null;
}

function computeSleepHours(startAt: Date, endAt: Date): number | null {
  const ms = endAt.getTime() - startAt.getTime();
  if (ms <= 0) {
    return null;
  }

  return ms / 1000 / 60 / 60;
}

function normalizeWorkoutUnit(rawUnit: string | null): "min" | "hr" | "s" | null {
  if (!rawUnit) {
    return null;
  }

  const unit = rawUnit.trim().toLowerCase();

  if (unit === "min" || unit === "mins" || unit === "minute" || unit === "minutes") {
    return "min";
  }

  if (unit === "hr" || unit === "hrs" || unit === "hour" || unit === "hours") {
    return "hr";
  }

  if (unit === "s" || unit === "sec" || unit === "secs" || unit === "second" || unit === "seconds") {
    return "s";
  }

  return null;
}

function normalizeWorkoutMinutes(valueNumber: number | null, unit: string | null, startAt: Date, endAt: Date): number | null {
  const normalizedUnit = normalizeWorkoutUnit(unit);
  if (valueNumber !== null && valueNumber > 0 && normalizedUnit) {
    if (normalizedUnit === "min") {
      return valueNumber;
    }

    if (normalizedUnit === "hr") {
      return valueNumber * 60;
    }

    return valueNumber / 60;
  }

  const fallbackMinutes = (endAt.getTime() - startAt.getTime()) / 1000 / 60;
  if (fallbackMinutes > 0) {
    return fallbackMinutes;
  }

  return null;
}

function buildSourceRecordKey(input: {
  appleType: string;
  sourceName: string | null;
  startAt: Date;
  endAt: Date;
  valueText: string | null;
  valueNumber: number | null;
}): string {
  const payload = [
    input.appleType,
    input.sourceName ?? "",
    input.startAt.toISOString(),
    input.endAt.toISOString(),
    input.valueText ?? "",
    input.valueNumber === null ? "" : String(input.valueNumber)
  ].join("|");

  return createHash("sha256").update(payload).digest("hex");
}

export function normalizeAppleInput(raw: RawAppleInput): {
  record: NormalizedHealthRecord | null;
  reason: NormalizeFailureReason | null;
} {
  const metricType = mapAppleTypeToMetric(raw.appleType);
  if (!metricType) {
    return { record: null, reason: "unsupported_type" };
  }

  const startAt = parseDate(raw.startDate);
  const endAt = parseDate(raw.endDate);

  if (!startAt || !endAt) {
    return { record: null, reason: "invalid_date" };
  }

  if (endAt < startAt) {
    return { record: null, reason: "invalid_interval" };
  }

  let valueText = raw.valueText;
  let valueNumber = normalizeNumericValue(raw.valueText);
  let unit = raw.unit;

  // v0.1.1 sleep rule: keep asleep-only values and store duration in hours.
  if (metricType === "sleep_duration") {
    if (!isSupportedAsleepSleepValue(valueText)) {
      return { record: null, reason: "unsupported_sleep_value" };
    }

    valueNumber = computeSleepHours(startAt, endAt);
    if (valueNumber === null) {
      return { record: null, reason: "invalid_interval" };
    }
    unit = "h";
    valueText = "asleep";
  }

  if (metricType === "workout") {
    valueNumber = normalizeWorkoutMinutes(valueNumber, unit, startAt, endAt);
    if (valueNumber === null) {
      return { record: null, reason: "invalid_workout_duration" };
    }
    unit = "min";
  }

  if (metricType !== "sleep_duration" && metricType !== "workout" && valueNumber === null) {
    return { record: null, reason: "invalid_value" };
  }

  const sourceRecordKey = buildSourceRecordKey({
    appleType: raw.appleType,
    sourceName: raw.sourceName,
    startAt,
    endAt,
    valueText,
    valueNumber
  });

  return {
    reason: null,
    record: {
      sourceRecordKey,
      appleType: raw.appleType,
      metricType,
      sourceName: raw.sourceName,
      unit,
      valueNumber,
      valueText,
      startAt,
      endAt
    }
  };
}
