import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { getPublicDisplayBoard } from "@/lib/server/queue-queries";
import { Card } from "@/components/ui/Card";
import { PublicDisplayClient } from "@/components/display/PublicDisplayClient";

export const dynamic = "force-dynamic";

interface PublicDisplayPageProps {
  params: Promise<{ orgSlug: string }>;
}

export default async function PublicDisplayPage({
  params,
}: PublicDisplayPageProps) {
  const { orgSlug } = await params;
  const board = await getPublicDisplayBoard(orgSlug);

  if (!board.configured) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-md w-full flex flex-col gap-3">
          <div className="flex items-center gap-2 text-warning">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
            <h1 className="font-headline text-headline-sm text-on-surface">
              Database Configuration Required
            </h1>
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            Configure Supabase credentials in{" "}
            <code className="font-mono text-mono-sm">.env.local</code> to load
            the live waiting-room display for{" "}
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

  if (!board.found) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-md w-full flex flex-col gap-3">
          <h1 className="font-headline text-headline-md text-on-surface">
            Organization Not Found
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            No display board exists for{" "}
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
    <PublicDisplayClient
      initialBoard={{
        organization: board.organization,
        sessionStatus: board.sessionStatus,
        currentlyServing: board.currentlyServing,
        upNext: board.upNext,
        recentlyCompleted: board.recentlyCompleted,
      }}
    />
  );
}
