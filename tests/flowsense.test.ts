import { describe, expect, it } from "vitest";
import {
  computeQueuePressure,
  computeSmartReturnWindow,
  estimateWaitTime,
  getEffectiveServiceMinutes,
  rankWaitingQueue,
  selectNextToken,
  updateEwmaDuration,
} from "@/lib/flowsense/engine";
import type {
  FlowSenseServiceConfig,
  FlowSenseToken,
} from "@/lib/flowsense/types";

const BASE_TIME = new Date("2026-12-04T10:00:00.000Z");

function minutesAgo(mins: number): Date {
  return new Date(BASE_TIME.getTime() - mins * 60_000);
}

function makeService(
  overrides: Partial<FlowSenseServiceConfig> = {}
): FlowSenseServiceConfig {
  return {
    id: "svc-general",
    name: "General Consultation",
    codePrefix: "A",
    defaultServiceMinutes: 8,
    ewmaServiceMinutes: null,
    agingThresholdMinutes: 25,
    consecutivePriorityCap: 2,
    consecutivePriorityCount: 0,
    ...overrides,
  };
}

function makeToken(overrides: Partial<FlowSenseToken> = {}): FlowSenseToken {
  return {
    id: "tok-1",
    tokenNumber: "A-001",
    sequenceNumber: 1,
    serviceId: "svc-general",
    priorityClass: "standard",
    status: "waiting",
    checkInAt: minutesAgo(5),
    ...overrides,
  };
}

describe("FlowSense Deterministic Scheduling Engine", () => {
  it("orders standard visitors strictly in FIFO order (arrival time, then sequence)", () => {
    const svc = makeService();
    const tokens: FlowSenseToken[] = [
      makeToken({ id: "t3", tokenNumber: "A-003", sequenceNumber: 3, checkInAt: minutesAgo(2) }),
      makeToken({ id: "t1", tokenNumber: "A-001", sequenceNumber: 1, checkInAt: minutesAgo(10) }),
      makeToken({ id: "t2", tokenNumber: "A-002", sequenceNumber: 2, checkInAt: minutesAgo(10) }),
    ];

    const ranked = rankWaitingQueue(tokens, { [svc.id]: svc }, BASE_TIME);
    expect(ranked.map((r) => r.token.tokenNumber)).toEqual([
      "A-001",
      "A-002",
      "A-003",
    ]);
  });

  it("prioritizes emergency tokens ahead of priority and aged standard tokens", () => {
    const svc = makeService();
    const tokens: FlowSenseToken[] = [
      makeToken({ id: "t1", tokenNumber: "A-001", priorityClass: "standard", checkInAt: minutesAgo(45) }),
      makeToken({ id: "t2", tokenNumber: "P-002", priorityClass: "priority", checkInAt: minutesAgo(20) }),
      makeToken({ id: "t3", tokenNumber: "A-003", priorityClass: "emergency", checkInAt: minutesAgo(1) }),
    ];

    const result = selectNextToken(tokens, { [svc.id]: svc }, BASE_TIME);
    expect(result?.token.tokenNumber).toBe("A-003");
    expect(result?.ruleApplied).toBe("EMERGENCY_OVERRIDE");
    expect(result?.explanation).toContain("Emergency override");
  });

  it("applies weighted priority scheduling when no emergency or starvation guard triggers", () => {
    const svc = makeService({ consecutivePriorityCount: 1 });
    const tokens: FlowSenseToken[] = [
      makeToken({ id: "t1", tokenNumber: "A-001", priorityClass: "standard", checkInAt: minutesAgo(15) }),
      makeToken({ id: "t2", tokenNumber: "P-002", priorityClass: "priority", checkInAt: minutesAgo(2) }),
    ];

    const result = selectNextToken(tokens, { [svc.id]: svc }, BASE_TIME);
    expect(result?.token.tokenNumber).toBe("P-002");
    expect(result?.ruleApplied).toBe("WEIGHTED_PRIORITY_SCORE");
    expect(result?.score).toBe(42);
    expect(result?.explanation).toContain("P-002");
  });

  it("prevents starvation via hard aging threshold (AGING_PROMOTION)", () => {
    const svc = makeService({ agingThresholdMinutes: 25, consecutivePriorityCount: 0 });
    const tokens: FlowSenseToken[] = [
      makeToken({ id: "t1", tokenNumber: "A-004", priorityClass: "standard", checkInAt: minutesAgo(27) }),
      makeToken({ id: "t2", tokenNumber: "P-008", priorityClass: "priority", checkInAt: minutesAgo(3) }),
    ];

    const result = selectNextToken(tokens, { [svc.id]: svc }, BASE_TIME);
    expect(result?.token.tokenNumber).toBe("A-004");
    expect(result?.ruleApplied).toBe("AGING_PROMOTION");
    expect(result?.breakdown.fairnessTriggered).toBe(true);
    expect(result?.explanation).toContain("waited 27m");
  });

  it("prevents starvation via consecutive priority cap (FAIRNESS_RATIO_CAP)", () => {
    const svc = makeService({ consecutivePriorityCap: 2, consecutivePriorityCount: 2 });
    const tokens: FlowSenseToken[] = [
      makeToken({ id: "t1", tokenNumber: "A-009", priorityClass: "standard", checkInAt: minutesAgo(8) }),
      makeToken({ id: "t2", tokenNumber: "P-009", priorityClass: "priority", checkInAt: minutesAgo(10) }),
    ];

    const result = selectNextToken(tokens, { [svc.id]: svc }, BASE_TIME);
    expect(result?.token.tokenNumber).toBe("A-009");
    expect(result?.ruleApplied).toBe("FAIRNESS_RATIO_CAP");
    expect(result?.breakdown.fairnessTriggered).toBe(true);
  });

  it("simulates consecutive priority cap across full queue ranking", () => {
    const svc = makeService({ consecutivePriorityCap: 2, consecutivePriorityCount: 0 });
    const tokens: FlowSenseToken[] = [
      makeToken({ id: "p1", tokenNumber: "P-001", sequenceNumber: 1, priorityClass: "priority", checkInAt: minutesAgo(5) }),
      makeToken({ id: "p2", tokenNumber: "P-002", sequenceNumber: 2, priorityClass: "priority", checkInAt: minutesAgo(4) }),
      makeToken({ id: "p3", tokenNumber: "P-003", sequenceNumber: 3, priorityClass: "priority", checkInAt: minutesAgo(3) }),
      makeToken({ id: "s1", tokenNumber: "A-004", sequenceNumber: 4, priorityClass: "standard", checkInAt: minutesAgo(10) }),
    ];

    const ranked = rankWaitingQueue(tokens, { [svc.id]: svc }, BASE_TIME);
    expect(ranked.map((r) => r.token.tokenNumber)).toEqual([
      "P-001",
      "P-002",
      "A-004", // Guaranteed after 2 consecutive priority tokens
      "P-003",
    ]);
  });

  it("returns null for empty waiting queues and stays 100% deterministic", () => {
    const svc = makeService();
    expect(selectNextToken([], { [svc.id]: svc }, BASE_TIME)).toBeNull();

    const tokens = [
      makeToken({ id: "a", tokenNumber: "A-001", checkInAt: minutesAgo(12) }),
      makeToken({ id: "b", tokenNumber: "P-002", priorityClass: "priority", checkInAt: minutesAgo(4) }),
    ];
    const first = selectNextToken(tokens, { [svc.id]: svc }, BASE_TIME);
    const second = selectNextToken(tokens, { [svc.id]: svc }, BASE_TIME);
    expect(first).toEqual(second);
  });
});

