import type { TokenStatus } from "@/types/database";

export type TokenTransitionAction =
  | "start_serving"
  | "complete"
  | "recall"
  | "skip"
  | "no_show"
  | "requeue"
  | "escalate_emergency"
  | "cancel";

export interface TransitionRuleResult {
  allowed: boolean;
  nextStatus: TokenStatus;
  eventType:
    | "started_serving"
    | "completed"
    | "recalled"
    | "skipped"
    | "no_show"
    | "reassigned"
    | "priority_escalated"
    | "cancelled";
  requiresReason: boolean;
  errorMessage?: string;
}

export function validateTokenTransition(
  currentStatus: TokenStatus,
  action: TokenTransitionAction
): TransitionRuleResult {
  switch (action) {
    case "start_serving":
      if (currentStatus !== "called") {
        return {
          allowed: false,
          nextStatus: currentStatus,
          eventType: "started_serving",
          requiresReason: false,
          errorMessage: `Cannot start serving from '${currentStatus}'; token must be 'called'.`,
        };
      }
      return {
        allowed: true,
        nextStatus: "serving",
        eventType: "started_serving",
        requiresReason: false,
      };

    case "complete":
      if (currentStatus !== "serving") {
        return {
          allowed: false,
          nextStatus: currentStatus,
          eventType: "completed",
          requiresReason: false,
          errorMessage: `Cannot complete token from '${currentStatus}'; token must be 'serving'.`,
        };
      }
      return {
        allowed: true,
        nextStatus: "completed",
        eventType: "completed",
        requiresReason: false,
      };

    case "recall":
      if (currentStatus !== "called") {
        return {
          allowed: false,
          nextStatus: currentStatus,
          eventType: "recalled",
          requiresReason: false,
          errorMessage: `Cannot recall token from '${currentStatus}'; token must be 'called'.`,
        };
      }
      return {
        allowed: true,
        nextStatus: "called",
        eventType: "recalled",
        requiresReason: false,
      };

    case "skip":
      if (currentStatus !== "called") {
        return {
          allowed: false,
          nextStatus: currentStatus,
          eventType: "skipped",
          requiresReason: false,
          errorMessage: `Cannot skip token from '${currentStatus}'; token must be 'called'.`,
        };
      }
      return {
        allowed: true,
        nextStatus: "skipped",
        eventType: "skipped",
        requiresReason: false,
      };

    case "no_show":
      if (currentStatus !== "called") {
        return {
          allowed: false,
          nextStatus: currentStatus,
          eventType: "no_show",
          requiresReason: false,
          errorMessage: `Cannot mark no-show from '${currentStatus}'; token must be 'called'.`,
        };
      }
      return {
        allowed: true,
        nextStatus: "no_show",
        eventType: "no_show",
        requiresReason: false,
      };

    case "requeue":
      if (currentStatus !== "skipped") {
        return {
          allowed: false,
          nextStatus: currentStatus,
          eventType: "reassigned",
          requiresReason: false,
          errorMessage: `Cannot requeue token from '${currentStatus}'; only 'skipped' tokens can be requeued.`,
        };
      }
      return {
        allowed: true,
        nextStatus: "waiting",
        eventType: "reassigned",
        requiresReason: false,
      };

    case "escalate_emergency":
      if (currentStatus !== "waiting") {
        return {
          allowed: false,
          nextStatus: currentStatus,
          eventType: "priority_escalated",
          requiresReason: true,
          errorMessage: `Cannot escalate token from '${currentStatus}'; only 'waiting' tokens can be escalated.`,
        };
      }
      return {
        allowed: true,
        nextStatus: "waiting",
        eventType: "priority_escalated",
        requiresReason: true,
      };

    case "cancel":
      if (!["waiting", "called", "serving", "skipped"].includes(currentStatus)) {
        return {
          allowed: false,
          nextStatus: currentStatus,
          eventType: "cancelled",
          requiresReason: false,
          errorMessage: `Token in terminal state '${currentStatus}' cannot be cancelled.`,
        };
      }
      return {
        allowed: true,
        nextStatus: "cancelled",
        eventType: "cancelled",
        requiresReason: false,
      };
  }
}
