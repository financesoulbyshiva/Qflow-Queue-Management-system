import "server-only";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  computeQueuePressure,
  computeSmartReturnWindow,
  estimateWaitTime,
  getEffectiveServiceMinutes,
  rankWaitingQueue,
} from "@/lib/flowsense/engine";
import type {
  FlowSenseServiceConfig,
  FlowSenseToken,
} from "@/lib/flowsense/types";
import type { PriorityClass, TokenStatus } from "@/types/database";

interface RawServiceRow {
  id: string;
  name: string;
  code_prefix: string;
  description: string | null;
  default_service_minutes: number;
  ewma_service_minutes: number | null;
  aging_threshold_minutes: number;
  consecutive_priority_cap: number;
  consecutive_priority_count: number;
  max_capacity: number | null;
  is_active: boolean;
}

interface RawCounterRow {
  id: string;
  name: string;
  code: string;
  supported_service_ids: string[];
  status: "open" | "paused" | "closed";
}

interface RawTokenRow {
  id: string;
  session_id: string;
  service_id: string;
  counter_id: string | null;
  token_number: string;
  sequence_number: number;
  visitor_name: string | null;
  priority_class: PriorityClass;
  priority_reason: string | null;
  accessibility_needs: boolean;
  status: TokenStatus;
  scheduling_score: number | null;
  scheduling_explanation: string | null;
  check_in_at: string;
  called_at: string | null;
  serving_started_at: string | null;
  completed_at: string | null;
}

function toServiceConfig(row: RawServiceRow): FlowSenseServiceConfig {
  return {
    id: row.id,
    name: row.name,
    codePrefix: row.code_prefix,
    defaultServiceMinutes: Number(row.default_service_minutes),
    ewmaServiceMinutes:
      row.ewma_service_minutes !== null
        ? Number(row.ewma_service_minutes)
        : null,
    agingThresholdMinutes: row.aging_threshold_minutes,
    consecutivePriorityCap: row.consecutive_priority_cap,
    consecutivePriorityCount: row.consecutive_priority_count,
  };
}

function toFlowSenseToken(row: RawTokenRow): FlowSenseToken {
  return {
    id: row.id,
    tokenNumber: row.token_number,
    sequenceNumber: row.sequence_number,
    serviceId: row.service_id,
    priorityClass: row.priority_class,
    status: row.status,
    checkInAt: new Date(row.check_in_at),
    servingStartedAt: row.serving_started_at
      ? new Date(row.serving_started_at)
      : null,
  };
}

function openCounterCountForService(
  counters: RawCounterRow[],
  serviceId: string
): number {
  return counters.filter(
    (c) =>
      c.status === "open" &&
      (c.supported_service_ids.length === 0 ||
        c.supported_service_ids.includes(serviceId))
  ).length;
}

function servingElapsedForService(
  activeTokens: RawTokenRow[],
  counters: RawCounterRow[],
  serviceId: string,
  now: Date
): number[] {
  const openCounterIds = new Set(
    counters
      .filter(
        (c) =>
          c.status === "open" &&
          (c.supported_service_ids.length === 0 ||
            c.supported_service_ids.includes(serviceId))
      )
      .map((c) => c.id)
  );

  return activeTokens
    .filter(
      (t) =>
        t.status === "serving" &&
        t.service_id === serviceId &&
        t.counter_id &&
        openCounterIds.has(t.counter_id)
    )
    .map((t) =>
      t.serving_started_at
        ? Math.max(
            0,
            (now.getTime() - new Date(t.serving_started_at).getTime()) / 60000
          )
        : 0
    );
}

