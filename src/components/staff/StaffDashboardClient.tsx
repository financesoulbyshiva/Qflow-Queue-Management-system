"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Gauge,
  Loader2,
  Megaphone,
  Play,
  Plus,
  RotateCcw,
  Search,
  Siren,
  SkipForward,
  UserX,
  X,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InputField } from "@/components/ui/InputField";
import type { CounterStatus, PriorityClass, TokenStatus } from "@/types/database";

export interface StaffDashboardData {
  organization: { id: string; name: string; slug: string; org_type: string };
  session: {
    id: string;
    session_date: string;
    status: string;
    current_sequence: number;
  } | null;
  services: Array<{
    id: string;
    name: string;
    codePrefix: string;
    effectiveMinutes: number;
  }>;
  counters: Array<{
    id: string;
    name: string;
    code: string;
    supported_service_ids: string[];
    status: CounterStatus;
  }>;
  activeCounterTokens: Array<{
    id: string;
    counterId: string | null;
    tokenNumber: string;
    visitorName: string | null;
    serviceId: string;
    serviceName: string;
    priorityClass: PriorityClass;
    priorityReason: string | null;
    accessibilityNeeds: boolean;
    status: TokenStatus;
    schedulingExplanation: string | null;
    checkInAt: string;
    calledAt: string | null;
    servingStartedAt: string | null;
  }>;
  waitingQueue: Array<{
    id: string;
    tokenNumber: string;
    visitorName: string | null;
    serviceId: string;
    serviceName: string;
    priorityClass: PriorityClass;
    priorityReason: string | null;
    accessibilityNeeds: boolean;
    status: TokenStatus;
    checkInAt: string;
    estimatedWaitMinutes: number | null;
    predictedRule: string;
    predictedReason: string;
  }>;
  skippedTokens: Array<{
    id: string;
    tokenNumber: string;
    visitorName: string | null;
    serviceName: string;
    priorityClass: PriorityClass;
  }>;
  stats: {
    totalWaiting: number;
    priorityWaiting: number;
    completedToday: number;
    avgEstWaitMinutes: number;
    avgServiceMinutes: number;
  };
  crowdSense: {
    level: "low" | "moderate" | "high";
    label: string;
    ratio: number;
    reason: string;
    recommendedAction: string;
  };
  recentEvents: Array<{
    id: string;
    tokenNumber: string;
    eventType: string;
    reason: string | null;
    createdAt: string;
  }>;
}

export interface StaffDashboardClientProps {
  initialData: StaffDashboardData;
  userName: string;
  userRole: string;
}

