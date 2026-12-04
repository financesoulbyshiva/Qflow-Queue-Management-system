"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Clock,
  Layers,
  Monitor,
  Smartphone,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

type PreviewTabId = "staff" | "tracking" | "display" | "details";

interface PreviewTab {
  id: PreviewTabId;
  label: string;
  routeLabel: string;
  statusLabel: string;
  statusVariant: "success" | "warning";
  summary: string;
  ctaHref: string;
  ctaLabel: string;
}

const PREVIEW_TABS: PreviewTab[] = [
  {
    id: "staff",
    label: "Staff Dashboard",
    routeLabel: "/staff",
    statusLabel: "Live in QFLOW",
    statusVariant: "success",
    summary:
      "Counter staff manage walk-in registrations, call the next token with FlowSense deterministic routing, recall or skip visitors, and monitor active counters from one workspace.",
    ctaHref: "/login",
    ctaLabel: "Sign In to Staff Workspace",
  },
  {
    id: "tracking",
    label: "Visitor Token Tracking",
    routeLabel: "/track/[tokenId]",
    statusLabel: "Live in QFLOW",
    statusVariant: "success",
    summary:
      "Visitors track their live token number, people ahead, EWMA-estimated waiting time, and Smart Return Window directly in a mobile browser without installing an app.",
    ctaHref: "/q/city-care-clinic",
    ctaLabel: "Try Visitor Join & Token Flow",
  },
  {
    id: "display",
    label: "Public Queue Display",
    routeLabel: "/display/[orgSlug]",
    statusLabel: "Live in QFLOW",
    statusVariant: "success",
    summary:
      "A high-contrast lobby and corridor display view showing Now Serving counter assignments, Up Next tokens, and live CrowdSense status for waiting areas.",
    ctaHref: "/display/city-care-clinic",
    ctaLabel: "Open Demo Public Display",
  },
  {
    id: "details",
    label: "Queue Details",
    routeLabel: "/staff/queues/[id]",
    statusLabel: "Planned (Phase 2)",
    statusVariant: "warning",
    summary:
      "Dedicated deep-dive view for counter-level service configuration, token transfers across counters, and supervisor overrides—scheduled for Phase 2 expansion.",
    ctaHref: "/login",
    ctaLabel: "Explore Current Staff Controls",
  },
];

export function ProductPreviewTabs() {
  const [activeId, setActiveId] = useState<PreviewTabId>("staff");
  const activeTab =
    PREVIEW_TABS.find((tab) => tab.id === activeId) ?? PREVIEW_TABS[0];

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="QFLOW product interface previews"
        className="flex flex-wrap gap-2"
      >
        {PREVIEW_TABS.map((tab) => {
          const isSelected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`preview-panel-${tab.id}`}
              id={`preview-tab-${tab.id}`}
              onClick={() => setActiveId(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isSelected
                  ? "border-primary bg-primary text-on-primary shadow-sm"
                  : "border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
              }`}
            >
              <span>{tab.label}</span>
              {tab.statusVariant === "warning" ? (
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    isSelected
                      ? "bg-on-primary/15 text-on-primary"
                      : "bg-warning-container text-on-surface"
                  }`}
                >
                  Phase 2
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <Card
        tone="lowest"
        padding="lg"
        className="overflow-hidden border border-outline-variant/80 shadow-ambient"
      >
        <div
          role="tabpanel"
          id={`preview-panel-${activeTab.id}`}
          aria-labelledby={`preview-tab-${activeTab.id}`}
          className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center"
        >
          {/* Left summary column */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={activeTab.statusVariant}>
                {activeTab.statusLabel}
              </Badge>
              <span className="rounded-md bg-surface-container-low px-2.5 py-1 font-mono text-xs text-on-surface-variant">
                {activeTab.routeLabel}
              </span>
            </div>

            <h3 className="font-display text-2xl font-bold tracking-tight text-on-surface">
              {activeTab.label}
            </h3>

            <p className="text-sm leading-relaxed text-on-surface-variant">
              {activeTab.summary}
            </p>

            <p className="text-xs text-on-surface-variant">
              Illustrative interface preview based on QFLOW&apos;s workspace
              layout. Live workflows operate on verified organisation data.
            </p>

            <div className="pt-2">
              <Link
                href={activeTab.ctaHref}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {activeTab.ctaLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right structured interface preview */}
          <div className="rounded-xl border border-outline-variant/70 bg-surface-container-low p-4 sm:p-5">
            {activeId === "staff" && <StaffDashboardMock />}
            {activeId === "tracking" && <VisitorTrackingMock />}
            {activeId === "display" && <PublicDisplayMock />}
            {activeId === "details" && <QueueDetailsPlannedMock />}
          </div>
        </div>
      </Card>
    </div>
  );
}

function StaffDashboardMock() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 pb-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
            Staff Operations
          </p>
          <p className="font-display text-base font-bold text-on-surface">
            Counter 1 · General Consultation
          </p>
        </div>
        <Badge variant="success" dotColor="success">
          CrowdSense · Normal Load
        </Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-surface-container-lowest p-3.5">
          <p className="text-xs text-on-surface-variant">Now Serving</p>
          <p className="mt-1 font-mono text-2xl font-bold text-primary">
            OPD-018
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">
            In Service · 03m 40s elapsed
          </p>
        </div>
        <div className="rounded-lg bg-surface-container-lowest p-3.5">
          <p className="text-xs text-on-surface-variant">FlowSense Next</p>
          <p className="mt-1 font-mono text-2xl font-bold text-on-surface">
            OPD-019
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">
            Priority cap respected · Fair FIFO turn
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="inline-flex items-center rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-on-primary">
          Call Next Token
        </span>
        <span className="inline-flex items-center rounded-lg bg-surface-container-lowest px-3 py-1.5 text-xs font-medium text-on-surface">
          Start Service
        </span>
        <span className="inline-flex items-center rounded-lg bg-surface-container-lowest px-3 py-1.5 text-xs font-medium text-on-surface">
          Recall / Skip
        </span>
        <span className="inline-flex items-center rounded-lg bg-surface-container-lowest px-3 py-1.5 text-xs font-medium text-on-surface">
          + Walk-In
        </span>
      </div>
    </div>
  );
}