export async function getPublicOrgOverview(orgSlug: string) {
  const admin = createAdminSupabaseClient();
  if (!admin) return { configured: false as const };

  const { data: org } = await admin
    .from("organizations")
    .select("id, name, slug, org_type, settings")
    .eq("slug", orgSlug)
    .eq("is_active", true)
    .maybeSingle();

  if (!org) return { configured: true as const, found: false as const };

  const [{ data: session }, { data: svcRows }, { data: counterRows }] =
    await Promise.all([
      admin
        .from("queue_sessions")
        .select("id, status, session_date")
        .eq("organization_id", org.id)
        .in("status", ["active", "paused"])
        .maybeSingle(),
      admin
        .from("services")
        .select(
          "id, name, code_prefix, description, default_service_minutes, ewma_service_minutes, aging_threshold_minutes, consecutive_priority_cap, consecutive_priority_count, max_capacity, is_active"
        )
        .eq("organization_id", org.id)
        .eq("is_active", true)
        .order("code_prefix", { ascending: true }),
      admin
        .from("counters")
        .select("id, name, code, supported_service_ids, status")
        .eq("organization_id", org.id),
    ]);

  const services = (svcRows ?? []) as RawServiceRow[];
  const counters = (counterRows ?? []) as RawCounterRow[];
  let activeTokens: RawTokenRow[] = [];

  if (session) {
    const { data: tokRows } = await admin
      .from("queue_tokens")
      .select(
        "id, session_id, service_id, counter_id, token_number, sequence_number, visitor_name, priority_class, priority_reason, accessibility_needs, status, scheduling_score, scheduling_explanation, check_in_at, called_at, serving_started_at, completed_at"
      )
      .eq("session_id", session.id)
      .in("status", ["waiting", "called", "serving"]);
    activeTokens = (tokRows ?? []) as RawTokenRow[];
  }

  const now = new Date();
  const settingsObj = (org.settings ?? {}) as Record<string, unknown>;
  const allowPublicPrioritySelect =
    settingsObj.allow_public_priority_select !== false;

  const enrichedServices = services.map((svc) => {
    const cfg = toServiceConfig(svc);
    const effMinutes = getEffectiveServiceMinutes(cfg);
    const waitingCount = activeTokens.filter(
      (t) => t.service_id === svc.id && t.status === "waiting"
    ).length;
    const activeCount = activeTokens.filter(
      (t) => t.service_id === svc.id
    ).length;
    const openCounters = openCounterCountForService(counters, svc.id);
    const servingElapsed = servingElapsedForService(
      activeTokens,
      counters,
      svc.id,
      now
    );
    const { estimatedWaitSeconds, isPaused } = estimateWaitTime(
      waitingCount,
      effMinutes,
      servingElapsed,
      openCounters
    );
    const pressure = computeQueuePressure(waitingCount, effMinutes, openCounters);
    const capacityReached =
      svc.max_capacity !== null && activeCount >= svc.max_capacity;

    return {
      id: svc.id,
      name: svc.name,
      codePrefix: svc.code_prefix,
      description: svc.description,
      waitingCount,
      estimatedWaitMinutes:
        estimatedWaitSeconds !== null
          ? Math.round(estimatedWaitSeconds / 60)
          : null,
      isPaused,
      queuePressure: pressure.level,
      pressureLabel: pressure.label,
      isAvailable:
        Boolean(session && session.status === "active") && !capacityReached,
      capacityReached,
    };
  });

  return {
    configured: true as const,
    found: true as const,
    organization: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      orgType: org.org_type,
      allowPublicPrioritySelect,
    },
    activeSession: session
      ? {
          id: session.id,
          status: session.status,
          sessionDate: session.session_date,
        }
      : null,
    services: enrichedServices,
  };
}

