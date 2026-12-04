import type { NextRequest } from "next/server";
import { authorizeOrgStaff } from "@/lib/server/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { staffCreateTokenSchema } from "@/lib/validation/queue";
import { apiError, apiOk, mapRpcError } from "@/lib/server/http";
import { broadcastQueueUpdate } from "@/lib/server/realtime";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "BAD_REQUEST", "Malformed JSON request body.");
  }

  const parsed = staffCreateTokenSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      422,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid walk-in token payload.",
      parsed.error.issues.map((i) => ({
        field: i.path.join(".") || "body",
        issue: i.message,
      }))
    );
  }

  const auth = await authorizeOrgStaff(parsed.data.organizationId, [
    "owner",
    "admin",
    "staff",
  ]);
  if (!auth.ok) {
    return apiError(auth.status, auth.code, auth.message);
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return apiError(503, "SUPABASE_NOT_CONFIGURED", "Database service is not configured.");
  }

  const { data: issued, error } = await admin.rpc("issue_queue_token", {
    p_org_id: auth.organizationId,
    p_service_id: parsed.data.serviceId,
    p_entry_channel: "walk_in_staff",
    p_priority_class: parsed.data.priorityClass,
    p_visitor_name: parsed.data.visitorName ?? null,
    p_visitor_phone: parsed.data.visitorPhone || null,
    p_priority_reason: parsed.data.priorityReason ?? null,
    p_accessibility_needs: parsed.data.accessibilityNeeds,
    p_estimated_wait_seconds: null,
    p_created_by_staff_id: auth.userId,
    p_client_offline_id: null,
  });

  if (error || !issued || issued.length === 0) {
    return mapRpcError(error?.message ?? "Failed to generate token.");
  }

  const row = issued[0];
  await broadcastQueueUpdate(auth.organizationId, row.token_id, {
    eventType: "token_created",
    serviceId: parsed.data.serviceId,
    tokenNumber: row.token_number,
    status: row.status,
    updatedAt: new Date().toISOString(),
  });

  return apiOk(
    {
      tokenId: row.token_id,
      tokenNumber: row.token_number,
      sequenceNumber: row.sequence_number,
      status: row.status,
      priorityClass: row.priority_class,
    },
    201
  );
}
