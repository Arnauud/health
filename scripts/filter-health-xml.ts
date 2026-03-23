import { createReadStream, createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { once } from "node:events";

import { SaxesParser } from "saxes";

import { isSupportedAppleRecordType } from "../src/lib/health/metricMappings";

type CliOptions = {
  inputPath: string;
  outputPath: string;
  cutoffDate: Date | null;
  cutoffModeLabel: string;
};

type FilterStats = {
  totalRecordNodesSeen: number;
  totalWorkoutNodesSeen: number;
  keptNodes: number;
  droppedUnsupported: number;
  droppedByCutoff: number;
  malformedSkipped: number;
};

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

function escapeXmlAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("\"", "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function parseAppleDate(input: string | null): Date | null {
  if (!input) {
    return null;
  }

  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function defaultCutoffDate(): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  return d;
}

function toShortDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseCutoffArgument(raw: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new Error("Invalid --cutoff format. Expected YYYY-MM-DD.");
  }

  const parsed = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Invalid --cutoff date value.");
  }

  return parsed;
}

function deriveDefaultOutputPath(inputPath: string, cutoffModeLabel: string): string {
  const dir = path.dirname(inputPath);
  const fileName =
    cutoffModeLabel === "full_supported"
      ? "export_filtered_full_supported.xml"
      : cutoffModeLabel === "12m"
        ? "export_filtered_12m.xml"
        : `export_filtered_${cutoffModeLabel}.xml`;

  return path.join(dir, fileName);
}

function parseArgs(argv: string[]): CliOptions {
  let inputPath: string | null = null;
  let outputPath: string | null = null;
  let cutoffRaw: string | null = null;
  let noCutoff = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--input") {
      inputPath = argv[i + 1] ?? null;
      i += 1;
      continue;
    }

    if (arg === "--output") {
      outputPath = argv[i + 1] ?? null;
      i += 1;
      continue;
    }

    if (arg === "--cutoff") {
      cutoffRaw = argv[i + 1] ?? null;
      i += 1;
      continue;
    }

    if (arg === "--no-cutoff") {
      noCutoff = true;
      continue;
    }

    if (arg === "--help" || arg === "-h") {
      throw new Error(
        "Usage: npm run filter:health-xml -- --input <export.xml> [--output <file>] [--cutoff YYYY-MM-DD] [--no-cutoff]"
      );
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  if (!inputPath) {
    throw new Error("Missing required --input <export.xml>");
  }

  if (cutoffRaw && noCutoff) {
    throw new Error("Use either --cutoff or --no-cutoff, not both.");
  }

  const cutoffDate = noCutoff ? null : cutoffRaw ? parseCutoffArgument(cutoffRaw) : defaultCutoffDate();
  const cutoffModeLabel = noCutoff ? "full_supported" : cutoffRaw ? cutoffRaw.replaceAll("-", "") : "12m";

  return {
    inputPath,
    outputPath: outputPath ?? deriveDefaultOutputPath(inputPath, cutoffModeLabel),
    cutoffDate,
    cutoffModeLabel
  };
}

function shouldKeepByCutoff(attributes: Record<string, unknown>, cutoffDate: Date | null): boolean | null {
  if (!cutoffDate) {
    return true;
  }

  const comparisonDate = parseAppleDate(
    readAttribute(attributes, "endDate") ?? readAttribute(attributes, "startDate")
  );

  if (!comparisonDate) {
    return null;
  }

  return comparisonDate >= cutoffDate;
}

function serializeTag(tagName: "Record" | "Workout", attributes: Record<string, unknown>): string {
  const entries: string[] = [];

  for (const [name, rawValue] of Object.entries(attributes)) {
    let value: string | null = null;

    if (typeof rawValue === "string") {
      value = rawValue;
    } else if (
      rawValue &&
      typeof rawValue === "object" &&
      "value" in rawValue &&
      typeof (rawValue as { value?: unknown }).value === "string"
    ) {
      value = (rawValue as { value: string }).value;
    }

    if (value !== null) {
      entries.push(`${name}="${escapeXmlAttribute(value)}"`);
    }
  }

  const attrs = entries.length > 0 ? ` ${entries.join(" ")}` : "";
  return `  <${tagName}${attrs} />\n`;
}

