import { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import type { ImportDateRange, ImportHealthResult, NormalizedHealthRecord } from "@/types/health";

const PARSER_VERSION = "v0.1";

function getDateRange(records: NormalizedHealthRecord[]): ImportDateRange | null {
  if (records.length === 0) {
    return null;
  }

  let min = records[0].startAt;
  let max = records[0].endAt;

  for (const record of records) {
    if (record.startAt < min) {
      min = record.startAt;
    }
    if (record.endAt > max) {
      max = record.endAt;
    }
  }

  return { min, max };
}

export async function importHealthRecords(params: {
  fileName: string;
  normalizedRecords: NormalizedHealthRecord[];
  skippedCount: number;
  unsupportedByType: Record<string, number>;
}): Promise<ImportHealthResult> {
  // skippedCount already folds parser malformed-node and normalization failures.
  const importJob = await db.importJob.create({
    data: {
      fileName: params.fileName,
      parserVersion: PARSER_VERSION,
      recordCount: 0
    }
  });

  let importedCount = 0;
  let duplicateCount = 0;

  for (const record of params.normalizedRecords) {
    try {
      await db.healthRecord.create({
        data: {
          sourceRecordKey: record.sourceRecordKey,
          appleType: record.appleType,
          metricType: record.metricType,
          sourceName: record.sourceName,
          unit: record.unit,
          valueNumber: record.valueNumber,
          valueText: record.valueText,
          startAt: record.startAt,
          endAt: record.endAt,
          importJobId: importJob.id
        }
      });
      importedCount += 1;
    } catch (error) {
      const isDuplicate =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
      if (isDuplicate) {
        duplicateCount += 1;
        continue;
      }
      throw error;
    }
  }

  await db.importJob.update({
    where: { id: importJob.id },
    data: {
      recordCount: importedCount
    }
  });

  return {
    importJobId: importJob.id,
    importedCount,
    skippedCount: params.skippedCount,
    duplicateCount,
    unsupportedByType: params.unsupportedByType,
    dateRange: getDateRange(params.normalizedRecords)
  };
}
