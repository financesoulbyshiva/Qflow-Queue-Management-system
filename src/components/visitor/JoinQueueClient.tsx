"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  Phone,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InputField } from "@/components/ui/InputField";

export interface PublicServiceSummary {
  id: string;
  name: string;
  codePrefix: string;
  description: string | null;
  waitingCount: number;
  estimatedWaitMinutes: number | null;
  isPaused: boolean;
  queuePressure: "low" | "moderate" | "high";
  pressureLabel: string;
  isAvailable: boolean;
  capacityReached: boolean;
}

export interface JoinQueueClientProps {
  orgSlug: string;
  orgName: string;
  allowPublicPrioritySelect: boolean;
  sessionStatus: string | null;
  services: PublicServiceSummary[];
}

export function JoinQueueClient({
  orgSlug,
  orgName,
  allowPublicPrioritySelect,
  sessionStatus,
  services,
}: JoinQueueClientProps) {
  const router = useRouter();
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    services.find((s) => s.isAvailable)?.id ?? services[0]?.id ?? ""
  );
  const [visitorName, setVisitorName] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [requestPriority, setRequestPriority] = useState(false);
  const [accessibilityNeeds, setAccessibilityNeeds] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedTokenId, setSavedTokenId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const existing = localStorage.getItem(`qflow:active_token:${orgSlug}`);
      if (existing) setSavedTokenId(existing);
    } catch {
      // Ignore storage access restrictions
    }
  }, [orgSlug]);

  const sessionOpen = sessionStatus === "active";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting || !selectedServiceId) return;

    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/public/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgSlug,
          serviceId: selectedServiceId,
          visitorName: visitorName.trim() || undefined,
          visitorPhone: visitorPhone.trim() || undefined,
          priorityRequested:
            allowPublicPrioritySelect && requestPriority ? "priority" : "standard",
          priorityReason:
            allowPublicPrioritySelect && requestPriority
              ? "Visitor self-declared priority"
              : undefined,
          accessibilityNeeds,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Unable to join queue. Please try again.");
        return;
      }

      const tokenId: string | undefined = json?.data?.tokenId;
      if (tokenId) {
        try {
          localStorage.setItem(`qflow:active_token:${orgSlug}`, tokenId);
        } catch {
          // Ignore storage error
        }
        router.push(`/track/${tokenId}`);
      }
    } catch {
      setErrorMsg("Network error while joining queue. Check your connection.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center px-4 py-6 sm:py-10">
      <div className="w-full max-w-md flex flex-col gap-6">
        <header className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-lg bg-primary text-on-primary flex items-center justify-center font-headline text-headline-sm shrink-0"
              aria-hidden="true"
            >
              {orgName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="font-headline text-headline-sm text-on-surface truncate">
                {orgName}
              </h1>
              <p className="font-body text-body-sm text-on-surface-variant">
                QR Check-in · Main Queue
              </p>
            </div>
          </div>
          <Badge variant="secondary" mono>
            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
            <span>QR</span>
          </Badge>
        </header>

        {savedTokenId ? (
          <div className="rounded-lg bg-primary-container text-on-primary-container border border-outline-variant p-4 flex items-center justify-between gap-3">
            <p className="font-body text-body-sm">
              You have a recent token for {orgName}.
            </p>
            <Link
              href={`/track/${savedTokenId}`}
              className="font-label text-label-md text-primary underline shrink-0"
            >
              View Token
            </Link>
          </div>
        ) : null}

        {!sessionOpen ? (
          <Card padding="lg" className="flex flex-col gap-3">
            <h2 className="font-headline text-headline-md text-on-surface">
              Queue Currently {sessionStatus === "paused" ? "Paused" : "Closed"}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Online check-in is not accepting new visitors right now. Please
              check with the reception desk or refresh later.
            </p>
          </Card>
        ) : services.length === 0 ? (
          <Card padding="lg" className="flex flex-col gap-2">
            <h2 className="font-headline text-headline-md text-on-surface">
              No Services Available
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              No active queue services are configured for this venue yet.
            </p>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            {errorMsg ? (
              <div
                role="alert"
                className="rounded-lg bg-error-container text-on-error-container border border-outline-variant px-4 py-3 flex items-start gap-2.5"
              >
                <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-body text-body-sm">{errorMsg}</p>
              </div>
            ) : null}

            {/* 1. Choose service */}
            <section aria-label="Select service" className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <h2 className="font-headline text-headline-md text-on-surface">
                  1. Choose service
                </h2>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Required
                </span>
              </div>

              <div className="flex flex-col gap-3" role="radiogroup" aria-label="Service">
                {services.map((svc) => {
                  const selected = svc.id === selectedServiceId;
                  const waitText = svc.isPaused
                    ? "Paused"
                    : svc.estimatedWaitMinutes !== null
                      ? `~${svc.estimatedWaitMinutes} min`
                      : "—";
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!svc.isAvailable}
                      onClick={() => setSelectedServiceId(svc.id)}
                      className={`text-left w-full bg-surface-container-lowest rounded-lg p-4 flex items-center justify-between gap-3 transition-colors duration-state-change disabled:opacity-50 disabled:cursor-not-allowed ${
                        selected
                          ? "border-2 border-primary"
                          : "border border-outline-variant hover:border-primary"
                      }`}
                    >
                      <div>
                        <p className="font-headline text-headline-sm text-on-surface">
                          {svc.name}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          Prefix {svc.codePrefix} · {svc.waitingCount} waiting
                          {svc.capacityReached ? " · Queue full" : ""}
                        </p>
                      </div>
                      <span className="font-mono text-mono-sm text-primary bg-primary-container px-2.5 py-1 rounded tabular-nums shrink-0">
                        {waitText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Your details */}
            <Card className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-md text-on-surface">
                2. Your details
              </h2>

              <InputField
                id="visitor-name"
                label="Your name (optional)"
                type="text"
                maxLength={60}
                placeholder="e.g., Arjun Mehta"
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
              />

              <InputField
                id="visitor-phone"
                label="Mobile number (optional)"
                type="tel"
                inputMode="numeric"
                placeholder="Optional contact number"
                helperText="Leave blank to track your token directly on this screen."
                leftIcon={<Phone className="w-[18px] h-[18px]" />}
                value={visitorPhone}
                onChange={(e) => setVisitorPhone(e.target.value)}
              />
            </Card>

            {/* Accessibility & priority */}
            <Card className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Accessibility &amp; priority
              </h2>

              {allowPublicPrioritySelect ? (
                <label className="flex items-start gap-3 cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={requestPriority}
                    onChange={(e) => setRequestPriority(e.target.checked)}
                    className="mt-1 w-5 h-5 rounded border-outline-variant text-primary focus:ring-primary"
                  />
                  <div>
                    <span className="font-label text-label-md text-on-surface block">
                      Request Priority Queue
                    </span>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      For elderly visitors (65+), expectant mothers, or urgent
                      needs.
                    </span>
                  </div>
                </label>
              ) : null}

              <label className="flex items-start gap-3 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={accessibilityNeeds}
                  onChange={(e) => setAccessibilityNeeds(e.target.checked)}
                  className="mt-1 w-5 h-5 rounded border-outline-variant text-primary focus:ring-primary"
                />
                <div>
                  <span className="font-label text-label-md text-on-surface block">
                    Wheelchair or mobility assistance
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Notifies counter staff that physical assistance may be needed.
                  </span>
                </div>
              </label>
            </Card>

            {/* Privacy Notice */}
            <div className="flex items-start gap-2.5 px-3 py-2.5 rounded bg-surface-container-low border border-outline-variant">
              <ShieldCheck
                className="w-[18px] h-[18px] text-primary shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="font-body text-body-sm text-on-surface-variant">
                Privacy notice: Your name and phone number are used solely for
                today&apos;s queue and automatically cleared after 24 hours.
              </p>
            </div>

            <Button
              type="submit"
              size="lg"
              fullWidth
              disabled={submitting || !selectedServiceId}
              className="min-h-14"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>Issuing Token...</span>
                </>
              ) : (
                <>
                  <span>Join Queue</span>
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </>
              )}
            </Button>
          </form>
        )}

        <footer className="text-center pt-2">
          <p className="font-mono text-mono-sm text-on-surface-variant">
            Powered by QFLOW · Less Waiting. Smarter Flow.
          </p>
        </footer>
      </div>
    </div>
  );
}