export function StaffDashboardClient({
  initialData,
  userName,
  userRole,
}: StaffDashboardClientProps) {
  const [data, setData] = useState<StaffDashboardData>(initialData);
  const [selectedCounterId, setSelectedCounterId] = useState<string>(
    initialData.counters.find((c) => c.status === "open")?.id ??
      initialData.counters[0]?.id ??
      ""
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [lastDecision, setLastDecision] = useState<string | null>(null);

  // Walk-In / Emergency Modal state
  const [walkInModalOpen, setWalkInModalOpen] = useState(false);
  const [walkInServiceId, setWalkInServiceId] = useState(
    initialData.services[0]?.id ?? ""
  );
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInPriority, setWalkInPriority] =
    useState<PriorityClass>("standard");
  const [walkInReason, setWalkInReason] = useState("");
  const [walkInAccessibility, setWalkInAccessibility] = useState(false);

  const refreshDashboard = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/staff/dashboard?organizationId=${data.organization.id}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const json = await res.json();
      if (json?.data) {
        setData(json.data);
      }
    } catch {
      // Keep last known snapshot
    }
  }, [data.organization.id]);

  // Subscribe to Realtime Broadcast + 15s polling fallback
  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      ?.channel(`org:${data.organization.id}:staff`)
      .on("broadcast", { event: "staff:sync" }, () => {
        void refreshDashboard();
      })
      .subscribe();

    const interval = setInterval(() => {
      void refreshDashboard();
    }, 15000);

    return () => {
      clearInterval(interval);
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [data.organization.id, refreshDashboard]);

  const selectedCounter =
    data.counters.find((c) => c.id === selectedCounterId) ?? null;

  const activeTokenOnCounter =
    data.activeCounterTokens.find((t) => t.counterId === selectedCounterId) ??
    null;

  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.waitingQueue;
    return data.waitingQueue.filter(
      (item) =>
        item.tokenNumber.toLowerCase().includes(q) ||
        (item.visitorName ?? "").toLowerCase().includes(q) ||
        item.serviceName.toLowerCase().includes(q) ||
        item.priorityClass.toLowerCase().includes(q)
    );
  }, [data.waitingQueue, searchQuery]);

  async function handleCallNext() {
    if (!selectedCounter) return;
    setBusyAction("call_next");
    setErrorBanner(null);

    try {
      const res = await fetch(
        `/api/staff/counters/${selectedCounter.id}/call-next`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ organizationId: data.organization.id }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorBanner(json?.error?.message ?? "Failed to call next token.");
        return;
      }

      if (json?.data?.decision?.explanation) {
        setLastDecision(json.data.decision.explanation);
      } else if (json?.data?.message) {
        setLastDecision(json.data.message);
      }
      await refreshDashboard();
    } catch {
      setErrorBanner("Network error while calling next token.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTokenTransition(
    tokenId: string,
    action:
      | "start_serving"
      | "complete"
      | "recall"
      | "skip"
      | "no_show"
      | "requeue"
      | "escalate_emergency"
      | "cancel",
    reason?: string
  ) {
    setBusyAction(`${action}:${tokenId}`);
    setErrorBanner(null);

    try {
      const res = await fetch(`/api/staff/tokens/${tokenId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: data.organization.id,
          action,
          counterId: selectedCounter?.id,
          reason,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorBanner(json?.error?.message ?? `Action '${action}' failed.`);
        return;
      }
      await refreshDashboard();
    } catch {
      setErrorBanner("Network error updating token status.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCounterStatusChange(nextStatus: CounterStatus) {
    if (!selectedCounter) return;
    setBusyAction("counter_status");
    setErrorBanner(null);
    try {
      const res = await fetch(
        `/api/staff/counters/${selectedCounter.id}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            organizationId: data.organization.id,
            status: nextStatus,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorBanner(json?.error?.message ?? "Unable to update counter status.");
        return;
      }
      await refreshDashboard();
    } catch {
      setErrorBanner("Network error updating counter.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSessionAction(action: "open" | "pause" | "resume" | "close") {
    setBusyAction(`session:${action}`);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/staff/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: data.organization.id,
          action,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorBanner(json?.error?.message ?? "Unable to update session.");
        return;
      }
      await refreshDashboard();
    } catch {
      setErrorBanner("Network error updating session.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateWalkIn(e: FormEvent) {
    e.preventDefault();
    if (!walkInServiceId) return;
    setBusyAction("walk_in");
    setErrorBanner(null);

    try {
      const res = await fetch("/api/staff/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: data.organization.id,
          serviceId: walkInServiceId,
          visitorName: walkInName.trim() || undefined,
          visitorPhone: walkInPhone.trim() || undefined,
          priorityClass: walkInPriority,
          priorityReason: walkInReason.trim() || undefined,
          accessibilityNeeds: walkInAccessibility,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorBanner(json?.error?.message ?? "Failed to create walk-in token.");
        return;
      }

      setLastDecision(
        `Issued walk-in token ${json.data.tokenNumber} (${json.data.priorityClass}).`
      );
      setWalkInModalOpen(false);
      setWalkInName("");
      setWalkInPhone("");
      setWalkInReason("");
      setWalkInPriority("standard");
      setWalkInAccessibility(false);
      await refreshDashboard();
    } catch {
      setErrorBanner("Network error creating walk-in token.");
    } finally {
      setBusyAction(null);
    }
  }

  function openWalkInModal(priority: PriorityClass) {
    setWalkInPriority(priority);
    setWalkInReason(priority === "emergency" ? "Urgent clinical triage" : "");
    setWalkInModalOpen(true);
  }

  const csBadgeVariant =
    data.crowdSense.level === "high"
      ? "error"
      : data.crowdSense.level === "moderate"
        ? "warning"
        : "success";

  const csDotColor =
    data.crowdSense.level === "high"
      ? "error"
      : data.crowdSense.level === "moderate"
        ? "warning"
        : "success";

  return (
    <AppShell
      orgName={data.organization.name}
      orgSlug={data.organization.slug}
      userName={userName}
      userRole={userRole}
    >
      <div className="flex flex-col gap-6">
        {/* Title, Counter Bar, Session Controls, Walk-In & Emergency Triggers */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-on-surface">
              Staff Operations
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Deterministic FlowSense counter operations for{" "}
              {data.organization.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {data.counters.length > 0 ? (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Active counter"
                  value={selectedCounterId}
                  onChange={(e) => setSelectedCounterId(e.target.value)}
                  className="min-h-11 rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface pr-8 py-2 focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  {data.counters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.status})
                    </option>
                  ))}
                </select>
                {selectedCounter ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyAction === "counter_status"}
                    onClick={() =>
                      handleCounterStatusChange(
                        selectedCounter.status === "open" ? "paused" : "open"
                      )
                    }
                  >
                    {selectedCounter.status === "open"
                      ? "Pause Desk"
                      : "Open Desk"}
                  </Button>
                ) : null}
              </div>
            ) : null}

            <Button
              variant="secondary"
              onClick={() => openWalkInModal("standard")}
              disabled={!data.session || data.session.status !== "active"}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Walk-In Token</span>
            </Button>

            <Button
              variant="destructive"
              onClick={() => openWalkInModal("emergency")}
              disabled={!data.session || data.session.status !== "active"}
            >
              <Siren className="w-4 h-4" aria-hidden="true" />
              <span>Emergency Priority</span>
            </Button>
          </div>
        </div>

        {/* Session Banner */}
        <Card tone="low" padding="sm" className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Badge
              variant={
                data.session?.status === "active"
                  ? "success"
                  : data.session?.status === "paused"
                    ? "warning"
                    : "neutral"
              }
              dotColor={
                data.session?.status === "active"
                  ? "success"
                  : data.session?.status === "paused"
                    ? "warning"
                    : undefined
              }
            >
              {data.session
                ? `Session ${data.session.status} · ${data.session.session_date}`
                : "No Open Session"}
            </Badge>
            {data.session ? (
              <span className="font-mono text-mono-sm text-on-surface-variant">
                Seq #{data.session.current_sequence}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {!data.session ? (
              <Button
                size="sm"
                disabled={busyAction === "session:open"}
                onClick={() => handleSessionAction("open")}
              >
                Open Daily Session
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={Boolean(busyAction)}
                  onClick={() =>
                    handleSessionAction(
                      data.session?.status === "active" ? "pause" : "resume"
                    )
                  }
                >
                  {data.session.status === "active" ? "Pause Queue" : "Resume Queue"}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleSessionAction("close")}
                >
                  Close Session
                </Button>
              </>
            )}
          </div>
        </Card>

        {errorBanner ? (
          <div
            role="alert"
            className="rounded-lg bg-error-container text-on-error-container border border-outline-variant px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-body text-body-sm">{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label="Dismiss error"
              className="p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        {/* Top 4 KPI Metrics */}
        <section
          aria-label="Queue summary metrics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4 items-stretch"
        >
          <Card className="flex flex-col justify-between gap-2">
            <span className="font-label text-label-md text-on-surface-variant">
              Total Waiting
            </span>
            <p className="font-mono text-mono-lg text-on-surface tabular-nums">
              {data.stats.totalWaiting}
            </p>
            <span className="font-body text-body-sm text-on-surface-variant">
              {data.stats.priorityWaiting} priority/emergency
            </span>
          </Card>

          <Card className="flex flex-col justify-between gap-2">
            <span className="font-label text-label-md text-on-surface-variant">
              Currently Serving
            </span>
            <p className="font-mono text-mono-lg text-primary tabular-nums">
              {activeTokenOnCounter?.tokenNumber ?? "—"}
            </p>
            <span className="font-body text-body-sm text-on-surface-variant">
              {selectedCounter?.name ?? "No counter selected"}
            </span>
          </Card>

          <Card className="flex flex-col justify-between gap-2">
            <span className="font-label text-label-md text-on-surface-variant">
              Avg Est. Wait
            </span>
            <p className="font-mono text-mono-lg text-on-surface tabular-nums">
              {data.stats.avgEstWaitMinutes} min
            </p>
            <span className="font-body text-body-sm text-on-surface-variant">
              FlowSense EWMA estimate
            </span>
          </Card>

          <Card className="flex flex-col justify-between gap-2">
            <span className="font-label text-label-md text-on-surface-variant">
              Completed Today
            </span>
            <p className="font-mono text-mono-lg text-on-surface tabular-nums">
              {data.stats.completedToday}
            </p>
            <span className="font-body text-body-sm text-on-surface-variant">
              Avg service {data.stats.avgServiceMinutes}m
            </span>
          </Card>
        </section>

        {/* CrowdSense — Queue Pressure Intelligence */}
        <section
          aria-label="CrowdSense Queue Pressure"
          className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                <Gauge className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    CrowdSense — Queue Pressure
                  </h2>
                  <Badge variant={csBadgeVariant} dotColor={csDotColor}>
                    {data.crowdSense.label}
                  </Badge>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Pressure ratio{" "}
                  <span className="font-mono">{data.crowdSense.ratio}</span> ·{" "}
                  {data.stats.totalWaiting} waiting ·{" "}
                  {data.counters.filter((c) => c.status === "open").length} open
                  counter(s)
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-outline-variant">
            <div className="bg-surface-container-low rounded-lg p-3.5">
              <p className="font-label text-label-md text-on-surface mb-1">
                Why this pressure level
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                {data.crowdSense.reason}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-lg p-3.5">
              <p className="font-label text-label-md text-on-surface mb-1">
                Recommended Action
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                {data.crowdSense.recommendedAction}
              </p>
            </div>
          </div>
        </section>

        {/* Primary Operations Split */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Now Serving Focal Card + Skipped + Recent Activity */}
          <div className="xl:col-span-5 flex flex-col gap-6">
            <Card className="flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3">
                <span className="font-label text-label-md text-on-surface-variant">
                  Active Desk · {selectedCounter?.name ?? "None"}
                </span>
                {activeTokenOnCounter ? (
                  <Badge variant="success" dotColor="success">
                    <span className="capitalize">
                      {activeTokenOnCounter.status}
                    </span>
                  </Badge>
                ) : (
                  <Badge variant="neutral">Idle</Badge>
                )}
              </div>

              <div className="bg-primary text-on-primary rounded-lg p-6 flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-mono text-mono-display-mobile sm:text-mono-display tabular-nums">
                    {activeTokenOnCounter?.tokenNumber ?? "—"}
                  </span>
                  {activeTokenOnCounter ? (
                    <span className="font-mono text-mono-sm px-2.5 py-1 rounded bg-primary-container text-on-primary-container uppercase">
                      {activeTokenOnCounter.priorityClass}
                    </span>
                  ) : null}
                </div>
                <p className="font-headline text-headline-sm text-on-primary">
                  {activeTokenOnCounter
                    ? activeTokenOnCounter.visitorName || "Walk-in / Anonymous Visitor"
                    : "Ready for Next Token"}
                </p>
                <p className="font-body text-body-sm text-primary-container">
                  {activeTokenOnCounter
                    ? `${activeTokenOnCounter.serviceName}${
                        activeTokenOnCounter.accessibilityNeeds
                          ? " · Mobility Assistance"
                          : ""
                      }`
                    : data.waitingQueue.length > 0
                      ? `${data.waitingQueue.length} waiting in queue`
                      : "Waiting queue is empty"}
                </p>
              </div>

              {/* FlowSense Decision Explanation */}
              {activeTokenOnCounter?.schedulingExplanation || lastDecision ? (
                <div className="rounded-lg bg-secondary-container text-on-secondary-container border border-outline-variant px-3.5 py-2.5 font-body text-body-sm">
                  <strong className="font-label text-label-md">
                    FlowSense:
                  </strong>{" "}
                  {activeTokenOnCounter?.schedulingExplanation ?? lastDecision}
                </div>
              ) : null}

              {/* Action Controls */}
              <div className="grid grid-cols-2 gap-3">
                <Button
                  size="lg"
                  className="col-span-2"
                  disabled={
                    Boolean(busyAction) ||
                    !selectedCounter ||
                    selectedCounter.status !== "open" ||
                    Boolean(activeTokenOnCounter) ||
                    data.waitingQueue.length === 0 ||
                    data.session?.status !== "active"
                  }
                  onClick={handleCallNext}
                >
                  {busyAction === "call_next" ? (
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Megaphone className="w-5 h-5" aria-hidden="true" />
                  )}
                  <span>Call Next Token</span>
                </Button>

                {activeTokenOnCounter?.status === "called" ? (
                  <Button
                    className="col-span-2 bg-success text-on-success hover:opacity-90"
                    disabled={Boolean(busyAction)}
                    onClick={() =>
                      handleTokenTransition(
                        activeTokenOnCounter.id,
                        "start_serving"
                      )
                    }
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Start Service</span>
                  </Button>
                ) : null}

                {activeTokenOnCounter?.status === "serving" ? (
                  <Button
                    className="col-span-2 bg-success text-on-success hover:opacity-90"
                    disabled={Boolean(busyAction)}
                    onClick={() =>
                      handleTokenTransition(activeTokenOnCounter.id, "complete")
                    }
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Complete Service</span>
                  </Button>
                ) : null}

                <Button
                  variant="secondary"
                  disabled={
                    Boolean(busyAction) ||
                    activeTokenOnCounter?.status !== "called"
                  }
                  onClick={() =>
                    activeTokenOnCounter &&
                    handleTokenTransition(activeTokenOnCounter.id, "recall")
                  }
                >
                  <BellRing className="w-4 h-4" aria-hidden="true" />
                  <span>Recall</span>
                </Button>

                <Button
                  variant="secondary"
                  disabled={
                    Boolean(busyAction) ||
                    activeTokenOnCounter?.status !== "called"
                  }
                  onClick={() =>
                    activeTokenOnCounter &&
                    handleTokenTransition(activeTokenOnCounter.id, "skip")
                  }
                >
                  <SkipForward className="w-4 h-4" aria-hidden="true" />
                  <span>Skip</span>
                </Button>

                {activeTokenOnCounter?.status === "called" ? (
                  <Button
                    variant="secondary"
                    className="col-span-2"
                    disabled={Boolean(busyAction)}
                    onClick={() =>
                      handleTokenTransition(activeTokenOnCounter.id, "no_show")
                    }
                  >
                    <UserX className="w-4 h-4 text-error" aria-hidden="true" />
                    <span>Mark No-Show</span>
                  </Button>
                ) : null}
              </div>
            </Card>

            {/* Skipped Tokens Hold */}
            {data.skippedTokens.length > 0 ? (
              <Card className="flex flex-col gap-3">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Skipped Hold ({data.skippedTokens.length})
                </h2>
                <ul className="divide-y divide-outline-variant">
                  {data.skippedTokens.map((sk) => (
                    <li
                      key={sk.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono text-mono-md text-on-surface">
                          {sk.tokenNumber}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant ml-2">
                          {sk.visitorName || sk.serviceName}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={Boolean(busyAction)}
                        onClick={() => handleTokenTransition(sk.id, "requeue")}
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Requeue</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            {/* Recent Activity */}
            <Card className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Recent Activity
                </h2>
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  Session Log
                </span>
              </div>
              {data.recentEvents.length === 0 ? (
                <p className="font-body text-body-sm text-on-surface-variant">
                  No queue events recorded yet in this session.
                </p>
              ) : (
                <ul className="divide-y divide-outline-variant">
                  {data.recentEvents.map((evt) => (
                    <li
                      key={evt.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <span className="font-body text-body-sm text-on-surface">
                        <strong className="font-mono">{evt.tokenNumber}</strong>{" "}
                        {evt.eventType.replace("_", " ")}
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums shrink-0">
                        {new Date(evt.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Right: Unified Searchable Upcoming Queue (Desktop Table + Mobile Cards from single list) */}
          <section
            aria-label="Upcoming queue"
            className="xl:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden flex flex-col"
          >
            <div className="p-4 sm:p-5 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Upcoming Queue ({filteredQueue.length})
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Ordered live by FlowSense priority, streak caps, and aging
                  fairness
                </p>
              </div>

              <div className="relative flex items-center w-full sm:w-64">
                <Search
                  className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search token or visitor..."
                  aria-label="Search token or visitor"
                  className="w-full min-h-10 pl-9 pr-3 py-2 rounded border border-outline-variant bg-surface font-body text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            {filteredQueue.length === 0 ? (
              <div className="p-8 text-center">
                <p className="font-body text-body-md text-on-surface-variant">
                  {searchQuery
                    ? "No waiting tokens match your search."
                    : "The waiting queue is empty."}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-surface-container-low border-b border-outline-variant">
                      <tr>
                        <th className="px-4 py-3 font-label text-label-md text-on-surface-variant">
                          Token
                        </th>
                        <th className="px-4 py-3 font-label text-label-md text-on-surface-variant">
                          Visitor
                        </th>
                        <th className="px-4 py-3 font-label text-label-md text-on-surface-variant">
                          Service
                        </th>
                        <th className="px-4 py-3 font-label text-label-md text-on-surface-variant">
                          Est. Wait
                        </th>
                        <th className="px-4 py-3 font-label text-label-md text-on-surface-variant">
                          Priority
                        </th>
                        <th className="px-4 py-3 font-label text-label-md text-on-surface-variant text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {filteredQueue.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-surface transition-colors duration-state-change"
                        >
                          <td className="px-4 py-3.5 font-mono text-mono-md text-on-surface tabular-nums">
                            {item.tokenNumber}
                          </td>
                          <td className="px-4 py-3.5 font-body text-body-md text-on-surface">
                            {item.visitorName || "Visitor"}
                            {item.accessibilityNeeds ? (
                              <span className="block font-body text-body-sm text-on-surface-variant">
                                Mobility assistance
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 font-body text-body-md text-on-surface-variant">
                            {item.serviceName}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                            {item.estimatedWaitMinutes !== null
                              ? `~${item.estimatedWaitMinutes} min`
                              : "Paused"}
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge
                              variant={
                                item.priorityClass === "emergency"
                                  ? "error"
                                  : item.priorityClass === "priority"
                                    ? "warning"
                                    : "neutral"
                              }
                            >
                              <span className="capitalize">
                                {item.priorityClass}
                              </span>
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-3">
                            {item.priorityClass !== "emergency" ? (
                              <button
                                type="button"
                                disabled={Boolean(busyAction)}
                                onClick={() =>
                                  handleTokenTransition(
                                    item.id,
                                    "escalate_emergency",
                                    "Staff emergency escalation"
                                  )
                                }
                                className="font-label text-label-md text-warning hover:underline"
                              >
                                Emergency
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={Boolean(busyAction)}
                              onClick={() =>
                                handleTokenTransition(
                                  item.id,
                                  "cancel",
                                  "Cancelled by staff"
                                )
                              }
                              className="font-label text-label-md text-error hover:underline"
                            >
                              Cancel
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards (Rendered from exact same filteredQueue array) */}
                <div className="md:hidden divide-y divide-outline-variant">
                  {filteredQueue.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-mono-md text-on-surface tabular-nums">
                            {item.tokenNumber}
                          </span>
                          <Badge
                            variant={
                              item.priorityClass === "emergency"
                                ? "error"
                                : item.priorityClass === "priority"
                                  ? "warning"
                                  : "neutral"
                            }
                          >
                            <span className="capitalize">
                              {item.priorityClass}
                            </span>
                          </Badge>
                        </div>
                        <p className="font-body text-body-sm text-on-surface mt-1">
                          {item.visitorName || "Visitor"} · {item.serviceName} ·{" "}
                          {item.estimatedWaitMinutes !== null
                            ? `~${item.estimatedWaitMinutes}m`
                            : "Paused"}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          handleTokenTransition(
                            item.id,
                            "cancel",
                            "Cancelled by staff"
                          )
                        }
                      >
                        Cancel
                      </Button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {/* Walk-In / Emergency Token Modal */}
      {walkInModalOpen ? (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="walkin-modal-title"
        >
          <Card padding="lg" className="max-w-md w-full flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2
                id="walkin-modal-title"
                className="font-headline text-headline-sm text-on-surface"
              >
                {walkInPriority === "emergency"
                  ? "Issue Emergency Token"
                  : "Issue Walk-In Token"}
              </h2>
              <button
                type="button"
                onClick={() => setWalkInModalOpen(false)}
                className="p-1 rounded text-on-surface-variant hover:bg-surface-container-low"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateWalkIn} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Service
                </span>
                <select
                  value={walkInServiceId}
                  onChange={(e) => setWalkInServiceId(e.target.value)}
                  className="min-h-11 rounded border border-outline-variant bg-surface font-body text-body-md text-on-surface"
                >
                  {data.services.map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      {svc.name} ({svc.codePrefix})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Priority Tier
                </span>
                <select
                  value={walkInPriority}
                  onChange={(e) =>
                    setWalkInPriority(e.target.value as PriorityClass)
                  }
                  className="min-h-11 rounded border border-outline-variant bg-surface font-body text-body-md text-on-surface"
                >
                  <option value="standard">Standard</option>
                  <option value="priority">Priority (Senior / Appointment)</option>
                  <option value="emergency">Emergency (Immediate Override)</option>
                </select>
              </label>

              <InputField
                id="walkin-name"
                label="Visitor name (optional)"
                type="text"
                maxLength={60}
                placeholder="e.g., Ramesh Kulkarni"
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
              />

              <InputField
                id="walkin-phone"
                label="Mobile number (optional)"
                type="tel"
                inputMode="numeric"
                placeholder="Optional phone"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
              />

              {walkInPriority !== "standard" ? (
                <InputField
                  id="walkin-reason"
                  label={
                    walkInPriority === "emergency"
                      ? "Emergency reason (required)"
                      : "Priority reason (optional)"
                  }
                  type="text"
                  maxLength={120}
                  placeholder="e.g., Acute chest discomfort / Senior citizen"
                  value={walkInReason}
                  onChange={(e) => setWalkInReason(e.target.value)}
                  required={walkInPriority === "emergency"}
                />
              ) : null}

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={walkInAccessibility}
                  onChange={(e) => setWalkInAccessibility(e.target.checked)}
                  className="w-4 h-4 rounded border-outline-variant text-primary focus:ring-primary"
                />
                <span className="font-body text-body-sm text-on-surface">
                  Wheelchair or mobility assistance needed
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setWalkInModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={
                    walkInPriority === "emergency" ? "destructive" : "primary"
                  }
                  disabled={busyAction === "walk_in"}
                >
                  {busyAction === "walk_in" ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>Generate Token</span>
                </Button>
              </div>
            </form>
          </Card>
        </div>
      ) : null}
    </AppShell>
  );
}
