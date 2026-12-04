"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InputField } from "@/components/ui/InputField";

const ORG_TYPES = [
  { value: "clinic", label: "Small Clinic" },
  { value: "hospital", label: "Hospital / OPD" },
  { value: "temple", label: "Temple / Darshan Counter" },
  { value: "public_service", label: "Public Service Centre" },
  { value: "business", label: "Customer Service Business" },
] as const;

export function BootstrapOrgForm({ defaultOrgName = "" }: { defaultOrgName?: string }) {
  const router = useRouter();
  const [orgName, setOrgName] = useState(defaultOrgName);
  const [orgType, setOrgType] = useState<string>("clinic");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (orgName.trim().length < 2) {
      setErrorMsg("Enter an organization name (at least 2 characters).");
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg("Supabase client is not configured.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.rpc("bootstrap_organization", {
        p_org_name: orgName.trim(),
        p_org_type: orgType,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card padding="lg" className="max-w-lg w-full mx-auto">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">
            Set up your organization
          </h1>
          <p className="font-body text-body-md text-on-surface-variant mt-1">
            Create your clinic, temple, or service desk workspace with a default
            queue, counter, and active session.
          </p>
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="rounded-lg bg-error-container text-on-error-container border border-outline-variant px-4 py-3 font-body text-body-sm"
          >
            {errorMsg}
          </div>
        ) : null}

        <InputField
          id="bootstrap-org-name"
          label="Organization name"
          type="text"
          placeholder="e.g., City Care Clinic"
          value={orgName}
          onChange={(e) => setOrgName(e.target.value)}
          required
        />

        <label htmlFor="bootstrap-org-type" className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-on-surface">
            Organization type
          </span>
          <select
            id="bootstrap-org-type"
            value={orgType}
            onChange={(e) => setOrgType(e.target.value)}
            className="min-h-11 rounded border border-outline-variant bg-surface font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
          >
            {ORG_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        <Button type="submit" size="lg" fullWidth disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Creating workspace...</span>
            </>
          ) : (
            "Create Organization Workspace"
          )}
        </Button>
      </form>
    </Card>
  );
}
