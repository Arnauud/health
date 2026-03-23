import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import { SaxesParser } from "saxes";

import { db } from "@/lib/db";
import { normalizeAppleInput, type NormalizeFailureReason, type RawAppleInput } from "@/lib/health/normalizeRecord";
import type { ImportDateRange, ImportHealthResult, NormalizedHealthRecord } from "@/types/health";

const PARSER_VERSION = "v0.1.2";
const BATCH_SIZE = 1000;

type RollingStats = {
  importedCount: number;
  duplicateCount: number;
  malformedNodeCount: number;
  unsupportedTypeCount: number;
  normalizationFailureCount: number;
  unsupportedByType: Record<string, number>;
  minDate: Date | null;
  maxDate: Date | null;
};

function createRollingStats(): RollingStats {
  return {
    importedCount: 0,
    duplicateCount: 0,
    malformedNodeCount: 0,
    unsupportedTypeCount: 0,
    normalizationFailureCount: 0,
    unsupportedByType: {},
    minDate: null,
    maxDate: null
  };
}

function normalizeTagName(name: string): string {
  return name.includes(":") ? name.split(":").pop() ?? name : name;
}

function readAttribute(attributes: Record<string, unknown>, key: string): string | null {
  const value = attributes[key];
  if (typeof value === "string") {
    return value.trim() === "" ? null : value;
  }

  if (
    value &&
    typeof value === "object" &&
    "value" in value &&
    typeof (value as { value?: unknown }).value === "string"
  ) {
    const text = (value as { value: string }).value;
    return text.trim() === "" ? null : text;
  }

  return null;
}

function toRawRecordFromRecordAttrs(attributes: Record<string, unknown>): RawAppleInput | null {
  const appleType = readAttribute(attributes, "type");
  const startDate = readAttribute(attributes, "startDate");
  const endDate = readAttribute(attributes, "endDate");

  if (!appleType || !startDate || !endDate) {
    return null;
  }

  return {
    appleType,
    sourceName: readAttribute(attributes, "sourceName") ?? readAttribute(attributes, "source"),
    unit: readAttribute(attributes, "unit"),
    valueText: readAttribute(attributes, "value"),
    startDate,
    endDate
  };
}

function toRawRecordFromWorkoutAttrs(attributes: Record<string, unknown>): RawAppleInput | null {
  const startDate = readAttribute(attributes, "startDate");
  const endDate = readAttribute(attributes, "endDate");

  if (!startDate || !endDate) {
    return null;
  }

  return {
    appleType: "HKWorkoutTypeIdentifier",
    sourceName: readAttribute(attributes, "sourceName") ?? readAttribute(attributes, "source"),
    unit: readAttribute(attributes, "durationUnit") ?? "min",
    valueText: readAttribute(attributes, "duration"),
    startDate,
    endDate
  };
}

function toImportDateRange(stats: RollingStats): ImportDateRange | null {
  if (!stats.minDate || !stats.maxDate) {
    return null;
  }

  return {
    min: stats.minDate,
    max: stats.maxDate
  };
}

function updateDateRange(stats: RollingStats, record: NormalizedHealthRecord): void {
  const minCandidate = record.startAt;
  const maxCandidate = record.endAt;

  if (!stats.minDate || minCandidate < stats.minDate) {
    stats.minDate = minCandidate;
  }

  if (!stats.maxDate || maxCandidate > stats.maxDate) {
    stats.maxDate = maxCandidate;
  }
}

function isUnsupportedTypeReason(reason: NormalizeFailureReason | null): boolean {
  return reason === "unsupported_type";
}

function mapRecordToHealthRecordCreateInput(importJobId: string, record: NormalizedHealthRecord) {
  return {
    sourceRecordKey: record.sourceRecordKey,
    appleType: record.appleType,
    metricType: record.metricType,
    sourceName: record.sourceName,
    unit: record.unit,
    valueNumber: record.valueNumber,
    valueText: record.valueText,
    startAt: record.startAt,
    endAt: record.endAt,
    importJobId
  };
}

async function fetchExistingSourceRecordKeys(keys: string[]): Promise<Set<string>> {
  const existing = new Set<string>();
  const chunkSize = 400;

  for (let i = 0; i < keys.length; i += chunkSize) {
    const chunk = keys.slice(i, i + chunkSize);
    const rows = await db.healthRecord.findMany({
      where: {
        sourceRecordKey: {
          in: chunk
        }
      },
      select: {
        sourceRecordKey: true
      }
    });

    for (const row of rows) {
      existing.add(row.sourceRecordKey);
    }
  }

  return existing;
}