export async function getPublicTokenStatus(tokenId: string) {
  const admin = createAdminSupabaseClient();
  if (!admin) return { configured: false as const };

  const { data: tok } = await admin
    .from("queue_tokens")
    .select(
      "id, organization_id, session_id, service_id, counter_id, token_number, sequence_number, priority_class, accessibility_needs, status, check_in_at, called_at, serving_started_at, completed_at"
    )
    .eq("id", tokenId)
    .maybeSingle();

  if (!tok) return { configured: true as const, found: false as const };

  const [
    { data: org },
    { data: svc },
    { data: counters },
    { data: sessionTokens },
  ] = await Promise.all([
    admin
      .from("organizations")
      .select("id, name, slug")
      .eq("id", tok.organization_id)
      .single(),
    admin
      .from("services")
      .select(
        "id, name, code_prefix, description, default_service_minutes, ewma_service_minutes, aging_threshold_minutes, consecutive_priority_cap, consecutive_priority_count, max_capacity, is_active"
      )
      .eq("id", tok.service_id)
      .single(),
    admin
      .from("counters")
      .select("id, name, code, supported_service_ids, status")
      .eq("organization_id", tok.organization_id),
    admin
      .from("queue_tokens")
      .select(
        "id, session_id, service_id, counter_id, token_number, sequence_number, priority_class, accessibility_needs, status, check_in_at, called_at, serving_started_at, completed_at"
      )
      .eq("session_id", tok.session_id)
      .in("status", ["waiting", "called", "serving"]),
  ]);

  const counterList = (counters ?? []) as RawCounterRow[];
  const activeTokens = (sessionTokens ?? []) as RawTokenRow[];
  const assignedCounter = tok.counter_id
    ? counterList.find((c) => c.id === tok.counter_id) ?? null
    : null;

  const currentlyServing = activeTokens
    .filter((t) => t.status === "serving" || t.status === "called")
    .map((t) => ({
      tokenNumber: t.token_number,
      status: t.status,
      counterName:
        counterList.find((c) => c.id === t.counter_id)?.name ?? "Counter",
    }));

  const now = new Date();
  let positionAhead = 0;
  let estimatedWaitSeconds: number | null = 0;
  let isPaused = false;
  let pressureLevel: "low" | "moderate" | "high" = "low";

  if (svc && tok.status === "waiting") {
    const svcCfg = toServiceConfig(svc as RawServiceRow);
    const serviceWaiting = activeTokens
      .filter((t) => t.service_id === tok.service_id && t.status === "waiting")
      .map(toFlowSenseToken);

    const ranked = rankWaitingQueue(
      serviceWaiting,
      { [svcCfg.id]: svcCfg },
      now
    );
    const idx = ranked.findIndex((r) => r.token.id === tok.id);
    positionAhead = idx >= 0 ? idx : serviceWaiting.length;

    const effMinutes = getEffectiveServiceMinutes(svcCfg);
    const openCounters = openCounterCountForService(counterList, svcCfg.id);
    const servingElapsed = servingElapsedForService(
      activeTokens,
      counterList,
      svcCfg.id,
      now
    );
    const est = estimateWaitTime(
      positionAhead,
      effMinutes,
      servingElapsed,
      openCounters
    );
    estimatedWaitSeconds = est.estimatedWaitSeconds;
    isPaused = est.isPaused;
    pressureLevel = computeQueuePressure(
      serviceWaiting.length,
      effMinutes,
      openCounters
    ).level;
  }

  return {
    configured: true as const,
    found: true as const,
    token: {
      tokenId: tok.id,
      organization: org
        ? { id: org.id, name: org.name, slug: org.slug }
        : { id: tok.organization_id, name: "Organization", slug: "" },
      serviceName: svc?.name ?? "Service",
      tokenNumber: tok.token_number,
      status: tok.status as TokenStatus,
      priorityClass: tok.priority_class as PriorityClass,
      accessibilityNeeds: Boolean(tok.accessibility_needs),
      counterName: assignedCounter?.name ?? null,
      positionAhead,
      estimatedWaitSeconds,
      isPaused,
      smartReturnWindow:
        tok.status === "waiting"
          ? computeSmartReturnWindow(estimatedWaitSeconds, now)
          : null,
      queuePressure: pressureLevel,
      currentlyServing: currentlyServing.slice(0, 3),
      checkInAt: tok.check_in_at,
      calledAt: tok.called_at,
      servingStartedAt: tok.serving_started_at,
      completedAt: tok.completed_at,
    },
  };
}

