import type { NextRequest } from "next/server";
import { z } from "zod";
import { authorizeOrgStaff } from "@/lib/server/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { callNextSchema } from "@/lib/validation/queue";
import { apiError, apiOk, mapRpcError } from "@/lib/server/http";
import { broadcastQueueUpdate } from "@/lib/server/realtime";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ counterId: string }> }
) {
  const { counterId } = await context.params;
  if (!z.string().uuid().safeParse(counterId).success) {
    return apiError(422, "VALIDATION_ERROR", "Invalid counterId format.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "BAD_REQUEST", "Malformed JSON request body.");
  }

  const parsed = callNextSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      422,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid call-next payload."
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

  const { data: result, error } = await admin.rpc("call_next_token_atomic", {
    p_org_id: auth.organizationId,
    p_counter_id: counterId,
    p_actor_user_id: auth.userId,
    p_service_id: parsed.data.serviceId ?? null,
  });

  if (error) {
    return mapRpcError(error.message);
  }

  if (!result || result.length === 0) {
    return apiOk({
      token: null,
      decision: null,
      message: "Waiting queue is empty for this counter.",
    });
  }

  const called = result[0];
  await broadcastQueueUpdate(auth.organizationId, called.token_id, {
    eventType: "token_called",
    serviceId: called.service_id,
    counterId,
    tokenNumber: called.token_number,
    status: called.status,
    updatedAt: new Date().toISOString(),
  });

  return apiOk({
    token: {
      id: called.token_id,
      tokenNumber: called.token_number,
      status: called.status,
      priorityClass: called.priority_class,
      serviceId: called.service_id,
      calledAt: called.called_at,
    },
    decision: {
      ruleApplied: called.rule_applied,
      score: Number(called.score),
      explanation: called.explanation,
    },
  });
}
