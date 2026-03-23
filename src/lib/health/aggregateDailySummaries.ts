import { addDays, eachDayOfInterval, format, startOfDay } from "date-fns";

import { db } from "@/lib/db";
import { computeReadinessStatus } from "@/lib/health/readiness";
import type { ImportDateRange } from "@/types/health";

type TimeInterval = {
  start: Date;
  end: Date;
};

type AggregationBucket = {
  date: Date;
  sleepIntervals: TimeInterval[];
  heartRate: number[];
  restingHeartRate: number[];
  hrv: number[];
  respiratoryRate: number[];
  wristTemp: number[];
  steps: number[];
  activeEnergy: number[];
  workoutMinutes: number[];
};

function average(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function sum(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  return values.reduce((acc, value) => acc + value, 0);
}

function createBucket(date: Date): AggregationBucket {
  return {
    date,
    sleepIntervals: [],
    heartRate: [],
    restingHeartRate: [],
    hrv: [],
    respiratoryRate: [],
    wristTemp: [],
    steps: [],
    activeEnergy: [],
    workoutMinutes: []
  };
}

function dateKey(date: Date): string {
  return format(startOfDay(date), "yyyy-MM-dd");
}

function resolveBucketDate(metricType: string, startAt: Date, endAt: Date): Date {
  return startOfDay(metricType === "sleep_duration" ? endAt : startAt);
}

function clipIntervalToDay(interval: TimeInterval, dayStart: Date): TimeInterval | null {
  const dayEnd = addDays(dayStart, 1);
  const clippedStart = interval.start > dayStart ? interval.start : dayStart;
  const clippedEnd = interval.end < dayEnd ? interval.end : dayEnd;

  if (clippedEnd <= clippedStart) {
    return null;
  }

  return {
    start: clippedStart,
    end: clippedEnd
  };
}

function mergeIntervals(intervals: TimeInterval[]): TimeInterval[] {
  if (intervals.length <= 1) {
    return intervals;
  }

  const sorted = [...intervals].sort((a, b) => a.start.getTime() - b.start.getTime());
  const merged: TimeInterval[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i += 1) {
    const current = sorted[i];
    const previous = merged[merged.length - 1];

    if (current.start <= previous.end) {
      if (current.end > previous.end) {
        previous.end = current.end;
      }
      continue;
    }

    merged.push(current);
  }

  return merged;
}

function mergedSleepHours(intervals: TimeInterval[]): number | null {
  if (intervals.length === 0) {
    return null;
  }

  const merged = mergeIntervals(intervals);
  const totalMs = merged.reduce((acc, interval) => acc + (interval.end.getTime() - interval.start.getTime()), 0);

  return totalMs > 0 ? totalMs / 1000 / 60 / 60 : null;
}

export async function aggregateDailySummaries(dateRange: ImportDateRange | null): Promise<void> {
  let from: Date | null = null;
  let toExclusive: Date | null = null;

  if (dateRange) {
    from = startOfDay(dateRange.min);
    toExclusive = addDays(startOfDay(dateRange.max), 1);
  }

  const records = await db.healthRecord.findMany({
    where:
      from && toExclusive
        ? {
            AND: [
              {
                startAt: {
                  lt: toExclusive
                }
              },
              {
                endAt: {
                  gte: from
                }
              }
            ]
          }
        : undefined,
    orderBy: {
      startAt: "asc"
    }
  });

  if (records.length === 0) {
    return;
  }

  let minBucketDateMs = Number.POSITIVE_INFINITY;
  let maxBucketDateMs = Number.NEGATIVE_INFINITY;

  for (const record of records) {
    const bucketDate = resolveBucketDate(record.metricType, record.startAt, record.endAt);
    const bucketDateMs = bucketDate.getTime();

    if (bucketDateMs < minBucketDateMs) {
      minBucketDateMs = bucketDateMs;
    }
    if (bucketDateMs > maxBucketDateMs) {
      maxBucketDateMs = bucketDateMs;
    }
  }

  if (!Number.isFinite(minBucketDateMs) || !Number.isFinite(maxBucketDateMs)) {
    return;
  }
  if (minBucketDateMs > maxBucketDateMs) {
    throw new Error("Aggregation failed: invalid bucket date interval.");
  }

  const minBucketDate = new Date(minBucketDateMs);
  const maxBucketDate = new Date(maxBucketDateMs);

  const buckets = new Map<string, AggregationBucket>();

  for (const day of eachDayOfInterval({ start: minBucketDate, end: maxBucketDate })) {
    buckets.set(dateKey(day), createBucket(day));
  }

  for (const record of records) {
    // v0.1.1 rule: sleep is assigned to wake-up day (local endAt day).
    const bucketDate = resolveBucketDate(record.metricType, record.startAt, record.endAt);
    const bucket = buckets.get(dateKey(bucketDate));
    if (!bucket) {
      continue;
    }

    if (record.metricType === "sleep_duration") {
      const clipped = clipIntervalToDay(
        {
          start: record.startAt,
          end: record.endAt
        },
        bucket.date
      );

      if (clipped) {
        bucket.sleepIntervals.push(clipped);
      }
      continue;
    }

    if (record.valueNumber === null) {
      continue;
    }

    switch (record.metricType) {
      case "heart_rate":
        bucket.heartRate.push(record.valueNumber);
        break;
      case "resting_heart_rate":
        bucket.restingHeartRate.push(record.valueNumber);
        break;
      case "hrv_sdnn":
        bucket.hrv.push(record.valueNumber);
        break;
      case "respiratory_rate":
        bucket.respiratoryRate.push(record.valueNumber);
        break;
      case "wrist_temperature":
        bucket.wristTemp.push(record.valueNumber);
        break;
      case "steps":
        bucket.steps.push(record.valueNumber);
        break;
      case "active_energy":
        bucket.activeEnergy.push(record.valueNumber);
        break;
      case "workout":
        bucket.workoutMinutes.push(record.valueNumber);
        break;
      default:
        break;
    }
  }

  const summaries = Array.from(buckets.values())
    .map((bucket) => {
      const sleepHours = mergedSleepHours(bucket.sleepIntervals);
      const heartRateAvg = average(bucket.heartRate);
      const restingHeartRateAvg = average(bucket.restingHeartRate);
      const hrvAvg = average(bucket.hrv);
      const respiratoryRateAvg = average(bucket.respiratoryRate);
      const wristTempAvg = average(bucket.wristTemp);
      const stepsTotal = sum(bucket.steps);
      const activeEnergyTotal = sum(bucket.activeEnergy);
      const workoutMinutesTotal = sum(bucket.workoutMinutes);

      const hasAnyMetric =
        sleepHours !== null ||
        heartRateAvg !== null ||
        restingHeartRateAvg !== null ||
        hrvAvg !== null ||
        respiratoryRateAvg !== null ||
        wristTempAvg !== null ||
        stepsTotal !== null ||
        activeEnergyTotal !== null ||
        workoutMinutesTotal !== null;

      if (!hasAnyMetric) {
        return null;
      }

      return {
        date: bucket.date,
        sleepHours,
        restingHeartRateAvg,
        heartRateAvg,
        hrvAvg,
        respiratoryRateAvg,
        wristTempAvg,
        steps: stepsTotal === null ? null : Math.round(stepsTotal),
        activeEnergyKcal: activeEnergyTotal,
        workoutMinutes: workoutMinutesTotal,
        readinessStatus: computeReadinessStatus({
          sleepHours,
          restingHeartRateAvg,
          hrvAvg
        })
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const intervalStart = startOfDay(minBucketDate);
  const intervalEndExclusive = addDays(startOfDay(maxBucketDate), 1);

  await db.$transaction(async (tx) => {
    await tx.dailySummary.deleteMany({
      where: {
        date: {
          gte: intervalStart,
          lt: intervalEndExclusive
        }
      }
    });

    if (summaries.length > 0) {
      await tx.dailySummary.createMany({ data: summaries });
    }
  });
}
