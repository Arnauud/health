import Link from "next/link";

import type { TrendRange } from "@/types/health";

const RANGES: TrendRange[] = ["7D", "14D", "30D", "3M", "6M"];

type TrendRangeTabsProps = {
  activeRange: TrendRange;
};

export function TrendRangeTabs({ activeRange }: TrendRangeTabsProps) {
  return (
    <nav className="range-tabs" aria-label="Trend ranges">
      {RANGES.map((range) => (
        <Link
          key={range}
          href={`/trends?range=${range}`}
          className={range === activeRange ? "range-tab active" : "range-tab"}
        >
          {range}
        </Link>
      ))}
    </nav>
  );
}
