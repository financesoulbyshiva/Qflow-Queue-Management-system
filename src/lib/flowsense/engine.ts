import type {
  EwmaUpdateResult,
  FlowSenseServiceConfig,
  FlowSenseToken,
  QueuePressureReport,
  SelectionResult,
  SmartReturnWindow,
} from "@/lib/flowsense/types";

export const PRIORITY_BASE_WEIGHT = 40;
export const STANDARD_BASE_WEIGHT = 0;
export const AGING_RATE_PER_MINUTE = 1;
export const EWMA_LAMBDA = 0.3;
export const MIN_VALID_SERVICE_MINUTES = 0.5;
export const MAX_VALID_SERVICE_MINUTES = 120;

function compareArrival(a: FlowSenseToken, b: FlowSenseToken): number {
  const timeDiff = a.checkInAt.getTime() - b.checkInAt.getTime();
  if (timeDiff !== 0) return timeDiff;
  return a.sequenceNumber - b.sequenceNumber;
}

function getWaitMinutes(checkInAt: Date, now: Date): number {
  return Math.max(0, (now.getTime() - checkInAt.getTime()) / 60000);
}

/**
 * Deterministic 3-stage FlowSense selector:
 * 1. Emergency override (FIFO within emergency)
 * 2. Starvation prevention: hard aging threshold OR consecutive priority ratio cap
 * 3. Weighted priority + linear aging score (FIFO tie-break)
 */
export function selectNextToken(
  waitingTokens: FlowSenseToken[],
  servicesById: Record<string, FlowSenseServiceConfig>,
  now: Date = new Date()
): SelectionResult | null {
  if (waitingTokens.length === 0) return null;

  // Stage 1: Emergency Override
  const emergencies = waitingTokens
    .filter((t) => t.priorityClass === "emergency")
    .sort(compareArrival);

  if (emergencies.length > 0) {
    const chosen = emergencies[0];
    const waitMinutes = Math.floor(getWaitMinutes(chosen.checkInAt, now));
    return {
      token: chosen,
      ruleApplied: "EMERGENCY_OVERRIDE",
      score: 10000,
      explanation: `Emergency override: Critical token ${chosen.tokenNumber} prioritized immediately.`,
      breakdown: {
        baseWeight: 10000,
        waitMinutes,
        agingRate: AGING_RATE_PER_MINUTE,
        fairnessTriggered: false,
      },
    };
  }

  // Stage 2a: Hard Aging Threshold (prevents indefinite starvation of standard visitors)
  const agedStandard = waitingTokens
    .filter((t) => {
      if (t.priorityClass !== "standard") return false;
      const svc = servicesById[t.serviceId];
      if (!svc) return false;
      return getWaitMinutes(t.checkInAt, now) >= svc.agingThresholdMinutes;
    })
    .sort(compareArrival);

  if (agedStandard.length > 0) {
    const chosen = agedStandard[0];
    const svc = servicesById[chosen.serviceId];
    const waitMinutes = Math.floor(getWaitMinutes(chosen.checkInAt, now));
    return {
      token: chosen,
      ruleApplied: "AGING_PROMOTION",
      score: 5000 + waitMinutes,
      explanation: `Fairness safeguard: Standard token ${chosen.tokenNumber} waited ${waitMinutes}m (limit ${svc.agingThresholdMinutes}m), promoted ahead of priority queue.`,
      breakdown: {
        baseWeight: 5000,
        waitMinutes,
        agingRate: AGING_RATE_PER_MINUTE,
        fairnessTriggered: true,
      },
    };
  }

  // Stage 2b: Consecutive Priority Cap
  const ratioTriggeredStandard = waitingTokens
    .filter((t) => {
      if (t.priorityClass !== "standard") return false;
      const svc = servicesById[t.serviceId];
      if (!svc) return false;
      return svc.consecutivePriorityCount >= svc.consecutivePriorityCap;
    })
    .sort(compareArrival);

  if (ratioTriggeredStandard.length > 0) {
    const chosen = ratioTriggeredStandard[0];
    const svc = servicesById[chosen.serviceId];
    const waitMinutes = Math.floor(getWaitMinutes(chosen.checkInAt, now));
    return {
      token: chosen,
      ruleApplied: "FAIRNESS_RATIO_CAP",
      score: 4000 + waitMinutes,
      explanation: `Fairness ratio: ${svc.consecutivePriorityCap} consecutive priority tokens served; serving longest-waiting standard token ${chosen.tokenNumber}.`,
      breakdown: {
        baseWeight: 4000,
        waitMinutes,
        agingRate: AGING_RATE_PER_MINUTE,
        fairnessTriggered: true,
      },
    };
  }

  // Stage 3: Weighted Priority + Linear Aging (FIFO for equal priority/arrival)
  const scored = waitingTokens.map((t) => {
    const waitMinutesExact = getWaitMinutes(t.checkInAt, now);
    const baseWeight =
      t.priorityClass === "priority"
        ? PRIORITY_BASE_WEIGHT
        : STANDARD_BASE_WEIGHT;
    const score = Number(
      (baseWeight + AGING_RATE_PER_MINUTE * waitMinutesExact).toFixed(2)
    );
    return {
      token: t,
      baseWeight,
      waitMinutes: Math.floor(waitMinutesExact),
      score,
    };
  });

  scored.sort(
    (a, b) => b.score - a.score || compareArrival(a.token, b.token)
  );

  const winner = scored[0];
  return {
    token: winner.token,
    ruleApplied: "WEIGHTED_PRIORITY_SCORE",
    score: winner.score,
    explanation: `Selected ${winner.token.tokenNumber} (${winner.token.priorityClass}, base ${winner.baseWeight} + ${winner.waitMinutes}m wait = ${winner.score} pts).`,
    breakdown: {
      baseWeight: winner.baseWeight,
      waitMinutes: winner.waitMinutes,
      agingRate: AGING_RATE_PER_MINUTE,
      fairnessTriggered: false,
    },
  };
}