async function runFilter(options: CliOptions): Promise<void> {
  const stats: FilterStats = {
    totalRecordNodesSeen: 0,
    totalWorkoutNodesSeen: 0,
    keptNodes: 0,
    droppedUnsupported: 0,
    droppedByCutoff: 0,
    malformedSkipped: 0
  };

  const input = createReadStream(options.inputPath, { encoding: "utf8", highWaterMark: 64 * 1024 });
  const output = createWriteStream(options.outputPath, { encoding: "utf8" });
  let sawHealthData = false;
  let parseError: Error | null = null;
  let drainPromise: Promise<void> | null = null;

  const parser = new SaxesParser({ xmlns: false });

  const queueWrite = (chunk: string): void => {
    if (!output.write(chunk) && !drainPromise) {
      drainPromise = once(output, "drain").then(() => undefined);
    }
  };

  parser.on("opentag", (tag) => {
    const tagName = normalizeTagName(tag.name);

    if (tagName === "HealthData") {
      sawHealthData = true;
      return;
    }

    if (tagName !== "Record" && tagName !== "Workout") {
      return;
    }

    const attrs = tag.attributes as Record<string, unknown>;

    const cutoffAllowed = shouldKeepByCutoff(attrs, options.cutoffDate);
    if (cutoffAllowed === null) {
      stats.malformedSkipped += 1;
      return;
    }

    if (!cutoffAllowed) {
      if (tagName === "Record") {
        stats.totalRecordNodesSeen += 1;
      } else {
        stats.totalWorkoutNodesSeen += 1;
      }
      stats.droppedByCutoff += 1;
      return;
    }

    if (tagName === "Record") {
      stats.totalRecordNodesSeen += 1;
      const appleType = readAttribute(attrs, "type");
      if (!isSupportedAppleRecordType(appleType)) {
        stats.droppedUnsupported += 1;
        return;
      }

      queueWrite(serializeTag("Record", attrs));
      stats.keptNodes += 1;
      return;
    }

    stats.totalWorkoutNodesSeen += 1;
    queueWrite(serializeTag("Workout", attrs));
    stats.keptNodes += 1;
  });

  parser.on("error", (error) => {
    parseError = new Error(`XML parse error: ${error.message}`);
  });

  queueWrite('<?xml version="1.0" encoding="UTF-8"?>\n');
  queueWrite("<HealthData>\n");

  for await (const chunk of input) {
    parser.write(chunk);
    if (parseError) {
      throw parseError;
    }
    if (drainPromise) {
      await drainPromise;
      drainPromise = null;
    }
  }

  parser.close();
  if (parseError) {
    throw parseError;
  }

  if (!sawHealthData) {
    throw new Error("Invalid Apple Health XML: missing HealthData root.");
  }

  queueWrite("</HealthData>\n");

  if (drainPromise) {
    await drainPromise;
    drainPromise = null;
  }

  output.end();
  await once(output, "finish");

  const [inputStat, outputStat] = await Promise.all([stat(options.inputPath), stat(options.outputPath)]);
  const reduction =
    inputStat.size > 0 ? (((inputStat.size - outputStat.size) / inputStat.size) * 100).toFixed(2) : "0.00";

  const totalNodesSeen = stats.totalRecordNodesSeen + stats.totalWorkoutNodesSeen;

  console.log("Filtered Apple Health XML created.");
  console.log(`Mode: ${options.cutoffModeLabel}`);
  console.log(`Input: ${options.inputPath}`);
  console.log(`Output: ${options.outputPath}`);
  console.log(`Cutoff: ${options.cutoffDate ? toShortDate(options.cutoffDate) : "none"}`);
  console.log(`Total candidate nodes seen: ${totalNodesSeen}`);
  console.log(`  Record nodes seen: ${stats.totalRecordNodesSeen}`);
  console.log(`  Workout nodes seen: ${stats.totalWorkoutNodesSeen}`);
  console.log(`Kept nodes: ${stats.keptNodes}`);
  console.log(`Dropped unsupported: ${stats.droppedUnsupported}`);
  console.log(`Dropped by cutoff: ${stats.droppedByCutoff}`);
  console.log(`Malformed skipped: ${stats.malformedSkipped}`);
  console.log(`Input bytes: ${inputStat.size}`);
  console.log(`Output bytes: ${outputStat.size}`);
  console.log(`Reduction: ${reduction}%`);
}

async function main(): Promise<void> {
  try {
    const options = parseArgs(process.argv.slice(2));
    await runFilter(options);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown filtering error";
    console.error(`filter-health-xml failed: ${message}`);
    process.exitCode = 1;
  }
}

void main();
