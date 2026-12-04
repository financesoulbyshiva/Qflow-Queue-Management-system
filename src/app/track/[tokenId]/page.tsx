import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { getPublicTokenStatus } from "@/lib/server/queue-queries";
import { Card } from "@/components/ui/Card";
import { TokenTrackerClient } from "@/components/visitor/TokenTrackerClient";

export const dynamic = "force-dynamic";

interface TrackTokenPageProps {
  params: Promise<{ tokenId: string }>;
}

export default async function TrackTokenPage({ params }: TrackTokenPageProps) {
  const { tokenId } = await params;

  if (!z.string().uuid().safeParse(tokenId).success) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-md w-full flex flex-col gap-3">
          <h1 className="font-headline text-headline-md text-on-surface">
            Invalid Token Link
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            This tracking URL is invalid. Please scan the venue QR code again.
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

  const result = await getPublicTokenStatus(tokenId);

  if (!result.configured) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-md w-full flex flex-col gap-3">
          <h1 className="font-headline text-headline-md text-on-surface">
            Database Configuration Required
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Configure Supabase credentials in{" "}
            <code className="font-mono text-mono-sm">.env.local</code> to load
            live token tracking.
          </p>
        </Card>
      </div>
    );
  }

  if (!result.found) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <Card padding="lg" className="max-w-md w-full flex flex-col gap-3">
          <h1 className="font-headline text-headline-md text-on-surface">
            Token Not Found
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            We could not find an active or historical token matching this link.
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

  return <TokenTrackerClient initialData={result.token} />;
}
