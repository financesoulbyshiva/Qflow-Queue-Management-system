import type { PriorityClass, TokenStatus } from "@/types/database";

export type SelectionRule =
  | "EMERGENCY_OVERRIDE"
  | "AGING_PROMOTION"
  | "FAIRNESS_RATIO_CAP"
  | "WEIGHTED_PRIORITY_SCORE";

export type QueuePressureLevel = "low" | "moderate" | "high";

export interface FlowSenseToken {
  id: string;
  tokenNumber: string;
  sequenceNumber: number;
  serviceId: string;
  priorityClass: PriorityClass;
  status: TokenStatus;
  checkInAt: Date;
  servingStartedAt?: Date | null;
}

export interface FlowSenseServiceConfig {
  id: string;
  name: string;
  codePrefix: string;
  defaultServiceMinutes: number;
  ewmaServiceMinutes: number | null;
  agingThresholdMinutes: number;
  consecutivePriorityCap: number;
  consecutivePriorityCount: number;
}

export interface SelectionResult {
  token: FlowSenseToken;
  ruleApplied: SelectionRule;
  score: number;
  explanation: string;
  breakdown: {
    baseWeight: number;
    waitMinutes: number;
    agingRate: number;
    fairnessTriggered: boolean;
  };
}

export interface SmartReturnWindow {
  startIso: string;
  endIso: string;
  minMinutes: number;
  maxMinutes: number;
}

export interface QueuePressureReport {
  level: QueuePressureLevel;
  label: string;
  ratio: number;
  reason: string;
  recommendedAction: string;
}

export interface EwmaUpdateResult {
  ewmaMinutes: number;
  observedMinutes: number;
  updated: boolean;
  ignoredReason?: string;
}