export async function getPublicDisplayBoard(orgSlug: string) {
  const admin = createAdminSupabaseClient();
  if (!admin) return { configured: false as const };

  const { data: org } = await admin
    .from("organizations")
    .select("id, name, slug")
    .eq("slug", orgSlug)
    .eq("is_active", true)
    .maybeSingle();

  if (!org) return { configured: true as const, found: false as const };

  const [{ data: session }, { data: counterRows }, { data: svcRows }] =
    await Promise.all([
      admin
        .from("queue_sessions")
        .select("id, status, session_date")
        .eq("organization_id", org.id)
        .in("status", ["active", "paused"])
        .maybeSingle(),
      admin
        .from("counters")
        .select("id, name, code, supported_service_ids, status")
        .eq("organization_id", org.id)
        .order("code", { ascending: true }),
      admin
        .from("services")
        .select(
          "id, name, code_prefix, description, default_service_minutes, ewma_service_minutes, aging_threshold_minutes, consecutive_priority_cap, consecutive_priority_count, max_capacity, is_active"
        )
        .eq("organization_id", org.id)
        .eq("is_active", true),
    ]);

  const counters = (counterRows ?? []) as RawCounterRow[];
  const services = (svcRows ?? []) as RawServiceRow[];
  const svcMap = Object.fromEntries(services.map((s) => [s.id, toServiceConfig(s)]));

  if (!session) {
    return {
      configured: true as const,
      found: true as const,
      organization: org,
      sessionStatus: "closed",
      currentlyServing: [],
      upNext: [],
      recentlyCompleted: [],
    };
  }

  const [{ data: activeRows }, { data: completedRows }] = await Promise.all([
    admin
      .from("queue_tokens")
      .select(
        "id, session_id, service_id, counter_id, token_number, sequence_number, priority_class, accessibility_needs, status, check_in_at, called_at, serving_started_at, completed_at"
      )
      .eq("session_id", session.id)
      .in("status", ["waiting", "called", "serving"]),
    admin
      .from("queue_tokens")
      .select("token_number, counter_id, completed_at")
      .eq("session_id", session.id)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(5),
  ]);

  const activeTokens = (activeRows ?? []) as RawTokenRow[];
  const now = new Date();

  const currentlyServing = activeTokens
    .filter((t) => t.status === "serving" || t.status === "called")
    .map((t) => {
      const counter = counters.find((c) => c.id === t.counter_id);
      const svc = svcMap[t.service_id];
      return {
        counterId: t.counter_id ?? "",
        counterName: counter?.name ?? "Counter",
        counterCode: counter?.code ?? "",
        tokenNumber: t.token_number,
        status: t.status,
        priorityClass: t.priority_class,
        serviceName: svc?.name ?? "Service",
      };
    });

  const waitingFlowTokens = activeTokens
    .filter((t) => t.status === "waiting")
    .map(toFlowSenseToken);
  const ranked = rankWaitingQueue(waitingFlowTokens, svcMap, now);

  const upNext = ranked.slice(0, 6).map((item, idx) => {
    const svc = svcMap[item.token.serviceId];
    const effMin = svc ? getEffectiveServiceMinutes(svc) : 8;
    const openCounters = openCounterCountForService(
      counters,
      item.token.serviceId
    );
    const est = estimateWaitTime(idx, effMin, [], openCounters);
    return {
      tokenNumber: item.token.tokenNumber,
      serviceName: svc?.name ?? "Service",
      priorityClass: item.token.priorityClass,
      estimatedWaitMinutes:
        est.estimatedWaitSeconds !== null
          ? Math.round(est.estimatedWaitSeconds / 60)
          : null,
    };
  });

  const recentlyCompleted = (completedRows ?? []).map((row) => ({
    tokenNumber: row.token_number,
    counterCode:
      counters.find((c) => c.id === row.counter_id)?.code ?? "—",
  }));

  return {
    configured: true as const,
    found: true as const,
    organization: org,
    sessionStatus: session.status,
    currentlyServing,
    upNext,
    recentlyCompleted,
  };
}

