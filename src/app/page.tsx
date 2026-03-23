import Link from "next/link";

import { MetricCard } from "@/components/MetricCard";
import { db } from "@/lib/db";

function formatNumber(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined) {
    return "-";
  }
  return value.toFixed(digits);
}

export default async function DashboardPage() {
  const latestSummary = await db.dailySummary.findFirst({
    orderBy: { date: "desc" }
  });

  if (!latestSummary) {
    return (
      <section className="panel">
        <h2>No imported data yet</h2>
        <p>Upload an Apple Health export XML file to generate your dashboard.</p>
        <Link href="/upload" className="button inline-button">
          Go to Upload
        </Link>
      </section>
    );
  }

  return (
    <section>
      <h2>Latest summary ({latestSummary.date.toLocaleDateString()})</h2>
      <div className="metric-grid">
        <MetricCard title="Readiness" value={latestSummary.readinessStatus.toUpperCase()} />
        <MetricCard title="Sleep" value={`${formatNumber(latestSummary.sleepHours)} h`} />
        <MetricCard title="Resting HR" value={`${formatNumber(latestSummary.restingHeartRateAvg)} bpm`} />
        <MetricCard title="HRV" value={`${formatNumber(latestSummary.hrvAvg)} ms`} />
        <MetricCard title="Respiratory" value={`${formatNumber(latestSummary.respiratoryRateAvg)} rpm`} />
        <MetricCard title="Wrist Temp" value={`${formatNumber(latestSummary.wristTempAvg)} °C`} />
        <MetricCard title="Steps" value={formatNumber(latestSummary.steps, 0)} />
        <MetricCard title="Active Energy" value={`${formatNumber(latestSummary.activeEnergyKcal)} kcal`} />
      </div>
    </section>
  );
}
