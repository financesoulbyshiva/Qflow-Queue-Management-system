import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { apiError, apiOk, mapRpcError } from "@/lib/server/http";
import { broadcastQueueUpdate } from "@/lib/server/realtime";

export async function POST(
  _request: Request,
  context: { params: Promise<{ tokenId: string }> }
) {
  const { tokenId } = await context.params;
  if (!z.string().uuid().safeParse(tokenId).success) {
    return apiError(422, "VALIDATION_ERROR", "Invalid token ID format.");
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return apiError(503, "SUPABASE_NOT_CONFIGURED", "Database service is not configured.");
  }

  const { data: tok } = await admin
    .from("queue_tokens")
    .select("id, organization_id, status")
    .eq("id", tokenId)
    .maybeSingle();

  if (!tok) {
    return apiError(404, "NOT_FOUND", "Queue token not found.");
  }

  if (tok.status !== "waiting") {
    return apiError(
      409,
      "INVALID_STATE_TRANSITION",
      "Only waiting tokens can be cancelled by the visitor."
    );
  }

  const { data: res, error } = await admin.rpc(
    "transition_queue_token_atomic",
    {
      p_org_id: tok.organization_id,
      p_token_id: tok.id,
      p_action: "cancel",
      p_actor_user_id: null,
      p_counter_id: null,
      p_reason: "Cancelled by visitor",
    }
  );

  if (error || !res || res.length === 0) {
    return mapRpcError(error?.message ?? "Unable to cancel token.");
  }

  const updated = res[0];
  await broadcastQueueUpdate(tok.organization_id, tok.id, {
    eventType: "token_cancelled",
    serviceId: updated.service_id,
    tokenNumber: updated.token_number,
    status: updated.new_status,
    updatedAt: new Date().toISOString(),
  });

  return apiOk({
    tokenId: tok.id,
    status: updated.new_status,
  });
}
