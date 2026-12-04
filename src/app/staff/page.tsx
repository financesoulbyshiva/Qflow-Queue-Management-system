import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getStaffDashboardSnapshot } from "@/lib/server/queue-queries";
import { Card } from "@/components/ui/Card";
import { BootstrapOrgForm } from "@/components/staff/BootstrapOrgForm";
import { StaffDashboardClient } from "@/components/staff/StaffDashboardClient";
import type { OrganizationMembership } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function StaffDashboardPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-lg w-full flex flex-col gap-4">
          <div className="flex items-center gap-2.5 text-warning">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
            <h1 className="font-headline text-headline-sm text-on-surface">
              Supabase Configuration Required
            </h1>
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            Copy <code className="font-mono text-mono-sm">.env.example</code> to{" "}
            <code className="font-mono text-mono-sm">.env.local</code>, apply
            migrations <code className="font-mono text-mono-sm">0001</code>–
            <code className="font-mono text-mono-sm">0004</code> in{" "}
            <code className="font-mono text-mono-sm">supabase/migrations/</code>,
            and sign in at{" "}
            <Link href="/login" className="text-primary font-label hover:underline">
              /login
            </Link>
            .
          </p>
        </Card>
      </div>
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    redirect("/login");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/staff");
  }

  const { data: memberships } = await supabase
    .from("organization_members")
    .select(
      "id, organization_id, role, organizations(id, name, slug, org_type, timezone, is_active)"
    )
    .eq("user_id", user.id)
    .eq("is_active", true)
    .limit(1);

  const primaryMembership = (memberships?.[0] ?? null) as unknown as
    | OrganizationMembership
    | null;

  if (!primaryMembership || !primaryMembership.organizations) {
    const pendingOrgName =
      typeof user.user_metadata?.pending_org_name === "string"
        ? user.user_metadata.pending_org_name
        : "";
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <BootstrapOrgForm defaultOrgName={pendingOrgName} />
      </div>
    );
  }

  const snapshot = await getStaffDashboardSnapshot(
    primaryMembership.organization_id
  );

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-lg w-full flex flex-col gap-3">
          <h1 className="font-headline text-headline-sm text-on-surface">
            Server Service Role Key Missing
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Ensure <code className="font-mono text-mono-sm">SUPABASE_SERVICE_ROLE_KEY</code>{" "}
            is set in <code className="font-mono text-mono-sm">.env.local</code>{" "}
            so server APIs can load staff queue snapshots.
          </p>
        </Card>
      </div>
    );
  }

  const fullName =
    typeof user.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name
      : user.email ?? "Staff User";

  return (
    <StaffDashboardClient
      initialData={snapshot}
      userName={fullName}
      userRole={primaryMembership.role}
    />
  );
}
