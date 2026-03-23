import type { MetricType } from "@/types/health";

export const APPLE_TYPE_TO_METRIC: Record<string, MetricType> = {
  HKQuantityTypeIdentifierHeartRate: "heart_rate",
  HKQuantityTypeIdentifierRestingHeartRate: "resting_heart_rate",
  HKQuantityTypeIdentifierHeartRateVariabilitySDNN: "hrv_sdnn",
  HKQuantityTypeIdentifierRespiratoryRate: "respiratory_rate",
  HKQuantityTypeIdentifierStepCount: "steps",
  HKQuantityTypeIdentifierActiveEnergyBurned: "active_energy",
  HKCategoryTypeIdentifierSleepAnalysis: "sleep_duration",
  HKQuantityTypeIdentifierAppleSleepingWristTemperature: "wrist_temperature",
  HKWorkoutTypeIdentifier: "workout"
};

const SLEEP_ASLEEP_MARKERS = [
  "Asleep",
  "AsleepCore",
  "AsleepDeep",
  "AsleepREM",
  "AsleepUnspecified"
];

export function mapAppleTypeToMetric(appleType: string): MetricType | null {
  return APPLE_TYPE_TO_METRIC[appleType] ?? null;
}

export function isSupportedAppleRecordType(appleType: string | null | undefined): boolean {
  if (!appleType) {
    return false;
  }

  return mapAppleTypeToMetric(appleType) !== null;
}

export function isSupportedAsleepSleepValue(valueText: string | null | undefined): boolean {
  if (!valueText) {
    return false;
  }

  return SLEEP_ASLEEP_MARKERS.some((marker) => valueText.includes(marker));
}
