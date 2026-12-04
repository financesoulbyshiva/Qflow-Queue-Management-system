import type { NextRequest } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { publicCreateTokenSchema } from "@/lib/validation/queue";
import { apiError, apiOk, mapRpcError } from "@/lib/server/http";
import { checkSlidingRateLimit, getClientIp } from "@/lib/server/rate-limit";
import { broadcastQueueUpdate } from "@/lib/server/realtime";
import { getPublicOrgOverview, getPublicTokenStatus } from "@/lib/server/queue-queries";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "BAD_REQUEST", "Malformed JSON request body.");
  }

  // Reject explicit attempts to spoof emergency priority on public endpoints
  if (
    body &&
    typeof body === "object" &&
    "priorityRequested" in body &&
    (body as Record<string, unknown>).priorityRequested === "emergency"
  ) {
    return apiError(403, "FORBIDDEN", "Emergency tokens can only be issued by staff.");
  }

  const parsed = publicCreateTokenSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      422,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid check-in payload.",
      parsed.error.issues.map((i) => ({
        field: i.path.join(".") || "body",
        issue: i.message,
      }))
    );
  }

  const ip = getClientIp(request);
  const rate = checkSlidingRateLimit(
    `pub_token:${ip}:${parsed.data.orgSlug}`,
    8,
    5 * 60 * 1000
  );
  if (!rate.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      `Too many check-in requests. Try again in ${rate.retryAfterSeconds}s.`
    );
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return apiError(503, "SUPABASE_NOT_CONFIGURED", "Database service is not configured.");
  }

  const overview = await getPublicOrgOverview(parsed.data.orgSlug);
  if (!overview.configured) {
    return apiError(503, "SUPABASE_NOT_CONFIGURED", "Database service is not configured.");
  }
  if (!overview.found) {
    return apiError(404, "ORG_NOT_FOUND", "Organization not found.");
  }

  const targetService = overview.services.find(
    (s) => s.id === parsed.data.serviceId
  );
  if (!targetService) {
    return apiError(404, "SERVICE_NOT_FOUND", "Selected service not found.");
  }

  const priorityClass =
    overview.organization.allowPublicPrioritySelect &&
    parsed.data.priorityRequested === "priority"
      ? "priority"
      : "standard";

  const estimatedWaitSeconds =
    targetService.estimatedWaitMinutes !== null
      ? targetService.estimatedWaitMinutes * 60
      : null;

  const { data: issued, error } = await admin.rpc("issue_queue_token", {
    p_org_id: overview.organization.id,
    p_service_id: targetService.id,
    p_entry_channel: "qr",
    p_priority_class: priorityClass,
    p_visitor_name: parsed.data.visitorName ?? null,
    p_visitor_phone: parsed.data.visitorPhone || null,
    p_priority_reason: parsed.data.priorityReason ?? null,
    p_accessibility_needs: parsed.data.accessibilityNeeds,
    p_estimated_wait_seconds: estimatedWaitSeconds,
    p_created_by_staff_id: null,
    p_client_offline_id: null,
  });

  if (error || !issued || issued.length === 0) {
    return mapRpcError(error?.message ?? "Failed to create queue token.");
  }

  const row = issued[0];
  await broadcastQueueUpdate(overview.organization.id, row.token_id, {
    eventType: "token_created",
    serviceId: targetService.id,
    tokenNumber: row.token_number,
    status: row.status,
    updatedAt: new Date().toISOString(),
  });

  const liveStatus = await getPublicTokenStatus(row.token_id);
  const positionAhead =
    liveStatus.configured && liveStatus.found
      ? liveStatus.token.positionAhead
      : targetService.waitingCount;

  return apiOk(
    {
      tokenId: row.token_id,
      tokenNumber: row.token_number,
      status: row.status,
      priorityClass: row.priority_class,
      positionAhead,
      estimatedWaitSeconds:
        liveStatus.configured && liveStatus.found
          ? liveStatus.token.estimatedWaitSeconds
          : estimatedWaitSeconds,
      trackingUrl: `/track/${row.token_id}`,
    },
    201
  );
}
