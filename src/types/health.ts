export type MetricType =
  | "sleep_duration"
  | "heart_rate"
  | "resting_heart_rate"
  | "hrv_sdnn"
  | "respiratory_rate"
  | "wrist_temperature"
  | "steps"
  | "active_energy"
  | "workout";

export type ReadinessStatus = "green" | "yellow" | "red";

export type TrendRange = "7D" | "14D" | "30D" | "3M" | "6M";

export type NormalizedHealthRecord = {
  sourceRecordKey: string;
  appleType: string;
  metricType: MetricType;
  sourceName: string | null;
  unit: string | null;
  valueNumber: number | null;
  valueText: string | null;
  startAt: Date;
  endAt: Date;
};

export type ImportDateRange = {
  min: Date;
  max: Date;
};

export type ParsedHealthXmlResult = {
  normalizedRecords: NormalizedHealthRecord[];
  skippedCount: number;
  unsupportedByType: Record<string, number>;
  skipBreakdown?: {
    malformedNodeCount: number;
    unsupportedTypeCount: number;
    normalizationFailureCount: number;
  };
};

export type ImportHealthResult = {
  importJobId: string;
  importedCount: number;
  skippedCount: number;
  duplicateCount: number;
  unsupportedByType: Record<string, number>;
  dateRange: ImportDateRange | null;
};

export type TrendPoint = {
  label: string;
  date: string;
  sleepHours: number | null;
  restingHeartRateAvg: number | null;
  hrvAvg: number | null;
  respiratoryRateAvg: number | null;
  wristTempAvg: number | null;
  steps: number | null;
  activeEnergyKcal: number | null;
  workoutMinutes: number | null;
};