function VisitorTrackingMock() {
  return (
    <div className="mx-auto max-w-sm rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
      <div className="flex items-center justify-between border-b border-outline-variant/60 pb-3">
        <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant">
          <Smartphone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Mobile Token Pass</span>
        </div>
        <Badge variant="info" dotColor="primary">
          Waiting
        </Badge>
      </div>

      <div className="py-4 text-center">
        <p className="text-xs uppercase tracking-wider text-on-surface-variant">
          Your Token Number
        </p>
        <p className="mt-1 font-mono text-4xl font-bold tracking-tight text-primary">
          OPD-021
        </p>
        <p className="mt-1 text-xs text-on-surface-variant">
          General Consultation · Regular Queue
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-surface-container-low p-3 text-center">
        <div>
          <p className="text-[11px] text-on-surface-variant">Ahead of You</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-on-surface">
            3
          </p>
        </div>
        <div>
          <p className="text-[11px] text-on-surface-variant">Estimated Wait</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-on-surface">
            ~12 min
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between rounded-lg bg-primary-container/60 px-3 py-2 text-xs text-on-primary-container">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          Smart Return Window
        </span>
        <span className="font-mono font-semibold">Return in ~7 min</span>
      </div>
    </div>
  );
}

function PublicDisplayMock() {
  return (
    <div className="rounded-xl bg-primary p-4 text-on-primary">
      <div className="flex items-center justify-between border-b border-on-primary/15 pb-3">
        <div className="flex items-center gap-2">
          <Monitor className="h-4 w-4 text-primary-container" aria-hidden="true" />
          <span className="font-display text-sm font-semibold">
            Waiting Area Display
          </span>
        </div>
        <span className="rounded-full bg-on-primary/15 px-2.5 py-0.5 text-[11px] font-medium text-primary-container">
          Live Sync
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-on-primary/10 p-3">
          <p className="text-[11px] uppercase tracking-wider text-primary-container/80">
            Now Serving
          </p>
          <div className="mt-2 space-y-2">
            <div className="flex items-center justify-between rounded bg-on-primary/10 px-2.5 py-1.5">
              <span className="text-xs text-primary-container">Counter 1</span>
              <span className="font-mono text-base font-bold">OPD-018</span>
            </div>
            <div className="flex items-center justify-between rounded bg-on-primary/10 px-2.5 py-1.5">
              <span className="text-xs text-primary-container">Counter 2</span>
              <span className="font-mono text-base font-bold">OPD-017</span>
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-on-primary/10 p-3">
          <p className="text-[11px] uppercase tracking-wider text-primary-container/80">
            Up Next
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {["OPD-019", "OPD-020", "OPD-021", "OPD-022"].map((token) => (
              <span
                key={token}
                className="rounded bg-on-primary/15 px-2.5 py-1 font-mono text-xs font-semibold"
              >
                {token}
              </span>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-primary-container/85">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            Please keep your mobile token pass ready.
          </p>
        </div>
      </div>
    </div>
  );
}

function QueueDetailsPlannedMock() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 pb-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
          <p className="font-display text-base font-bold text-on-surface">
            Queue Details &amp; Rule Tuning
          </p>
        </div>
        <Badge variant="warning">Planned · Phase 2</Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-surface-container-lowest p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-on-surface">
            <Activity className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Counter Reassignment</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-on-surface-variant">
            Transfer held or waiting tokens between service counters with full
            audit history.
          </p>
        </div>
        <div className="rounded-lg bg-surface-container-lowest p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-on-surface">
            <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Per-Queue Thresholds</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-on-surface-variant">
            Configure priority streak limits, aging intervals, and supervisor
            override controls per service desk.
          </p>
        </div>
      </div>
    </div>
  );
}
