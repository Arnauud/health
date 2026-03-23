import { XMLParser } from "fast-xml-parser";

import {
  normalizeAppleInput,
  type NormalizeFailureReason,
  type RawAppleInput
} from "@/lib/health/normalizeRecord";
import type { ParsedHealthXmlResult } from "@/types/health";

type XmlNode = Record<string, unknown>;

function asArray<T>(value: T | T[] | undefined): T[] {
  if (!value) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

function readStringAttr(node: XmlNode, key: string): string | null {
  const raw = node[key];
  return typeof raw === "string" && raw.trim() !== "" ? raw : null;
}

function getSourceName(node: XmlNode): string | null {
  return readStringAttr(node, "sourceName") ?? readStringAttr(node, "source");
}

function toRawRecordFromRecordNode(node: XmlNode): RawAppleInput | null {
  const appleType = readStringAttr(node, "type");
  const startDate = readStringAttr(node, "startDate");
  const endDate = readStringAttr(node, "endDate");

  if (!appleType || !startDate || !endDate) {
    return null;
  }

  return {
    appleType,
    sourceName: getSourceName(node),
    unit: readStringAttr(node, "unit"),
    valueText: readStringAttr(node, "value"),
    startDate,
    endDate
  };
}

function toRawRecordFromWorkoutNode(node: XmlNode): RawAppleInput | null {
  const startDate = readStringAttr(node, "startDate");
  const endDate = readStringAttr(node, "endDate");

  if (!startDate || !endDate) {
    return null;
  }

  return {
    appleType: "HKWorkoutTypeIdentifier",
    sourceName: getSourceName(node),
    unit: readStringAttr(node, "durationUnit") ?? "min",
    valueText: readStringAttr(node, "duration"),
    startDate,
    endDate
  };
}

function isUnsupportedTypeReason(reason: NormalizeFailureReason | null): boolean {
  return reason === "unsupported_type";
}

export function parseHealthXml(xmlContent: string): ParsedHealthXmlResult {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "",
    parseTagValue: false,
    trimValues: true
  });

  let parsed: unknown;
  try {
    parsed = parser.parse(xmlContent);
  } catch {
    throw new Error("Invalid XML format: unable to parse Apple Health export.");
  }

  const root = (parsed as { HealthData?: { Record?: XmlNode | XmlNode[]; Workout?: XmlNode | XmlNode[] } })
    .HealthData;

  if (!root) {
    throw new Error("Invalid Apple Health export: missing HealthData root node.");
  }

  const unsupportedByType: Record<string, number> = {};
  const normalizedRecords: ParsedHealthXmlResult["normalizedRecords"] = [];
  let malformedNodeCount = 0;
  let unsupportedTypeCount = 0;
  let normalizationFailureCount = 0;

  const rawRecords: RawAppleInput[] = [];

  for (const node of asArray(root.Record)) {
    const raw = toRawRecordFromRecordNode(node);
    if (raw) {
      rawRecords.push(raw);
    } else {
      malformedNodeCount += 1;
    }
  }

  for (const node of asArray(root.Workout)) {
    const raw = toRawRecordFromWorkoutNode(node);
    if (raw) {
      rawRecords.push(raw);
    } else {
      malformedNodeCount += 1;
    }
  }

  for (const raw of rawRecords) {
    const normalized = normalizeAppleInput(raw);

    if (!normalized.record) {
      if (isUnsupportedTypeReason(normalized.reason)) {
        unsupportedTypeCount += 1;
        unsupportedByType[raw.appleType] = (unsupportedByType[raw.appleType] ?? 0) + 1;
      } else {
        normalizationFailureCount += 1;
      }
      continue;
    }

    normalizedRecords.push(normalized.record);
  }

  return {
    normalizedRecords,
    skippedCount: malformedNodeCount + unsupportedTypeCount + normalizationFailureCount,
    unsupportedByType,
    skipBreakdown: {
      malformedNodeCount,
      unsupportedTypeCount,
      normalizationFailureCount
    }
  };
}
