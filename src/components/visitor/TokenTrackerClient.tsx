"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { PriorityClass, TokenStatus } from "@/types/database";

export interface PublicTokenSnapshot {
  tokenId: string;
  organization: { id: string; name: string; slug: string };
  serviceName: string;
  tokenNumber: string;
  status: TokenStatus;
  priorityClass: PriorityClass;
  accessibilityNeeds: boolean;
  counterName: string | null;
  positionAhead: number;
  estimatedWaitSeconds: number | null;
  isPaused: boolean;
  smartReturnWindow: {
    startIso: string;
    endIso: string;
    minMinutes: number;
    maxMinutes: number;
  } | null;
  queuePressure: "low" | "moderate" | "high";
  currentlyServing: Array<{
    tokenNumber: string;
    status: string;
    counterName: string;
  }>;
  checkInAt: string;
  calledAt: string | null;
  servingStartedAt: string | null;
  completedAt: string | null;
}

function formatClockRange(startIso: string, endIso: string): string {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `${fmt(startIso)} – ${fmt(endIso)}`;
}

function statusStep(status: TokenStatus): number {
  switch (status) {
    case "waiting":
    case "skipped":
      return 1;
    case "called":
      return 2;
    case "serving":
      return 3;
    case "completed":
    case "cancelled":
    case "no_show":
      return 4;
  }
}

function statusBadgeVariant(
  status: TokenStatus
): "secondary" | "success" | "warning" | "error" | "neutral" {
  switch (status) {
    case "called":
    case "serving":
    case "completed":
      return "success";
    case "skipped":
      return "warning";
    case "cancelled":
    case "no_show":
      return "error";
    default:
      return "secondary";
  }
}

