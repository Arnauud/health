import { addDays } from "date-fns";

import { TrendChart } from "@/components/TrendChart";
import { TrendRangeTabs } from "@/components/TrendRangeTabs";
import { db } from "@/lib/db";
import { computePeriodAverage, getRangeWindow, toTrendPoints } from "@/lib/health/trends";
import type { TrendPoint, TrendRange } from "@/types/health";

const VALID_RANGES: TrendRange[] = ["7D", "14D", "30D", "3M", "6M"];

type TrendsPageProps = {
  searchParams?: Promise<{ range?: string }>;
};

type MetricDescriptor = {
  title: string;
  unit: string;
  key: keyof Omit<TrendPoint, "label" | "date">;
};

const METRICS: MetricDescriptor[] = [
  { title: "Sleep Duration", unit: "h", key: "sleepHours" },
  { title: "Resting Heart Rate", unit: "bpm", key: "restingHeartRateAvg" },
  { title: "HRV", unit: "ms", key: "hrvAvg" },
  { title: "Respiratory Rate", unit: "rpm", key: "respiratoryRateAvg" },
  { title: "Wrist Temperature", unit: "°C", key: "wristTempAvg" },
  { title: "Steps", unit: "steps", key: "steps" },
  { title: "Active Energy", unit: "kcal", key: "activeEnergyKcal" },
  { title: "Workout Minutes", unit: "min", key: "workoutMinutes" }
];

function parseRange(value: string | undefined): TrendRange {
  if (value && VALID_RANGES.includes(value as TrendRange)) {
    return value as TrendRange;
  }
  return "30D";
}

function formatDelta(current: number | null, previous: number | null): string {
  if (current === null || previous === null) {
    return "insufficient data";
  }

  const delta = current - previous;
  const sign = delta > 0 ? "+" : "";
  return `${sign}${delta.toFixed(2)}`;
}

export default async function TrendsPage(props: TrendsPageProps) {
  const params = (await props.searchParams) ?? {};
  const range = parseRange(params.range);
  const window = getRangeWindow(range);

  const [currentDaily, previousDaily] = await Promise.all([
    db.dailySummary.findMany({
      where: {
        date: {
          gte: window.currentStart,
          lt: addDays(window.currentEnd, 1)
        }
      },
      orderBy: { date: "asc" }
    }),
    db.dailySummary.findMany({
      where: {
        date: {
          gte: window.previousStart,
          lt: addDays(window.previousEnd, 1)
        }
      },
      orderBy: { date: "asc" }
    })
  ]);

  const currentPoints = toTrendPoints(currentDaily, range);
  const previousPoints = toTrendPoints(previousDaily, range);

  return (
    <section>
      <h2>Trends</h2>
      <TrendRangeTabs activeRange={range} />

      {currentPoints.length === 0 ? (
        <p className="panel">No summary data for this period. Import data from `/upload` first.</p>
      ) : (
        <div className="chart-grid">
          {METRICS.map((metric) => {
            const currentAvg = computePeriodAverage(currentPoints, metric.key);
            const previousAvg = computePeriodAverage(previousPoints, metric.key);

            return (
              <div key={metric.key}>
                <p className="chart-summary">
                  Avg: {currentAvg === null ? "-" : currentAvg.toFixed(2)} {metric.unit} | Prev: {" "}
                  {previousAvg === null ? "-" : previousAvg.toFixed(2)} {metric.unit} | Delta:{" "}
                  {formatDelta(currentAvg, previousAvg)}
                </p>
                <TrendChart
                  title={metric.title}
                  unit={metric.unit}
                  points={currentPoints.map((point) => ({
                    label: point.label,
                    value: point[metric.key]
                  }))}
                />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