export async function getStaffDashboardSnapshot(orgId: string) {
  const admin = createAdminSupabaseClient();
  if (!admin) return null;

  const [{ data: org }, { data: svcRows }, { data: counterRows }, { data: session }] =
    await Promise.all([
      admin
        .from("organizations")
        .select("id, name, slug, org_type")
        .eq("id", orgId)
        .single(),
      admin
        .from("services")
        .select(
          "id, name, code_prefix, description, default_service_minutes, ewma_service_minutes, aging_threshold_minutes, consecutive_priority_cap, consecutive_priority_count, max_capacity, is_active"
        )
        .eq("organization_id", orgId)
        .eq("is_active", true)
        .order("code_prefix", { ascending: true }),
      admin
        .from("counters")
        .select("id, name, code, supported_service_ids, status")
        .eq("organization_id", orgId)
        .order("code", { ascending: true }),
      admin
        .from("queue_sessions")
        .select("id, session_date, status, current_sequence, opened_at")
        .eq("organization_id", orgId)
        .in("status", ["active", "paused"])
        .maybeSingle(),
    ]);

  if (!org) return null;

  const services = (svcRows ?? []) as RawServiceRow[];
  const counters = (counterRows ?? []) as RawCounterRow[];
  const svcMap = Object.fromEntries(
    services.map((s) => [s.id, toServiceConfig(s)])
  );

  let sessionTokens: RawTokenRow[] = [];
  let recentEvents: Array<{
    id: string;
    event_type: string;
    reason: string | null;
    created_at: string;
    token_id: string;
  }> = [];

  if (session) {
    const [{ data: tokRows }, { data: evtRows }] = await Promise.all([
      admin
        .from("queue_tokens")
        .select(
          "id, session_id, service_id, counter_id, token_number, sequence_number, visitor_name, priority_class, priority_reason, accessibility_needs, status, scheduling_score, scheduling_explanation, check_in_at, called_at, serving_started_at, completed_at"
        )
        .eq("session_id", session.id)
        .order("sequence_number", { ascending: true }),
      admin
        .from("service_events")
        .select("id, event_type, reason, created_at, token_id")
        .eq("session_id", session.id)
        .order("created_at", { ascending: false })
        .limit(8),
    ]);
    sessionTokens = (tokRows ?? []) as RawTokenRow[];
    recentEvents = evtRows ?? [];
  }

  const now = new Date();
  const waitingRows = sessionTokens.filter((t) => t.status === "waiting");
  const skippedRows = sessionTokens.filter((t) => t.status === "skipped");
  const activeCounterTokens = sessionTokens.filter(
    (t) => t.status === "called" || t.status === "serving"
  );
  const completedCount = sessionTokens.filter(
    (t) => t.status === "completed"
  ).length;

  const rankedWaiting = rankWaitingQueue(
    waitingRows.map(toFlowSenseToken),
    svcMap,
    now
  );

  const waitingQueue = rankedWaiting.map((res, idx) => {
    const raw = waitingRows.find((r) => r.id === res.token.id)!;
    const svc = svcMap[raw.service_id];
    const effMin = svc ? getEffectiveServiceMinutes(svc) : 8;
    const openCounters = openCounterCountForService(counters, raw.service_id);
    const est = estimateWaitTime(idx, effMin, [], openCounters);

    return {
      id: raw.id,
      tokenNumber: raw.token_number,
      visitorName: raw.visitor_name,
      serviceId: raw.service_id,
      serviceName: svc?.name ?? "Service",
      priorityClass: raw.priority_class,
      priorityReason: raw.priority_reason,
      accessibilityNeeds: raw.accessibility_needs,
      status: raw.status,
      checkInAt: raw.check_in_at,
      estimatedWaitMinutes:
        est.estimatedWaitSeconds !== null
          ? Math.round(est.estimatedWaitSeconds / 60)
          : null,
      predictedRule: res.ruleApplied,
      predictedReason: res.explanation,
    };
  });

  const openCounterCount = counters.filter((c) => c.status === "open").length;
  const avgServiceMinutes =
    services.length > 0
      ? services.reduce(
          (sum, s) => sum + getEffectiveServiceMinutes(toServiceConfig(s)),
          0
        ) / services.length
      : 8;

  const crowdSense = computeQueuePressure(
    waitingRows.length,
    avgServiceMinutes,
    openCounterCount
  );

  const avgEstWaitMinutes =
    waitingQueue.length > 0
      ? Math.round(
          waitingQueue.reduce(
            (sum, w) => sum + (w.estimatedWaitMinutes ?? 0),
            0
          ) / waitingQueue.length
        )
      : 0;

  const tokenNumberById = Object.fromEntries(
    sessionTokens.map((t) => [t.id, t.token_number])
  );

  return {
    organization: org,
    session,
    services: services.map((s) => ({
      id: s.id,
      name: s.name,
      codePrefix: s.code_prefix,
      effectiveMinutes: getEffectiveServiceMinutes(toServiceConfig(s)),
    })),
    counters,
    activeCounterTokens: activeCounterTokens.map((t) => ({
      id: t.id,
      counterId: t.counter_id,
      tokenNumber: t.token_number,
      visitorName: t.visitor_name,
      serviceId: t.service_id,
      serviceName: svcMap[t.service_id]?.name ?? "Service",
      priorityClass: t.priority_class,
      priorityReason: t.priority_reason,
      accessibilityNeeds: t.accessibility_needs,
      status: t.status,
      schedulingExplanation: t.scheduling_explanation,
      checkInAt: t.check_in_at,
      calledAt: t.called_at,
      servingStartedAt: t.serving_started_at,
    })),
    waitingQueue,
    skippedTokens: skippedRows.map((t) => ({
      id: t.id,
      tokenNumber: t.token_number,
      visitorName: t.visitor_name,
      serviceName: svcMap[t.service_id]?.name ?? "Service",
      priorityClass: t.priority_class,
    })),
    stats: {
      totalWaiting: waitingRows.length,
      priorityWaiting: waitingRows.filter(
        (t) => t.priority_class === "priority" || t.priority_class === "emergency"
      ).length,
      completedToday: completedCount,
      avgEstWaitMinutes,
      avgServiceMinutes: Number(avgServiceMinutes.toFixed(1)),
    },
    crowdSense,
    recentEvents: recentEvents.map((e) => ({
      id: e.id,
      tokenNumber: tokenNumberById[e.token_id] ?? "—",
      eventType: e.event_type,
      reason: e.reason,
      createdAt: e.created_at,
    })),
  };
}
