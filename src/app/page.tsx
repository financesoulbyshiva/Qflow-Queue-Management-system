import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Compass,
  Cpu,
  Gauge,
  Hospital,
  Landmark,
  Layers,
  ListChecks,
  Monitor,
  QrCode,
  Scale,
  Smartphone,
  Ticket,
  Users,
  WifiOff,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { FaqAccordion } from "@/components/marketing/FaqAccordion";
import { LandingHeader } from "@/components/marketing/LandingHeader";
import { ProductPreviewTabs } from "@/components/marketing/ProductPreviewTabs";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

const WHY_QFLOW_ITEMS = [
  {
    icon: ClipboardList,
    title: "Less Manual Queue Handling",
    description:
      "Replace paper registers, verbal token calling, and ad-hoc crowd control with structured digital token issuing across reception and service counters.",
  },
  {
    icon: Clock,
    title: "Clear Visibility of Waiting Times",
    description:
      "Give visitors realistic waiting expectations derived from recent counter service durations instead of guesswork at crowded desks.",
  },
  {
    icon: Scale,
    title: "Fair, Transparent Priority Handling",
    description:
      "Honour urgent, senior citizen, or priority requests without starving regular visitors, using explicit priority limits and waiting-time aging.",
  },
  {
    icon: Layers,
    title: "Coordinated Multi-Counter Operations",
    description:
      "Run multiple service counters from a unified queue pool so available staff can call the next eligible visitor cleanly without double-calling.",
  },
  {
    icon: Activity,
    title: "Live Queue Status Across Every Screen",
    description:
      "Keep reception staff, waiting-area displays, and visitors' mobile browsers synchronised in real time as tokens move from waiting to service.",
  },
  {
    icon: Users,
    title: "Smoother Visitor–Staff Coordination",
    description:
      "Reduce repeated enquiries at the desk by giving visitors a Smart Return Window and allowing staff to recall or skip absent tokens cleanly.",
  },
] as const;

const KEY_FEATURES = [
  {
    icon: Ticket,
    title: "Smart Queue Management",
    badge: "Core",
    badgeVariant: "primary" as const,
    description:
      "Visitors join via QR scan or web link, or through staff walk-in registration, receiving an instant unique token and queue placement.",
  },
  {
    icon: Cpu,
    title: "FlowSense Engine",
    badge: "Deterministic",
    badgeVariant: "secondary" as const,
    description:
      "A rule-based scheduling engine combining FIFO ordering, configurable consecutive priority caps, and waiting-time aging—without opaque guesswork.",
  },
  {
    icon: Clock,
    title: "Wait-Time Prediction",
    badge: "Service History",
    badgeVariant: "info" as const,
    description:
      "Calculates estimated waiting times from recent completed service durations using weighted averages, with clean fallback estimates during quiet hours.",
  },
  {
    icon: Gauge,
    title: "CrowdSense",
    badge: "Live Pressure",
    badgeVariant: "success" as const,
    description:
      "Tracks active queue pressure from waiting visitor count and open counter capacity so staff can spot congestion early and open extra desks.",
  },
  {
    icon: Smartphone,
    title: "Live Queue Tracking",
    badge: "Mobile Web",
    badgeVariant: "primary" as const,
    description:
      "Every visitor gets a browser-based tracking link showing tokens ahead, estimated wait, Smart Return Window, and self-cancellation.",
  },
  {
    icon: Monitor,
    title: "Public Display",
    badge: "Waiting Area",
    badgeVariant: "secondary" as const,
    description:
      "A clear, high-contrast lobby and corridor display view showing Now Serving counter assignments and Up Next tokens on any screen.",
  },
  {
    icon: ListChecks,
    title: "Multi-Counter Operations",
    badge: "Staff Desk",
    badgeVariant: "info" as const,
    description:
      "Staff select their assigned counter, call the next token atomically, start and complete service, recall visitors, or record skips and walk-ins.",
  },
  {
    icon: WifiOff,
    title: "Offline Readiness",
    badge: "Planned · Phase 2",
    badgeVariant: "warning" as const,
    description:
      "Resilient local action queueing and automatic synchronisation for intermittent branch connectivity are planned for QFLOW Phase 2.",
  },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    icon: QrCode,
    title: "Join the Queue",
    description:
      "Visitors scan a QR code at the entrance, open the queue link on their phone, or register at the walk-in desk.",
  },
  {
    step: "02",
    icon: Ticket,
    title: "Get Your Token",
    description:
      "QFLOW issues a unique token number immediately, along with the visitor's initial queue position and estimated wait.",
  },
  {
    step: "03",
    icon: Smartphone,
    title: "Track Your Turn",
    description:
      "Visitors follow live updates on their mobile browser or the waiting-area display and step back in during their Smart Return Window.",
  },
  {
    step: "04",
    icon: BellRing,
    title: "Get Served",
    description:
      "Counter staff call the next token atomically via FlowSense, display the assigned counter clearly, and complete service smoothly.",
  },
] as const;