/**
 * Simulates the full deterministic calling sequence for a waiting list,
 * updating consecutive priority streaks per step so every waiting token
 * receives an accurate queue rank.
 */
export function rankWaitingQueue(
  waitingTokens: FlowSenseToken[],
  servicesById: Record<string, FlowSenseServiceConfig>,
  now: Date = new Date()
): SelectionResult[] {
  const remaining = [...waitingTokens];
  const simulatedServices: Record<string, FlowSenseServiceConfig> = {};
  for (const [id, svc] of Object.entries(servicesById)) {
    simulatedServices[id] = { ...svc };
  }

  const ordered: SelectionResult[] = [];
  while (remaining.length > 0) {
    const picked = selectNextToken(remaining, simulatedServices, now);
    if (!picked) break;
    ordered.push(picked);

    const idx = remaining.findIndex((t) => t.id === picked.token.id);
    if (idx >= 0) remaining.splice(idx, 1);

    const svc = simulatedServices[picked.token.serviceId];
    if (svc) {
      if (picked.token.priorityClass === "priority") {
        svc.consecutivePriorityCount += 1;
      } else if (picked.token.priorityClass === "standard") {
        svc.consecutivePriorityCount = 0;
      }
    }
  }

  return ordered;
}

/**
 * Computes effective average service duration (falling back to default when EWMA has no history).
 */
export function getEffectiveServiceMinutes(
  service: Pick<
    FlowSenseServiceConfig,
    "ewmaServiceMinutes" | "defaultServiceMinutes"
  >
): number {
  return service.ewmaServiceMinutes && service.ewmaServiceMinutes > 0
    ? service.ewmaServiceMinutes
    : service.defaultServiceMinutes;
}

/**
 * Updates service EWMA duration upon token completion, filtering out extreme outliers.
 */
export function updateEwmaDuration(
  previousEwmaMinutes: number | null,
  defaultServiceMinutes: number,
  servingStartedAt: Date | null | undefined,
  completedAt: Date,
  lambda: number = EWMA_LAMBDA
): EwmaUpdateResult {
  const baseline =
    previousEwmaMinutes && previousEwmaMinutes > 0
      ? previousEwmaMinutes
      : defaultServiceMinutes;

  if (!servingStartedAt) {
    return {
      ewmaMinutes: Number(baseline.toFixed(2)),
      observedMinutes: 0,
      updated: false,
      ignoredReason: "Missing serving_started_at timestamp.",
    };
  }

  const observedMinutes =
    (completedAt.getTime() - servingStartedAt.getTime()) / 60000;

  if (
    !Number.isFinite(observedMinutes) ||
    observedMinutes < MIN_VALID_SERVICE_MINUTES ||
    observedMinutes > MAX_VALID_SERVICE_MINUTES
  ) {
    return {
      ewmaMinutes: Number(baseline.toFixed(2)),
      observedMinutes: Number(Math.max(0, observedMinutes).toFixed(2)),
      updated: false,
      ignoredReason: `Observed duration outside [${MIN_VALID_SERVICE_MINUTES}m, ${MAX_VALID_SERVICE_MINUTES}m] bounds.`,
    };
  }

  const nextEwma = lambda * observedMinutes + (1 - lambda) * baseline;
  return {
    ewmaMinutes: Number(nextEwma.toFixed(2)),
    observedMinutes: Number(observedMinutes.toFixed(2)),
    updated: true,
  };
}