async function insertBatch(params: {
  importJobId: string;
  records: NormalizedHealthRecord[];
  stats: RollingStats;
}): Promise<void> {
  if (params.records.length === 0) {
    return;
  }

  for (const record of params.records) {
    updateDateRange(params.stats, record);
  }

  const uniqueByKey = new Map<string, NormalizedHealthRecord>();
  for (const record of params.records) {
    if (!uniqueByKey.has(record.sourceRecordKey)) {
      uniqueByKey.set(record.sourceRecordKey, record);
    }
  }

  const duplicateWithinBatch = params.records.length - uniqueByKey.size;
  const uniqueRecords = Array.from(uniqueByKey.values());

  try {
    const existingKeys = await fetchExistingSourceRecordKeys(uniqueRecords.map((record) => record.sourceRecordKey));
    const toInsert = uniqueRecords.filter((record) => !existingKeys.has(record.sourceRecordKey));
    const duplicatesAgainstExisting = uniqueRecords.length - toInsert.length;

    if (toInsert.length > 0) {
      const result = await db.healthRecord.createMany({
        data: toInsert.map((record) => mapRecordToHealthRecordCreateInput(params.importJobId, record))
      });
      params.stats.importedCount += result.count;

      if (result.count < toInsert.length) {
        params.stats.duplicateCount += toInsert.length - result.count;
      }
    }

    params.stats.duplicateCount += duplicateWithinBatch + duplicatesAgainstExisting;
  } catch (error) {
    throw new Error(`Batch insert failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}

async function writeUploadedFileToTemp(file: File): Promise<{ tempDir: string; filePath: string }> {
  const tempDir = await mkdtemp(path.join(tmpdir(), "health-import-"));
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "upload.xml";
  const filePath = path.join(tempDir, `${Date.now()}-${safeName}`);

  try {
    const source = Readable.fromWeb(file.stream() as any);
    const destination = createWriteStream(filePath);
    await pipeline(source, destination);
    return { tempDir, filePath };
  } catch (error) {
    throw new Error(`Temp file write failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}

async function cleanupTempPath(tempDir: string): Promise<void> {
  await rm(tempDir, { recursive: true, force: true });
}

async function cleanupFailedImport(importJobId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.healthRecord.deleteMany({ where: { importJobId } });
    await tx.importJob.delete({ where: { id: importJobId } });
  });
}

async function parseAndImportFromFile(params: {
  filePath: string;
  importJobId: string;
  stats: RollingStats;
}): Promise<void> {
  const batch: NormalizedHealthRecord[] = [];
  let sawHealthData = false;
  let parseError: Error | null = null;

  const flushBatch = async (): Promise<void> => {
    if (batch.length === 0) {
      return;
    }

    const currentBatch = batch.splice(0, batch.length);
    await insertBatch({
      importJobId: params.importJobId,
      records: currentBatch,
      stats: params.stats
    });
  };

  const parser = new SaxesParser({ xmlns: false });

  parser.on("opentag", (tag) => {
    const tagName = normalizeTagName(tag.name);
    if (tagName === "HealthData") {
      sawHealthData = true;
      return;
    }

    if (tagName !== "Record" && tagName !== "Workout") {
      return;
    }

    const raw =
      tagName === "Record"
        ? toRawRecordFromRecordAttrs(tag.attributes as Record<string, unknown>)
        : toRawRecordFromWorkoutAttrs(tag.attributes as Record<string, unknown>);

    if (!raw) {
      params.stats.malformedNodeCount += 1;
      return;
    }

    const normalized = normalizeAppleInput(raw);
    if (!normalized.record) {
      if (isUnsupportedTypeReason(normalized.reason)) {
        params.stats.unsupportedTypeCount += 1;
        params.stats.unsupportedByType[raw.appleType] =
          (params.stats.unsupportedByType[raw.appleType] ?? 0) + 1;
      } else {
        params.stats.normalizationFailureCount += 1;
      }
      return;
    }

    batch.push(normalized.record);
  });

  parser.on("error", (error) => {
    parseError = new Error(`Stream parse failed: ${error.message}`);
  });

  try {
    const input = createReadStream(params.filePath, { encoding: "utf8", highWaterMark: 64 * 1024 });

    for await (const chunk of input) {
      parser.write(chunk);
      if (parseError) {
        throw parseError;
      }
      if (batch.length >= BATCH_SIZE) {
        await flushBatch();
      }
    }

    parser.close();
    if (parseError) {
      throw parseError;
    }
    await flushBatch();

    if (!sawHealthData) {
      throw new Error("Stream parse failed: missing HealthData root node.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Stream parse failed:")) {
      throw error;
    }
    throw new Error(`Stream parse failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}

export async function importHealthXmlStream(file: File): Promise<ImportHealthResult> {
  const tempInfo = await writeUploadedFileToTemp(file);
  let importJobId: string | null = null;
  const stats = createRollingStats();

  try {
    const importJob = await db.importJob.create({
      data: {
        fileName: file.name,
        parserVersion: PARSER_VERSION,
        recordCount: 0
      }
    });

    importJobId = importJob.id;

    await parseAndImportFromFile({
      filePath: tempInfo.filePath,
      importJobId,
      stats
    });

    await db.importJob.update({
      where: { id: importJobId },
      data: {
        recordCount: stats.importedCount
      }
    });

    return {
      importJobId,
      importedCount: stats.importedCount,
      skippedCount:
        stats.malformedNodeCount + stats.unsupportedTypeCount + stats.normalizationFailureCount,
      duplicateCount: stats.duplicateCount,
      unsupportedByType: stats.unsupportedByType,
      dateRange: toImportDateRange(stats)
    };
  } catch (error) {
    if (importJobId) {
      try {
        await cleanupFailedImport(importJobId);
      } catch (cleanupError) {
        throw new Error(
          `Import failed and cleanup failed: ${cleanupError instanceof Error ? cleanupError.message : "unknown cleanup error"}`
        );
      }
    }

    throw error instanceof Error ? error : new Error("Import failed: unknown error");
  } finally {
    try {
      await cleanupTempPath(tempInfo.tempDir);
    } catch {
      // Temp cleanup best-effort; import errors already surface above.
    }
  }
}
