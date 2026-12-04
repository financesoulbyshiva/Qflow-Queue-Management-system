import type { NextRequest } from "next/server";
import { z } from "zod";
import { authorizeOrgStaff } from "@/lib/server/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { counterStatusSchema } from "@/lib/validation/queue";
import { apiError, apiOk } from "@/lib/server/http";
import { broadcastQueueUpdate } from "@/lib/server/realtime";

export async function PATCH(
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

  const parsed = counterStatusSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      422,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid counter status payload."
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

  const { data: counter, error } = await admin
    .from("counters")
    .update({
      status: parsed.data.status,
      current_staff_id: parsed.data.status === "open" ? auth.userId : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", counterId)
    .eq("organization_id", auth.organizationId)
    .select("id, name, code, status")
    .maybeSingle();

  if (error) {
    return apiError(500, "INTERNAL_ERROR", error.message);
  }
  if (!counter) {
    return apiError(404, "COUNTER_NOT_FOUND", "Counter not found in this organization.");
  }

  await broadcastQueueUpdate(auth.organizationId, null, {
    eventType: "counter_status_changed",
    counterId: counter.id,
    status: counter.status,
    updatedAt: new Date().toISOString(),
  });

  return apiOk({ counter });
}
