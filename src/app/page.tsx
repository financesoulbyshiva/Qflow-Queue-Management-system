import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Cross,
  Gauge,
  Landmark,
  QrCode,
  Radar,
  Scale,
  Store,
  WifiOff,
} from "lucide-react";
import { LandingHeader } from "@/components/marketing/LandingHeader";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Badge } from "@/components/ui/Badge";

const SECTORS = [
  {
    icon: Cross,
    title: "Healthcare",
    description:
      "OPD consultations, pathology labs, and pharmacy desks with emergency and elderly triage.",
  },
  {
    icon: Landmark,
    title: "Temples",
    description:
      "Darshan slot tokens, senior citizen gates, and festival surge pacing across multiple entry points.",
  },
  {
    icon: Building2,
    title: "Public Services",
    description:
      "Municipal seva kendras, RTO offices, and citizen facilitation counters with clear hall displays.",
  },
  {
    icon: Store,
    title: "Businesses",
    description:
      "Bank branches, telecom service centres, and automotive service bays with multi-desk routing.",
  },
];

const CAPABILITIES = [
  {
    icon: QrCode,
    title: "Digital Tokens",
    description:
      "Instant QR check-in or reception-desk token issuance without requiring visitors to install an app.",
  },
  {
    icon: Radar,
    title: "Live Queue Tracking",
    description:
      "Mobile token status with Smart Return Window ranges and near-turn vibration or chime alerts.",
  },
  {
    icon: Scale,
    title: "Priority Routing",
    description:
      "FairFlow enforces priority streak caps and wait-time aging so standard visitors are never stranded.",
  },
  {
    icon: Clock,
    title: "Wait-Time Prediction",
    description:
      "Adaptive estimates calculated from actual counter completion speed and active desk capacity.",
  },
  {
    icon: Gauge,
    title: "CrowdSense",
    description:
      "Real-time Green, Amber, and Red pressure indicators that prompt staff before bottlenecks form.",
  },
  {
    icon: WifiOff,
    title: "Offline Resilience",
    description:
      "Resilient local state handling designed to keep counter operations reliable under patchy connectivity.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "STEP 01",
    title: "Join",
    description:
      "Scan the counter QR code or receive a token at reception in under 15 seconds.",
  },
  {
    step: "STEP 02",
    title: "Track",
    description:
      "View your live queue position and Smart Return Window on your phone or hall display.",
  },
  {
    step: "STEP 03",
    title: "Get Notified",
    description:
      "Receive a near-turn prompt when your counter is two tokens away.",
  },
  {
    step: "STEP 04",
    title: "Get Served",
    description:
      "Walk up to the assigned counter right on time without standing in crowded corridors.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <LandingHeader />

      <main className="flex-1">
        {/* Hero Section (Screen 01b) */}
        <section className="bg-surface-container-lowest border-b border-outline-variant pt-12 pb-16 lg:pt-20 lg:pb-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center gap-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant font-mono text-mono-sm text-on-surface-variant">
              Less Waiting. Smarter Flow.
            </span>

            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-surface max-w-3xl text-balance">
              Every Queue Deserves a Smarter Flow.
            </h1>

            <p className="font-body text-body-lg text-on-surface-variant max-w-2xl text-pretty">
              Manage visitors, reduce waiting uncertainty, and improve service
              operations with one configurable queue management platform.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1 w-full sm:w-auto">
              <Link
                href="/login?mode=signup"
                className="inline-flex items-center justify-center gap-2 min-h-12 px-6 py-3 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-colors duration-state-change whitespace-nowrap"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <a
                href="#product"
                className="inline-flex items-center justify-center gap-2 min-h-12 px-6 py-3 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors duration-state-change whitespace-nowrap"
              >
                <span>Explore Platform</span>
              </a>
            </div>

            <p className="font-body text-body-sm text-on-surface-variant">
              Built for Indian clinics, hospitals, temples, public service
              centres, and multi-counter businesses.
            </p>

            {/* Illustrative Workspace Preview (Clean, non-AI-slop representation) */}
            <div
              id="product"
              className="w-full mt-6 text-left bg-surface border border-outline-variant rounded-xl p-4 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-outline-variant">
                <div className="flex items-center gap-3">
                  <span
                    className="w-7 h-7 rounded bg-primary text-on-primary flex items-center justify-center font-mono text-mono-sm font-bold"
                    aria-hidden="true"
                  >
                    Q
                  </span>
                  <div>
                    <p className="font-label text-label-md text-on-surface">
                      City Care Clinic · OPD Operations
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Counter 01 — General Consultation · Illustrative Layout
                    </p>
                  </div>
                </div>
                <Badge variant="success" dotColor="success">
                  Realtime Ready
                </Badge>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-5">
                <div className="bg-primary text-on-primary rounded-lg p-4 flex flex-col justify-between gap-1">
                  <span className="font-label text-label-md text-primary-container">
                    Now Serving
                  </span>
                  <p className="font-mono text-mono-lg tabular-nums">A014</p>
                  <span className="font-body text-body-sm text-primary-container">
                    Counter 01 · 3m elapsed
                  </span>
                </div>
                <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col justify-between gap-1">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Total Waiting
                  </span>
                  <p className="font-mono text-mono-lg text-on-surface tabular-nums">
                    12
                  </p>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    2 priority · 10 standard
                  </span>
                </div>
                <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col justify-between gap-1">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Smart Return Window
                  </span>
                  <p className="font-mono text-mono-lg text-on-surface tabular-nums">
                    15–20m
                  </p>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    EWMA counter estimate
                  </span>
                </div>
                <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col justify-between gap-1">
                  <span className="font-label text-label-md text-on-surface-variant">
                    CrowdSense
                  </span>
                  <p className="font-mono text-mono-lg text-warning tabular-nums">
                    Amber
                  </p>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Open Counter 02 advised
                  </span>
                </div>
              </div>

              <div className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-surface-container-low border-b border-outline-variant flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface">
                    Upcoming Queue (Example)
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    FairFlow Streak: 1/2
                  </span>
                </div>
                <div className="divide-y divide-outline-variant">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-mono-md text-on-surface tabular-nums">
                        P003
                      </span>
                      <span className="font-body text-body-md text-on-surface">
                        Lakshmi Devi
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="warning">Senior Priority</Badge>
                      <span className="hidden sm:inline font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        ~4 min
                      </span>
                    </div>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-mono-md text-on-surface tabular-nums">
                        A015
                      </span>
                      <span className="font-body text-body-md text-on-surface">
                        Arjun Mehta
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="neutral">Waiting</Badge>
                      <span className="hidden sm:inline font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        ~10 min
                      </span>
                    </div>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-mono-md text-on-surface tabular-nums">
                        A016
                      </span>
                      <span className="font-body text-body-md text-on-surface">
                        Priya Nair
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="neutral">Waiting</Badge>
                      <span className="hidden sm:inline font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        ~16 min
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Use Cases */}
        <section
          id="use-cases"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20"
        >
          <div className="max-w-2xl mb-10">
            <h2 className="font-headline text-display-md-mobile md:text-display-md text-on-surface mb-3">
              Built for high-footfall environments
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant">
              Structured queue control for institutions where waiting rooms
              directly shape trust and safety.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {SECTORS.map((sector) => {
              const Icon = sector.icon;
              return (
                <article
                  key={sector.title}
                  className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-3"
                >
                  <Icon className="w-6 h-6 text-primary" aria-hidden="true" />
                  <h3 className="font-headline text-headline-sm text-on-surface">
                    {sector.title}
                  </h3>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {sector.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Core Features */}
        <section
          id="features"
          className="bg-surface-container-low border-y border-outline-variant py-16 lg:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2 className="font-headline text-display-md-mobile md:text-display-md text-on-surface mb-3">
                Core platform capabilities
              </h2>
              <p className="font-body text-body-lg text-on-surface-variant">
                Everything operations teams need to issue tokens, balance
                counters, and eliminate lobby congestion.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <article
                    key={cap.title}
                    className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-2"
                  >
                    <Icon className="w-5 h-5 text-primary" aria-hidden="true" />
                    <h3 className="font-headline text-headline-sm text-on-surface">
                      {cap.title}
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {cap.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20"
        >
          <div className="max-w-2xl mb-10">
            <h2 className="font-headline text-display-md-mobile md:text-display-md text-on-surface mb-3">
              How it works
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant">
              Designed for elderly visitors, first-time smartphone users, and
              fast-moving front desks.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-2"
              >
                <span className="font-mono text-mono-sm text-primary">
                  {item.step}
                </span>
                <h3 className="font-headline text-headline-sm text-on-surface">
                  {item.title}
                </h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* FlowSense + About QFLOW */}
        <section className="bg-surface-container-low border-t border-outline-variant py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-xl p-6 sm:p-8 flex flex-col gap-5">
              <span className="font-mono text-mono-sm text-primary">
                FLOWSENSE + FAIRFLOW
              </span>
              <h2 className="font-headline text-headline-lg text-on-surface">
                Deterministic scheduling without guesswork
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                FlowSense combines CrowdSense pressure monitoring with FairFlow
                priority guardrails and EWMA wait estimation so staff can spot
                bottlenecks early and explain every turn decision clearly.
              </p>
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded bg-surface-container-low border border-outline-variant">
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Pressure Signal
                  </p>
                  <p className="font-mono text-mono-md text-on-surface mt-1">
                    Green / Amber / Red
                  </p>
                </div>
                <div className="p-4 rounded bg-surface-container-low border border-outline-variant">
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Fairness Cap
                  </p>
                  <p className="font-mono text-mono-md text-on-surface mt-1">
                    Configurable Streak
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-5 justify-center">
              <span className="font-mono text-mono-sm text-on-surface-variant">
                ABOUT QFLOW
              </span>
              <h2 className="font-headline text-headline-lg text-on-surface">
                Practical software that runs on existing screens
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                QFLOW runs in any modern browser on desktop counters, tablets,
                and lobby TVs—no proprietary kiosks required. Organizations can
                start in minutes with software-only QR check-ins.
              </p>
              <ul className="space-y-2.5 font-body text-body-md text-on-surface">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2
                    className="w-[18px] h-[18px] text-primary shrink-0"
                    aria-hidden="true"
                  />
                  <span>Zero app downloads required for visitors</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2
                    className="w-[18px] h-[18px] text-primary shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Privacy-first optional phone numbers with 24h auto-purge
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2
                    className="w-[18px] h-[18px] text-primary shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Built for multi-counter clinics, temples, and civic centres
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section id="get-started" className="bg-primary text-on-primary py-14 lg:py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center gap-5">
            <h2 className="font-headline text-display-md-mobile md:text-display-md text-on-primary text-balance">
              Bring calm, predictable flow to your waiting room.
            </h2>
            <p className="font-body text-body-lg text-primary-container max-w-xl">
              Configure your first counter in minutes and start issuing digital
              tokens today.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                href="/login?mode=signup"
                className="inline-flex items-center justify-center min-h-12 px-6 py-3 rounded bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors duration-state-change whitespace-nowrap"
              >
                Get Started
              </Link>
              <Link
                href="/q/city-care-clinic"
                className="inline-flex items-center justify-center min-h-12 px-6 py-3 rounded border border-primary-container/40 text-on-primary font-label text-label-lg hover:bg-primary-container/10 transition-colors duration-state-change whitespace-nowrap"
              >
                View QR Check-In Route
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-surface-container-lowest border-t border-outline-variant py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo href="/" size="sm" />
            <span className="font-body text-body-sm text-on-surface-variant">
              Less Waiting. Smarter Flow.
            </span>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-6">
            <a
              href="#product"
              className="font-body text-body-sm text-on-surface-variant hover:text-on-surface"
            >
              Product
            </a>
            <a
              href="#features"
              className="font-body text-body-sm text-on-surface-variant hover:text-on-surface"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="font-body text-body-sm text-on-surface-variant hover:text-on-surface"
            >
              How It Works
            </a>
            <Link
              href="/login"
              className="font-body text-body-sm text-on-surface-variant hover:text-on-surface"
            >
              Staff Login
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