describe("FlowSense Wait-Time Estimation & Queue Pressure", () => {
  it("falls back gracefully to default service duration when no EWMA history exists", () => {
    const svc = makeService({ defaultServiceMinutes: 8, ewmaServiceMinutes: null });
    expect(getEffectiveServiceMinutes(svc)).toBe(8);
  });

  it("updates EWMA smoothly and ignores invalid outliers", () => {
    const start = new Date("2026-12-04T09:50:00.000Z");
    const validEnd = new Date("2026-12-04T10:00:00.000Z"); // 10 min
    const updated = updateEwmaDuration(8, 8, start, validEnd, 0.3);
    expect(updated.updated).toBe(true);
    expect(updated.ewmaMinutes).toBe(8.6);

    // Outlier < 0.5 min ignored
    const tooFast = updateEwmaDuration(8.6, 8, start, new Date(start.getTime() + 10_000));
    expect(tooFast.updated).toBe(false);
    expect(tooFast.ewmaMinutes).toBe(8.6);

    // Outlier > 120 min ignored
    const tooSlow = updateEwmaDuration(8.6, 8, start, new Date(start.getTime() + 180 * 60_000));
    expect(tooSlow.updated).toBe(false);
    expect(tooSlow.ewmaMinutes).toBe(8.6);
  });

  it("estimates wait time across multiple open counters and handles paused counters", () => {
    // 4 ahead, 6m avg, 1 counter serving (2m elapsed -> 4m left), 2 open counters => (4*6 + 4)/2 = 14m = 840s
    const est = estimateWaitTime(4, 6, [2], 2);
    expect(est.isPaused).toBe(false);
    expect(est.estimatedWaitSeconds).toBe(840);

    const paused = estimateWaitTime(4, 6, [], 0);
    expect(paused.isPaused).toBe(true);
    expect(paused.estimatedWaitSeconds).toBeNull();
  });

  it("computes Smart Return Window and CrowdSense pressure levels accurately", () => {
    const win = computeSmartReturnWindow(900, BASE_TIME); // 15 min -> +/- 2m => 13-17m
    expect(win).not.toBeNull();
    expect(win?.minMinutes).toBe(13);
    expect(win?.maxMinutes).toBe(17);

    expect(computeQueuePressure(2, 8, 2).level).toBe("low"); // (2*8)/(2*30) = 0.27
    expect(computeQueuePressure(7, 8, 2).level).toBe("moderate"); // (7*8)/60 = 0.93
    expect(computeQueuePressure(12, 8, 2).level).toBe("high"); // (12*8)/60 = 1.60
    expect(computeQueuePressure(3, 8, 0).level).toBe("high"); // 0 counters open
  });
});
