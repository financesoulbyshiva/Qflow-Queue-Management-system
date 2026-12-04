import type { NextRequest } from "next/server";
import { z } from "zod";
import { authorizeOrgStaff } from "@/lib/server/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { staffTransitionSchema } from "@/lib/validation/queue";
import { apiError, apiOk, mapRpcError } from "@/lib/server/http";
import { broadcastQueueUpdate } from "@/lib/server/realtime";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tokenId: string }> }
) {
  const { tokenId } = await context.params;
  if (!z.string().uuid().safeParse(tokenId).success) {
    return apiError(422, "VALIDATION_ERROR", "Invalid tokenId format.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "BAD_REQUEST", "Malformed JSON request body.");
  }

  const parsed = staffTransitionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      422,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid transition payload.",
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

  const { data: result, error } = await admin.rpc(
    "transition_queue_token_atomic",
    {
      p_org_id: auth.organizationId,
      p_token_id: tokenId,
      p_action: parsed.data.action,
      p_actor_user_id: auth.userId,
      p_counter_id: parsed.data.counterId ?? null,
      p_reason: parsed.data.reason ?? null,
    }
  );

  if (error || !result || result.length === 0) {
    return mapRpcError(error?.message ?? "Failed to update token status.");
  }

  const row = result[0];
  await broadcastQueueUpdate(auth.organizationId, tokenId, {
    eventType: `token_${parsed.data.action}`,
    serviceId: row.service_id,
    counterId: parsed.data.counterId ?? null,
    tokenNumber: row.token_number,
    status: row.new_status,
    updatedAt: new Date().toISOString(),
  });

  return apiOk({
    tokenId: row.token_id,
    tokenNumber: row.token_number,
    previousStatus: row.previous_status,
    status: row.new_status,
    priorityClass: row.priority_class,
    ewmaUpdated: row.ewma_updated,
    newEwmaMinutes:
      row.new_ewma_minutes !== null ? Number(row.new_ewma_minutes) : null,
  });
}
