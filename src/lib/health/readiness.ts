import type { ReadinessStatus } from "@/types/health";

type ReadinessInput = {
  sleepHours: number | null;
  restingHeartRateAvg: number | null;
  hrvAvg: number | null;
};

export function computeReadinessStatus(input: ReadinessInput): ReadinessStatus {
  let score = 0;

  if (input.sleepHours !== null) {
    if (input.sleepHours >= 7) {
      score += 1;
    } else if (input.sleepHours < 6) {
      score -= 1;
    }
  }

  if (input.restingHeartRateAvg !== null) {
    if (input.restingHeartRateAvg <= 60) {
      score += 1;
    } else if (input.restingHeartRateAvg > 70) {
      score -= 1;
    }
  }

  if (input.hrvAvg !== null) {
    if (input.hrvAvg >= 45) {
      score += 1;
    } else if (input.hrvAvg < 30) {
      score -= 1;
    }
  }

  if (score >= 2) {
    return "green";
  }

  if (score <= -1) {
    return "red";
  }

  return "yellow";
}
