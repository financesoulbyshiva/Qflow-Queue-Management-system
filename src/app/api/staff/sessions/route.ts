import type { NextRequest } from "next/server";
import { authorizeOrgStaff } from "@/lib/server/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { sessionActionSchema } from "@/lib/validation/queue";
import { apiError, apiOk } from "@/lib/server/http";
import { broadcastQueueUpdate } from "@/lib/server/realtime";
import { getClientIp, hashIp } from "@/lib/server/rate-limit";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "BAD_REQUEST", "Malformed JSON request body.");
  }

  const parsed = sessionActionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      422,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid session action."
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

  const ipHash = hashIp(getClientIp(request));

  if (parsed.data.action === "open") {
    const { data: existing } = await admin
      .from("queue_sessions")
      .select("id, status")
      .eq("organization_id", auth.organizationId)
      .in("status", ["active", "paused"])
      .maybeSingle();

    if (existing) {
      return apiError(
        409,
        "SESSION_ALREADY_OPEN",
        "An active or paused queue session is already open."
      );
    }

    const today = new Date().toISOString().slice(0, 10);
    const { data: created, error } = await admin
      .from("queue_sessions")
      .insert({
        organization_id: auth.organizationId,
        session_date: today,
        status: "active",
        opened_by: auth.userId,
      })
      .select("id, session_date, status, current_sequence")
      .single();

    if (error || !created) {
      return apiError(500, "INTERNAL_ERROR", error?.message ?? "Failed to open session.");
    }

    await admin.from("audit_logs").insert({
      organization_id: auth.organizationId,
      actor_user_id: auth.userId,
      actor_role: auth.role,
      action: "session.opened",
      resource_type: "queue_sessions",
      resource_id: created.id,
      ip_hash: ipHash,
    });

    await broadcastQueueUpdate(auth.organizationId, null, {
      eventType: "session_opened",
      status: "active",
      updatedAt: new Date().toISOString(),
    });

    return apiOk({ session: created }, 201);
  }

  const { data: current } = await admin
    .from("queue_sessions")
    .select("id, status")
    .eq("organization_id", auth.organizationId)
    .in("status", ["active", "paused"])
    .maybeSingle();

  if (!current) {
    return apiError(404, "NOT_FOUND", "No open queue session found.");
  }

  const nextStatus =
    parsed.data.action === "pause"
      ? "paused"
      : parsed.data.action === "resume"
        ? "active"
        : "closed";

  const { data: updated, error } = await admin
    .from("queue_sessions")
    .update({
      status: nextStatus,
      ...(nextStatus === "closed" ? { closed_at: new Date().toISOString() } : {}),
    })
    .eq("id", current.id)
    .select("id, session_date, status, current_sequence")
    .single();

  if (error || !updated) {
    return apiError(500, "INTERNAL_ERROR", error?.message ?? "Failed to update session.");
  }

  await admin.from("audit_logs").insert({
    organization_id: auth.organizationId,
    actor_user_id: auth.userId,
    actor_role: auth.role,
    action: `session.${parsed.data.action}`,
    resource_type: "queue_sessions",
    resource_id: updated.id,
    ip_hash: ipHash,
  });

  await broadcastQueueUpdate(auth.organizationId, null, {
    eventType: `session_${nextStatus}`,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  });

  return apiOk({ session: updated });
}
