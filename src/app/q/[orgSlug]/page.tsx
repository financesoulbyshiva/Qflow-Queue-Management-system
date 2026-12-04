import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { getPublicOrgOverview } from "@/lib/server/queue-queries";
import { Card } from "@/components/ui/Card";
import { JoinQueueClient } from "@/components/visitor/JoinQueueClient";

export const dynamic = "force-dynamic";

interface JoinQueuePageProps {
  params: Promise<{ orgSlug: string }>;
}

export default async function JoinQueuePage({ params }: JoinQueuePageProps) {
  const { orgSlug } = await params;
  const overview = await getPublicOrgOverview(orgSlug);

  if (!overview.configured) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-md w-full flex flex-col gap-4">
          <div className="flex items-center gap-2 text-warning">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
            <h1 className="font-headline text-headline-sm text-on-surface">
              Database Configuration Required
            </h1>
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            Configure Supabase credentials in{" "}
            <code className="font-mono text-mono-sm">.env.local</code> and apply
            migrations + seed data to load QR check-in for{" "}
            <code className="font-mono text-mono-sm">{orgSlug}</code>.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-label text-label-md text-primary hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
        </Card>
      </div>
    );
  }

  if (!overview.found) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-md w-full flex flex-col gap-4">
          <h1 className="font-headline text-headline-md text-on-surface">
            Organization Not Found
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            No active queue was found for{" "}
            <code className="font-mono text-mono-sm">{orgSlug}</code>.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-label text-label-md text-primary hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <JoinQueueClient
      orgSlug={overview.organization.slug}
      orgName={overview.organization.name}
      allowPublicPrioritySelect={overview.organization.allowPublicPrioritySelect}
      sessionStatus={overview.activeSession?.status ?? null}
      services={overview.services}
    />
  );
}
