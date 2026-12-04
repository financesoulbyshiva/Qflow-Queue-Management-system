import type { NextRequest } from "next/server";
import { z } from "zod";
import { authorizeOrgStaff } from "@/lib/server/auth";
import { apiError, apiOk } from "@/lib/server/http";
import { getStaffDashboardSnapshot } from "@/lib/server/queue-queries";

export async function GET(request: NextRequest) {
  const orgParam = request.nextUrl.searchParams.get("organizationId") ?? undefined;
  if (orgParam && !z.string().uuid().safeParse(orgParam).success) {
    return apiError(422, "VALIDATION_ERROR", "Invalid organizationId parameter.");
  }

  const auth = await authorizeOrgStaff(orgParam, [
    "owner",
    "admin",
    "staff",
    "viewer",
  ]);
  if (!auth.ok) {
    return apiError(auth.status, auth.code, auth.message);
  }

  const snapshot = await getStaffDashboardSnapshot(auth.organizationId);
  if (!snapshot) {
    return apiError(503, "SUPABASE_NOT_CONFIGURED", "Database service is not configured.");
  }

  return apiOk(snapshot);
}
