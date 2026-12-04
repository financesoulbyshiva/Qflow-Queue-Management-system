import { describe, expect, it } from "vitest";
import { validateTokenTransition } from "@/lib/queue/state-machine";

describe("Token State Machine Transitions", () => {
  it("allows valid lifecycle transitions: called -> serving -> completed", () => {
    const serve = validateTokenTransition("called", "start_serving");
    expect(serve.allowed).toBe(true);
    expect(serve.nextStatus).toBe("serving");

    const complete = validateTokenTransition("serving", "complete");
    expect(complete.allowed).toBe(true);
    expect(complete.nextStatus).toBe("completed");
  });

  it("supports recall, skip, requeue, no_show, and emergency escalation", () => {
    expect(validateTokenTransition("called", "recall")).toMatchObject({
      allowed: true,
      nextStatus: "called",
      eventType: "recalled",
    });

    expect(validateTokenTransition("called", "skip")).toMatchObject({
      allowed: true,
      nextStatus: "skipped",
      eventType: "skipped",
    });

    expect(validateTokenTransition("skipped", "requeue")).toMatchObject({
      allowed: true,
      nextStatus: "waiting",
      eventType: "reassigned",
    });

    expect(validateTokenTransition("called", "no_show")).toMatchObject({
      allowed: true,
      nextStatus: "no_show",
    });

    expect(validateTokenTransition("waiting", "escalate_emergency")).toMatchObject({
      allowed: true,
      nextStatus: "waiting",
      requiresReason: true,
    });
  });

  it("rejects duplicate or conflicting state transitions", () => {
    expect(validateTokenTransition("waiting", "complete").allowed).toBe(false);
    expect(validateTokenTransition("waiting", "start_serving").allowed).toBe(false);
    expect(validateTokenTransition("completed", "complete").allowed).toBe(false);
    expect(validateTokenTransition("completed", "cancel").allowed).toBe(false);
    expect(validateTokenTransition("cancelled", "skip").allowed).toBe(false);
    expect(validateTokenTransition("serving", "skip").allowed).toBe(false);
  });
});
