import { NextResponse } from "next/server";

import { aggregateDailySummaries } from "@/lib/health/aggregateDailySummaries";
import { importHealthXmlStream } from "@/lib/health/importHealthXmlStream";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ status: "error", message: "Missing XML file in form field `file`." }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith(".xml")) {
      return NextResponse.json({ status: "error", message: "Invalid file: expected an .xml upload." }, { status: 400 });
    }

    const imported = await importHealthXmlStream(file);

    await aggregateDailySummaries(imported.dateRange);

    return NextResponse.json({
      status: "ok",
      importedCount: imported.importedCount,
      skippedCount: imported.skippedCount,
      duplicateCount: imported.duplicateCount,
      unsupportedByType: imported.unsupportedByType,
      dateRange: imported.dateRange
        ? {
            min: imported.dateRange.min.toISOString(),
            max: imported.dateRange.max.toISOString()
          }
        : null,
      importJobId: imported.importJobId
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected import failure during large-file import.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