export function TokenTrackerClient({
  initialData,
}: {
  initialData: PublicTokenSnapshot;
}) {
  const [data, setData] = useState<PublicTokenSnapshot>(initialData);
  const [nearTurnAlert, setNearTurnAlert] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const prevStatusRef = useRef<TokenStatus>(initialData.status);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/public/tokens/${data.tokenId}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.data) {
        setData(json.data);
      }
    } catch {
      // Keep last known snapshot
    }
  }, [data.tokenId]);

  // Subscribe to sanitized Realtime Broadcast + 15s polling fallback
  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      ?.channel(`token:${data.tokenId}`)
      .on("broadcast", { event: "token:updated" }, () => {
        void refreshStatus();
      })
      .subscribe();

    const interval = setInterval(() => {
      void refreshStatus();
    }, 15000);

    const onFocus = () => void refreshStatus();
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [data.tokenId, refreshStatus]);

  // Near-turn alert vibration when token is called or within 2 turns
  useEffect(() => {
    const wasCalled =
      prevStatusRef.current !== "called" && data.status === "called";
    prevStatusRef.current = data.status;

    if (
      nearTurnAlert &&
      (wasCalled || (data.status === "waiting" && data.positionAhead <= 2))
    ) {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate?.(wasCalled ? [200, 100, 200] : [120]);
      }
    }
  }, [data.status, data.positionAhead, nearTurnAlert]);

  async function handleCancelToken() {
    setCancelling(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/public/tokens/${data.tokenId}/cancel`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json?.error?.message ?? "Unable to cancel token.");
        return;
      }
      setConfirmCancel(false);
      await refreshStatus();
    } catch {
      setActionError("Network error while cancelling token.");
    } finally {
      setCancelling(false);
    }
  }

  const step = statusStep(data.status);
  const waitDisplay =
    data.status === "called"
      ? "Now"
      : data.status === "serving"
        ? "In service"
        : data.status !== "waiting"
          ? "—"
          : data.isPaused
            ? "Paused"
            : data.smartReturnWindow
              ? `${data.smartReturnWindow.minMinutes}–${data.smartReturnWindow.maxMinutes} min`
              : "—";

  const instructionText =
    data.status === "called"
      ? `Your token has been called! Please proceed to ${data.counterName ?? "your assigned counter"} now.`
      : data.status === "serving"
        ? `You are currently being served at ${data.counterName ?? "the counter"}.`
        : data.status === "completed"
          ? `Your visit at ${data.organization.name} is complete. Thank you.`
          : data.status === "cancelled"
            ? "This token was cancelled. You may join the queue again if needed."
            : data.status === "no_show"
              ? "This token was marked no-show. Please contact the reception desk."
              : data.status === "skipped"
                ? "Your token was temporarily skipped. Please speak with counter staff to be recalled."
                : "Please remain near the waiting area. When your status changes to Called, proceed to the indicated counter.";

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center px-4 py-6 sm:py-10">
      <div className="w-full max-w-md flex flex-col gap-5">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded bg-primary text-on-primary flex items-center justify-center font-headline text-label-lg shrink-0"
              aria-hidden="true"
            >
              {data.organization.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-headline text-headline-sm text-on-surface leading-tight truncate">
                {data.organization.name}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant truncate">
                {data.serviceName}
                {data.counterName ? ` · ${data.counterName}` : ""}
              </p>
            </div>
          </div>
          <Badge variant="success" dotColor="success" mono>
            Live
          </Badge>
        </header>

        <main className="flex flex-col gap-5">
          {/* Token Hero Card */}
          <section
            aria-label="Your token status"
            aria-live={data.status === "called" ? "assertive" : "polite"}
            className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col items-center text-center gap-4"
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-label text-label-md text-on-surface-variant">
                Your Token
              </span>
              <Badge variant={statusBadgeVariant(data.status)}>
                <span className="capitalize">{data.status.replace("_", " ")}</span>
              </Badge>
            </div>

            <p className="font-mono text-mono-display text-primary tabular-nums tracking-tight">
              {data.tokenNumber}
            </p>

            {/* Smart Return Window */}
            <div className="w-full bg-secondary-container border border-outline-variant rounded-lg p-4 text-left flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-secondary-container">
                  {data.status === "waiting"
                    ? "Smart Return Window"
                    : "Current Turn Status"}
                </span>
                {data.smartReturnWindow && data.status === "waiting" ? (
                  <span className="font-mono text-mono-sm text-on-secondary-container tabular-nums">
                    {formatClockRange(
                      data.smartReturnWindow.startIso,
                      data.smartReturnWindow.endIso
                    )}
                  </span>
                ) : null}
              </div>
              <p className="font-mono text-mono-lg text-primary tabular-nums">
                {waitDisplay}
              </p>
              <p className="font-body text-body-md text-on-secondary-container">
                {data.status === "called"
                  ? `Head to ${data.counterName ?? "your counter"} now.`
                  : data.status === "waiting" && data.smartReturnWindow
                    ? `Estimated ${data.smartReturnWindow.minMinutes}–${data.smartReturnWindow.maxMinutes} minutes based on recent counter pace.`
                    : data.isPaused
                      ? "All counters are temporarily paused."
                      : instructionText}
              </p>
            </div>

            <div className="w-full grid grid-cols-2 gap-3 pt-2 border-t border-outline-variant">
              <div className="bg-surface-container-low rounded-lg p-3.5 text-left">
                <p className="font-body text-body-sm text-on-surface-variant">
                  Ahead of You
                </p>
                <p className="font-mono text-mono-lg text-on-surface tabular-nums mt-0.5">
                  {data.status === "waiting" ? data.positionAhead : 0}
                </p>
              </div>
              <div className="bg-surface-container-low rounded-lg p-3.5 text-left">
                <p className="font-body text-body-sm text-on-surface-variant">
                  Priority Tier
                </p>
                <p className="font-mono text-mono-md text-on-surface capitalize mt-1">
                  {data.priorityClass}
                </p>
              </div>
            </div>

            {data.currentlyServing.length > 0 ? (
              <div className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-surface border border-outline-variant">
                <span className="font-body text-body-md text-on-surface-variant">
                  Now Serving
                </span>
                <span className="font-mono text-mono-md text-on-surface font-semibold tabular-nums">
                  {data.currentlyServing[0].tokenNumber} ·{" "}
                  {data.currentlyServing[0].counterName}
                </span>
              </div>
            ) : null}
          </section>

          {/* 4-Step Progress Bar */}
          <Card className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Queue Progress
              </h2>
              <span className="font-mono text-mono-sm text-on-surface-variant">
                Step {step}/4
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Waiting", idx: 1 },
                { label: "Called", idx: 2 },
                { label: "Serving", idx: 3 },
                { label: "Done", idx: 4 },
              ].map((s) => (
                <div key={s.idx} className="flex flex-col gap-1.5">
                  <div
                    className={`h-2 rounded-full ${
                      s.idx <= step ? "bg-primary" : "bg-surface-container"
                    }`}
                  />
                  <span
                    className={`font-label text-label-md ${
                      s.idx <= step
                        ? "text-on-surface"
                        : "text-on-surface-variant"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Near-Turn Alert Toggle */}
          <Card className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Bell
                className="w-5 h-5 text-primary mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-label text-label-md text-on-surface">
                  Near-turn alert
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Vibrate when 2 tokens away or called
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={nearTurnAlert}
                onChange={(e) => setNearTurnAlert(e.target.checked)}
                className="sr-only peer"
              />
              <span className="w-11 h-6 bg-surface-container rounded-full peer peer-checked:bg-primary after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-surface-container-lowest after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
            </label>
          </Card>

          {/* Instructions */}
          <Card tone="low" className="flex flex-col gap-2">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Instructions
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {instructionText}
            </p>
          </Card>

          {/* Visitor Self-Cancel */}
          {data.status === "waiting" ? (
            <div className="flex flex-col gap-3">
              {actionError ? (
                <div
                  role="alert"
                  className="rounded-lg bg-error-container text-on-error-container border border-outline-variant px-4 py-3 font-body text-body-sm"
                >
                  {actionError}
                </div>
              ) : null}

              {!confirmCancel ? (
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => setConfirmCancel(true)}
                >
                  <XCircle className="w-4 h-4 text-error" aria-hidden="true" />
                  <span>Leave Queue / Cancel Token</span>
                </Button>
              ) : (
                <Card className="flex flex-col gap-3 border-error">
                  <p className="font-body text-body-sm text-on-surface">
                    Cancel token <strong>{data.tokenNumber}</strong>? Your place
                    in line cannot be restored once cancelled.
                  </p>
                  <div className="flex items-center gap-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth
                      onClick={() => setConfirmCancel(false)}
                    >
                      Keep Token
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      fullWidth
                      disabled={cancelling}
                      onClick={handleCancelToken}
                    >
                      {cancelling ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        "Confirm Cancel"
                      )}
                    </Button>
                  </div>
                </Card>
              )}
            </div>
          ) : data.organization.slug ? (
            <Link
              href={`/q/${data.organization.slug}`}
              className="inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-primary hover:bg-surface-container-low"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Join Queue Again</span>
            </Link>
          ) : null}
        </main>
      </div>
    </div>
  );
}
