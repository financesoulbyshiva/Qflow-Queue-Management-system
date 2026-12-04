import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { MemberRole } from "@/types/database";

export interface StaffAuthSuccess {
  ok: true;
  userId: string;
  userEmail: string | null;
  organizationId: string;
  role: MemberRole;
}

export interface StaffAuthError {
  ok: false;
  status: 401 | 403 | 503;
  code: string;
  message: string;
}

export async function authorizeOrgStaff(
  requestedOrgId?: string,
  allowedRoles: MemberRole[] = ["owner", "admin", "staff"]
): Promise<StaffAuthSuccess | StaffAuthError> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      status: 503,
      code: "SUPABASE_NOT_CONFIGURED",
      message: "Supabase credentials are not configured.",
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Authentication required.",
    };
  }

  let query = supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .eq("is_active", true);

  if (requestedOrgId) {
    query = query.eq("organization_id", requestedOrgId);
  }

  const { data: memberships, error } = await query.limit(1);

  if (error || !memberships || memberships.length === 0) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "You do not have access to this organization.",
    };
  }

  const membership = memberships[0];
  if (!allowedRoles.includes(membership.role as MemberRole)) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message: "Insufficient role permissions for this operation.",
    };
  }

  return {
    ok: true,
    userId: user.id,
    userEmail: user.email ?? null,
    organizationId: membership.organization_id,
    role: membership.role as MemberRole,
  };
}
