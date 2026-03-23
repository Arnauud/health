import { endOfDay, parseISO, startOfDay } from "date-fns";

import { RecordsTable } from "@/components/RecordsTable";
import { db } from "@/lib/db";
import type { MetricType } from "@/types/health";

const METRICS: MetricType[] = [
  "sleep_duration",
  "heart_rate",
  "resting_heart_rate",
  "hrv_sdnn",
  "respiratory_rate",
  "wrist_temperature",
  "steps",
  "active_energy",
  "workout"
];

type RecordsPageProps = {
  searchParams?: Promise<{
    metric?: string;
    from?: string;
    to?: string;
  }>;
};

export default async function RecordsPage(props: RecordsPageProps) {
  const params = (await props.searchParams) ?? {};

  const metric = METRICS.includes(params.metric as MetricType)
    ? (params.metric as MetricType)
    : undefined;

  const fromDate = params.from ? startOfDay(parseISO(params.from)) : undefined;
  const toDate = params.to ? endOfDay(parseISO(params.to)) : undefined;

  const records = await db.healthRecord.findMany({
    where: {
      metricType: metric,
      startAt:
        fromDate || toDate
          ? {
              gte: fromDate,
              lte: toDate
            }
          : undefined
    },
    orderBy: { startAt: "desc" },
    take: 500
  });

  return (
    <section>
      <h2>Records Debug</h2>
      <form className="panel filter-form" method="get">
        <label>
          Metric
          <select name="metric" defaultValue={metric ?? ""}>
            <option value="">All</option>
            {METRICS.map((metricType) => (
              <option key={metricType} value={metricType}>
                {metricType}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" name="from" defaultValue={params.from ?? ""} />
        </label>
        <label>
          To
          <input type="date" name="to" defaultValue={params.to ?? ""} />
        </label>
        <button className="button inline-button" type="submit">
          Apply filters
        </button>
      </form>

      <RecordsTable records={records} />
    </section>
  );
}
