import {
  format,
  startOfDay,
  subDays,
  eachWeekOfInterval,
  endOfWeek,
  isWithinInterval,
  startOfWeek
} from "date-fns";

import type { DailySummary } from "@prisma/client";
import type { TrendPoint, TrendRange } from "@/types/health";

const RANGE_DAYS: Record<TrendRange, number> = {
  "7D": 7,
  "14D": 14,
  "30D": 30,
  "3M": 90,
  "6M": 180
};

function avg(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function averageNullable(values: Array<number | null>): number | null {
  const valid = values.filter((value): value is number => value !== null);
  return avg(valid);
}

export function getRangeWindow(range: TrendRange, referenceDate = new Date()): {
  currentStart: Date;
  currentEnd: Date;
  previousStart: Date;
  previousEnd: Date;
} {
  const days = RANGE_DAYS[range];
  const currentEnd = startOfDay(referenceDate);
  const currentStart = subDays(currentEnd, days - 1);
  const previousEnd = subDays(currentStart, 1);
  const previousStart = subDays(previousEnd, days - 1);

  return {
    currentStart,
    currentEnd,
    previousStart,
    previousEnd
  };
}

function toDailyPoint(summary: DailySummary): TrendPoint {
  return {
    label: format(summary.date, "MMM d"),
    date: format(summary.date, "yyyy-MM-dd"),
    sleepHours: summary.sleepHours,
    restingHeartRateAvg: summary.restingHeartRateAvg,
    hrvAvg: summary.hrvAvg,
    respiratoryRateAvg: summary.respiratoryRateAvg,
    wristTempAvg: summary.wristTempAvg,
    steps: summary.steps,
    activeEnergyKcal: summary.activeEnergyKcal,
    workoutMinutes: summary.workoutMinutes
  };
}

export function toTrendPoints(summaries: DailySummary[], range: TrendRange): TrendPoint[] {
  if (range === "7D" || range === "14D" || range === "30D") {
    return summaries.map(toDailyPoint);
  }

  if (summaries.length === 0) {
    return [];
  }

  const weekStarts = eachWeekOfInterval(
    { start: summaries[0].date, end: summaries[summaries.length - 1].date },
    { weekStartsOn: 1 }
  );

  const points: TrendPoint[] = [];

  for (const weekStart of weekStarts) {
    const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
    const inWeek = summaries.filter((summary) =>
      isWithinInterval(summary.date, { start: weekStart, end: weekEnd })
    );

    if (inWeek.length === 0) {
      continue;
    }

    points.push({
      label: `${format(weekStart, "MMM d")}`,
      date: format(startOfWeek(weekStart, { weekStartsOn: 1 }), "yyyy-MM-dd"),
      sleepHours: averageNullable(inWeek.map((entry) => entry.sleepHours)),
      restingHeartRateAvg: averageNullable(inWeek.map((entry) => entry.restingHeartRateAvg)),
      hrvAvg: averageNullable(inWeek.map((entry) => entry.hrvAvg)),
      respiratoryRateAvg: averageNullable(inWeek.map((entry) => entry.respiratoryRateAvg)),
      wristTempAvg: averageNullable(inWeek.map((entry) => entry.wristTempAvg)),
      steps: averageNullable(inWeek.map((entry) => entry.steps)),
      activeEnergyKcal: averageNullable(inWeek.map((entry) => entry.activeEnergyKcal)),
      workoutMinutes: averageNullable(inWeek.map((entry) => entry.workoutMinutes))
    });
  }

  return points;
}

export function computePeriodAverage(points: TrendPoint[], key: keyof Omit<TrendPoint, "label" | "date">): number | null {
  const values = points
    .map((point) => point[key])
    .filter((value): value is number => typeof value === "number");

  return avg(values);
}