/**
 * Predicts wait time in seconds for a token with `positionAhead` visitors before it.
 */
export function estimateWaitTime(
  positionAhead: number,
  effectiveServiceMinutes: number,
  servingElapsedMinutesList: number[],
  activeCounterCount: number
): { estimatedWaitSeconds: number | null; isPaused: boolean } {
  if (activeCounterCount <= 0) {
    return { estimatedWaitSeconds: null, isPaused: true };
  }

  const remainingOnCounters = servingElapsedMinutesList.reduce(
    (sum, elapsed) => sum + Math.max(1.0, effectiveServiceMinutes - elapsed),
    0
  );

  const predictedMinutes =
    (Math.max(0, positionAhead) * effectiveServiceMinutes + remainingOnCounters) /
    activeCounterCount;

  return {
    estimatedWaitSeconds: Math.max(0, Math.round(predictedMinutes * 60)),
    isPaused: false,
  };
}

export function computeSmartReturnWindow(
  estimatedWaitSeconds: number | null,
  now: Date = new Date()
): SmartReturnWindow | null {
  if (estimatedWaitSeconds === null) return null;

  const baseMinutes = Math.max(0, Math.round(estimatedWaitSeconds / 60));
  if (baseMinutes === 0) {
    const iso = now.toISOString();
    return { startIso: iso, endIso: iso, minMinutes: 0, maxMinutes: 0 };
  }

  const buffer = Math.max(2, Math.round(baseMinutes * 0.15));
  const minMinutes = Math.max(1, baseMinutes - buffer);
  const maxMinutes = baseMinutes + buffer;

  return {
    startIso: new Date(now.getTime() + minMinutes * 60000).toISOString(),
    endIso: new Date(now.getTime() + maxMinutes * 60000).toISOString(),
    minMinutes,
    maxMinutes,
  };
}

export function computeQueuePressure(
  waitingCount: number,
  effectiveServiceMinutes: number,
  activeCounterCount: number,
  slaMinutes: number = 30
): QueuePressureReport {
  if (activeCounterCount <= 0 && waitingCount > 0) {
    return {
      level: "high",
      label: "Red · Counters Paused",
      ratio: 9.99,
      reason: `${waitingCount} visitor(s) waiting with 0 open counters.`,
      recommendedAction:
        "Open at least one counter to resume serving waiting visitors.",
    };
  }

  const safeCounters = Math.max(1, activeCounterCount);
  const ratio = Number(
    ((waitingCount * effectiveServiceMinutes) / (safeCounters * slaMinutes)).toFixed(2)
  );

  if (ratio >= 1.2) {
    return {
      level: "high",
      label: "Red · High Pressure",
      ratio,
      reason: `${waitingCount} waiting at ~${effectiveServiceMinutes.toFixed(1)}m avg exceeds ${safeCounters}-counter ${slaMinutes}m SLA capacity.`,
      recommendedAction:
        "Open an additional counter or pause new low-urgency arrivals if congestion persists.",
    };
  }

  if (ratio >= 0.7) {
    return {
      level: "moderate",
      label: "Amber · Elevated",
      ratio,
      reason: `${waitingCount} waiting across ${safeCounters} open counter(s) (~${effectiveServiceMinutes.toFixed(1)}m avg service).`,
      recommendedAction:
        "Monitor arrival pace and prepare a secondary counter if wait times climb.",
    };
  }

  return {
    level: "low",
    label: "Green · Normal",
    ratio,
    reason: `Capacity across ${safeCounters} open counter(s) comfortably matches current demand (${waitingCount} waiting).`,
    recommendedAction: "Maintain current counter rotation.",
  };
}