const ENVIRONMENTS = [
  {
    icon: Hospital,
    title: "Clinics & Hospitals",
    subtitle: "OPD, Diagnostics & Pharmacy Counters",
    description:
      "Separate general consultation, pathology sample collection, billing, and priority senior-citizen or urgent slots without crowding narrow waiting corridors.",
    highlights: [
      "Separate OPD and diagnostic service queues",
      "Urgent and senior priority with fair FIFO balance",
      "Clear lobby screens outside consultation rooms",
    ],
  },
  {
    icon: Landmark,
    title: "Temples & Darshan Centres",
    subtitle: "Darshan Slots, Seva & Prasadam Desks",
    description:
      "Manage steady daily devotees and peak festival rushes with structured token batches, multiple entry counters, and transparent public display boards.",
    highlights: [
      "Organised regular and special darshan queues",
      "CrowdSense visibility during peak festival hours",
      "Simple browser-based token status for families",
    ],
  },
  {
    icon: Building2,
    title: "Public Service Centres",
    subtitle: "Citizen Desks, Documentation & Enquiries",
    description:
      "Coordinate document verification, certificate collection, fee payment, and citizen enquiry counters so visitors know which counter to approach and when.",
    highlights: [
      "Dedicated queues by service or enquiry type",
      "Walk-in registration alongside mobile QR entry",
      "Consistent token calling across multi-desk halls",
    ],
  },
] as const;

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-surface text-on-surface">
      <LandingHeader />

      <main>
        {/* Hero Section */}
        <section className="relative border-b border-outline-variant/60 bg-surface py-14 sm:py-20 lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:px-8">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 text-xs font-medium text-on-surface-variant">
                <span
                  className="h-2 w-2 rounded-full bg-primary"
                  aria-hidden="true"
                />
                <span>
                  Deterministic Queue &amp; Visitor Flow Platform · Built for
                  Indian Service Centres
                </span>
              </div>

              <h1 className="font-display text-4xl font-extrabold tracking-tight text-on-surface sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                Every Queue Deserves a Smarter Flow.
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-on-surface-variant sm:text-lg">
                Manage visitors, reduce waiting uncertainty and improve service
                operations with one intelligent queue management platform.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/login?mode=signup"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/q/city-care-clinic"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-6 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Try Demo Visitor Queue
                </Link>
                <Link
                  href="/display/city-care-clinic"
                  className="inline-flex h-12 items-center justify-center rounded-lg px-4 text-sm font-medium text-primary transition-colors hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  View Demo Display
                </Link>
              </div>

              <div className="grid gap-3 pt-4 sm:grid-cols-3">
                <div className="rounded-xl bg-surface-container-low px-4 py-3">
                  <p className="text-xs font-medium text-on-surface-variant">
                    Visitor Entry
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-on-surface">
                    QR &amp; Walk-In Ready
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-low px-4 py-3">
                  <p className="text-xs font-medium text-on-surface-variant">
                    Scheduling
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-on-surface">
                    Fair FlowSense Rules
                  </p>
                </div>
                <div className="rounded-xl bg-surface-container-low px-4 py-3">
                  <p className="text-xs font-medium text-on-surface-variant">
                    Hardware Needed
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-on-surface">
                    Standard Web Browser
                  </p>
                </div>
              </div>
            </div>

            {/* Hero Live Workflow Preview Card */}
            <div className="lg:pl-4">
              <Card
                tone="lowest"
                padding="lg"
                className="border border-outline-variant/80 shadow-ambient"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/60 pb-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                      Sample Organisation View
                    </p>
                    <p className="font-display text-lg font-bold text-on-surface">
                      City Care Clinic · OPD Reception
                    </p>
                  </div>
                  <Badge variant="success" dotColor="success">
                    CrowdSense · Balanced
                  </Badge>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-primary p-4 text-on-primary">
                    <p className="text-xs uppercase tracking-wider text-primary-container/85">
                      Now Serving · Counter 1
                    </p>
                    <p className="mt-2 font-mono text-3xl font-bold tracking-tight">
                      OPD-018
                    </p>
                    <p className="mt-1 text-xs text-primary-container/90">
                      General Consultation · In Service
                    </p>
                  </div>

                  <div className="rounded-xl bg-surface-container-low p-4">
                    <p className="text-xs uppercase tracking-wider text-on-surface-variant">
                      Next Eligible Token
                    </p>
                    <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-on-surface">
                      OPD-019
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      Est. Wait ~8 min · 2 Counters Open
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 rounded-xl bg-surface-container-low p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-on-surface-variant">
                    <span>Active Queue Breakdown</span>
                    <span className="font-mono text-on-surface">
                      FIFO + Priority Cap
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-surface-container-lowest px-3 py-2 text-xs">
                    <span className="font-mono font-semibold text-on-surface">
                      OPD-019
                    </span>
                    <span className="text-on-surface-variant">
                      Regular · Next in Queue
                    </span>
                    <Badge variant="neutral">Waiting</Badge>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-surface-container-lowest px-3 py-2 text-xs">
                    <span className="font-mono font-semibold text-on-surface">
                      OPD-020
                    </span>
                    <span className="text-on-surface-variant">
                      Priority · Senior Citizen
                    </span>
                    <Badge variant="info">Priority</Badge>
                  </div>
                </div>

                <p className="mt-4 text-xs text-on-surface-variant">
                  Illustrative interface summary. Visitors and staff interact
                  with live organisation queues on dedicated pages.
                </p>
              </Card>
            </div>
          </div>
        </section>

        {/* A. About QFLOW */}
        <section
          id="about"
          className="scroll-mt-20 border-b border-outline-variant/60 bg-surface-container-low/55 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-start">
              <div className="space-y-4">
                <Badge variant="secondary">About QFLOW</Badge>
                <h2 className="font-display text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
                  Built for Organisations That Serve High Daily Visitor Footfall
                </h2>
                <p className="text-base leading-relaxed text-on-surface-variant">
                  Across Indian clinics, hospitals, temples, and citizen service
                  centres, queues still rely heavily on crowded counters, paper
                  slips, and repeated verbal enquiries. Visitors do not know how
                  long they will wait, and counter staff spend valuable time
                  answering status questions instead of completing service.
                </p>
                <p className="text-base leading-relaxed text-on-surface-variant">
                  QFLOW organises the entire visitor journey in one browser-based
                  system—from QR or walk-in token registration to multi-counter
                  calling, transparent priority rules, and live waiting-area
                  displays.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Card tone="lowest" padding="md">
                  <Compass
                    className="h-6 w-6 text-primary"
                    aria-hidden="true"
                  />
                  <h3 className="mt-3 font-display text-lg font-bold text-on-surface">
                    Predictable Visitor Flow
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                    Visitors know their token number, queue position, and
                    expected return window from their mobile phone without
                    crowding the service desk.
                  </p>
                </Card>

                <Card tone="lowest" padding="md">
                  <Scale className="h-6 w-6 text-primary" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-lg font-bold text-on-surface">
                    Transparent Queue Rules
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                    Priority lanes work alongside regular tokens using
                    explicit, repeatable rules so fairness is easy for staff to
                    maintain and explain.
                  </p>
                </Card>

                <Card tone="lowest" padding="md">
                  <Monitor
                    className="h-6 w-6 text-primary"
                    aria-hidden="true"
                  />
                  <h3 className="mt-3 font-display text-lg font-bold text-on-surface">
                    Zero Specialised Hardware
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                    Operate staff counters, mobile tracking, and public waiting
                    displays using standard browsers on existing laptops,
                    tablets, and screens.
                  </p>
                </Card>

                <Card tone="lowest" padding="md">
                  <CheckCircle2
                    className="h-6 w-6 text-primary"
                    aria-hidden="true"
                  />
                  <h3 className="mt-3 font-display text-lg font-bold text-on-surface">
                    Practical Daily Operations
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                    Designed around real counter workflows: walk-in entries,
                    recalls, temporary skips, emergency escalation, and clean
                    shift handovers.
                  </p>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* B. Why QFLOW? */}
        <section id="why-qflow" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl space-y-3">
              <Badge variant="primary">Why QFLOW</Badge>
              <h2 className="font-display text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
                Clarity for Visitors, Control for Counter Teams
              </h2>
              <p className="text-base leading-relaxed text-on-surface-variant">
                Every workflow in QFLOW focuses on reducing reception friction
                and giving both visitors and staff an accurate picture of the
                queue at all times.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {WHY_QFLOW_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card
                    key={item.title}
                    tone="lowest"
                    padding="md"
                    className="border border-outline-variant/70"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-on-surface">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                      {item.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* C. Key Features (8 Cards) */}
        <section
          id="features"
          className="scroll-mt-20 border-y border-outline-variant/60 bg-surface-container-low/55 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl space-y-3">
              <Badge variant="secondary">Key Capabilities</Badge>
              <h2 className="font-display text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
                Focused Tools for Modern Queue Operations
              </h2>
              <p className="text-base leading-relaxed text-on-surface-variant">
                Built on deterministic scheduling, atomic counter assignment,
                and real-time queue visibility—with upcoming resilience features
                clearly marked on our roadmap.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {KEY_FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card
                    key={feature.title}
                    tone="lowest"
                    padding="md"
                    className="flex flex-col justify-between border border-outline-variant/70"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-low text-primary">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <Badge variant={feature.badgeVariant}>
                          {feature.badge}
                        </Badge>
                      </div>
                      <h3 className="mt-4 font-display text-base font-bold text-on-surface">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                        {feature.description}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* D. How It Works (Visual 4-Step Process Diagram) */}
        <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl space-y-3">
              <Badge variant="primary">How It Works</Badge>
              <h2 className="font-display text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
                Four Clear Steps from Arrival to Service
              </h2>
              <p className="text-base leading-relaxed text-on-surface-variant">
                No app downloads or complicated kiosks—visitors join in seconds
                and follow their progress from any smartphone or waiting screen.
              </p>
            </div>

            <div className="relative mt-12">
              {/* Desktop horizontal connector line */}
              <div
                aria-hidden="true"
                className="absolute left-12 right-12 top-11 hidden h-0.5 bg-outline-variant lg:block"
              />

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {HOW_IT_WORKS_STEPS.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.step} className="relative flex flex-col">
                      <Card
                        tone="lowest"
                        padding="md"
                        className="relative z-10 flex h-full flex-col border border-outline-variant/80"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-on-primary shadow-sm">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <span className="font-mono text-sm font-bold text-primary">
                            STEP {item.step}
                          </span>
                        </div>
                        <h3 className="mt-5 font-display text-lg font-bold text-on-surface">
                          {item.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                          {item.description}
                        </p>
                      </Card>

                      {idx < HOW_IT_WORKS_STEPS.length - 1 ? (
                        <div
                          aria-hidden="true"
                          className="mx-auto my-2 flex h-6 w-6 items-center justify-center text-on-surface-variant sm:hidden"
                        >
                          <ArrowRight className="h-4 w-4 rotate-90" />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* E. Designed for Indian Service Environments (3 Cards) */}
        <section
          id="environments"
          className="scroll-mt-20 border-y border-outline-variant/60 bg-surface-container-low/55 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl space-y-3">
              <Badge variant="secondary">Use Cases</Badge>
              <h2 className="font-display text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
                Designed for Indian Service Environments
              </h2>
              <p className="text-base leading-relaxed text-on-surface-variant">
                Structured to handle walk-in crowds, multi-desk routing, and
                priority queues across healthcare, spiritual, and civic spaces.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {ENVIRONMENTS.map((env) => {
                const Icon = env.icon;
                return (
                  <Card
                    key={env.title}
                    tone="lowest"
                    padding="lg"
                    className="flex flex-col justify-between border border-outline-variant/80"
                  >
                    <div>
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-5 font-display text-xl font-bold text-on-surface">
                        {env.title}
                      </h3>
                      <p className="mt-1 text-xs font-medium uppercase tracking-wider text-primary">
                        {env.subtitle}
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">
                        {env.description}
                      </p>
                    </div>

                    <ul className="mt-5 space-y-2 border-t border-outline-variant/60 pt-4">
                      {env.highlights.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2 text-xs text-on-surface-variant"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* F. Product Preview */}
        <section id="preview" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 max-w-3xl space-y-3">
              <Badge variant="primary">Product Preview</Badge>
              <h2 className="font-display text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
                Every Interface Working Together
              </h2>
              <p className="text-base leading-relaxed text-on-surface-variant">
                Switch between QFLOW&apos;s Staff Dashboard, Visitor Token
                Tracking, Public Queue Display, and our planned Queue Details
                workspace.
              </p>
            </div>

            <ProductPreviewTabs />
          </div>
        </section>

        {/* G. Frequently Asked Questions (7 Items) */}
        <section
          id="faq"
          className="scroll-mt-20 border-t border-outline-variant/60 bg-surface-container-low/55 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 space-y-3 text-center">
              <div className="flex justify-center">
                <Badge variant="secondary">Frequently Asked Questions</Badge>
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-on-surface sm:text-4xl">
                Common Questions About QFLOW
              </h2>
              <p className="text-base leading-relaxed text-on-surface-variant">
                Clear answers on queue setup, visitor tracking, priority rules,
                and hardware requirements.
              </p>
            </div>

            <FaqAccordion />
          </div>
        </section>

        {/* H. Final Call to Action */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-primary px-6 py-12 text-center text-on-primary shadow-ambient sm:px-12 sm:py-16">
              <h2 className="mx-auto max-w-2xl font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Make Every Queue More Organised.
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-primary-container/90 sm:text-lg">
                Give your visitors a clearer waiting experience and your staff a
                smarter way to manage daily operations.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  href="/q/city-care-clinic"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-on-primary/25 bg-on-primary/10 px-6 text-sm font-semibold text-on-primary transition-colors hover:bg-on-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-primary sm:w-auto"
                >
                  Explore QFLOW
                </Link>
                <Link
                  href="/login?mode=signup"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-surface px-6 text-sm font-semibold text-primary shadow-sm transition-colors hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-primary sm:w-auto"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* SaaS Multi-Column Footer */}
      <footer className="border-t border-outline-variant/80 bg-surface-container-low">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
            {/* Brand Column */}
            <div className="space-y-3 sm:col-span-2 lg:col-span-1">
              <BrandLogo href="/" size="sm" />
              <p className="text-sm font-semibold text-on-surface">
                Less Waiting. Smarter Flow.
              </p>
              <p className="max-w-xs text-sm leading-relaxed text-on-surface-variant">
                A deterministic queue management platform helping Indian
                clinics, temples, and public service centres organise daily
                visitor operations cleanly.
              </p>
            </div>

            {/* Product Column */}
            <div>
              <h3 className="font-display text-sm font-bold text-on-surface">
                Product
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-on-surface-variant">
                <li>
                  <a
                    href="#about"
                    className="transition-colors hover:text-primary"
                  >
                    Overview
                  </a>
                </li>
                <li>
                  <a
                    href="#features"
                    className="transition-colors hover:text-primary"
                  >
                    Features
                  </a>
                </li>
                <li>
                  <a
                    href="#how-it-works"
                    className="transition-colors hover:text-primary"
                  >
                    How It Works
                  </a>
                </li>
                <li>
                  <Link
                    href="/q/city-care-clinic"
                    className="transition-colors hover:text-primary"
                  >
                    Queue Tracking
                  </Link>
                </li>
                <li>
                  <Link
                    href="/display/city-care-clinic"
                    className="transition-colors hover:text-primary"
                  >
                    Public Display
                  </Link>
                </li>
              </ul>
            </div>

            {/* Solutions Column */}
            <div>
              <h3 className="font-display text-sm font-bold text-on-surface">
                Solutions
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-on-surface-variant">
                <li>
                  <a
                    href="#environments"
                    className="transition-colors hover:text-primary"
                  >
                    Clinics &amp; Hospitals
                  </a>
                </li>
                <li>
                  <a
                    href="#environments"
                    className="transition-colors hover:text-primary"
                  >
                    Temples &amp; Darshan Centres
                  </a>
                </li>
                <li>
                  <a
                    href="#environments"
                    className="transition-colors hover:text-primary"
                  >
                    Public Service Centres
                  </a>
                </li>
              </ul>
            </div>

            {/* Resources Column */}
            <div>
              <h3 className="font-display text-sm font-bold text-on-surface">
                Resources
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-on-surface-variant">
                <li>
                  <a
                    href="#faq"
                    className="transition-colors hover:text-primary"
                  >
                    Frequently Asked Questions
                  </a>
                </li>
                <li>
                  <a
                    href="#preview"
                    className="transition-colors hover:text-primary"
                  >
                    Interface Previews
                  </a>
                </li>
              </ul>
            </div>

            {/* Account Column */}
            <div>
              <h3 className="font-display text-sm font-bold text-on-surface">
                Account
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-on-surface-variant">
                <li>
                  <Link
                    href="/login"
                    className="transition-colors hover:text-primary"
                  >
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link
                    href="/login?mode=signup"
                    className="transition-colors hover:text-primary"
                  >
                    Get Started
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-outline-variant/70 pt-6 text-xs text-on-surface-variant sm:flex-row sm:items-center">
            <p>&copy; 2026 QFLOW. All rights reserved.</p>
            <p>Deterministic Queue Scheduling · Built with Next.js &amp; Supabase</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
