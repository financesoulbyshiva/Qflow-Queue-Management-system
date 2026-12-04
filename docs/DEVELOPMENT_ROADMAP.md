# QFLOW — Development Roadmap

> **Related Documents:** [Project Overview](./PROJECT.md) | [PRD](./PRD.md) | [Decisions Log](./DECISIONS.md) | [Testing Strategy](./TESTING.md)

---

## 1. Reality Check: The `< 4 Hour` MVP Constraint

QFLOW's full vision spans 18 capabilities including FlowSense analytics, offline-first IndexedDB synchronization, multi-channel notifications, and audit dashboards. However, **the initial MVP build has a strict development time limit of under 4 hours**.

To deliver a genuinely working, deployable, bug-free product within `< 4 hours`, scope is strictly split into:
- **Phase 1 (MVP — `< 4 Hours`):** Essential end-to-end queue loop with FlowSense v1, real-time display, QR + manual tokens, and core Supabase Auth/RLS.
- **Phase 2 (Post-MVP — Short-Term Hardening):** Offline-first IndexedDB + Service Worker sync, analytics & FlowSense-vs-FIFO comparison, announcements CRUD, and audit UI.
- **Phase 3 (Future Enhancements):** External SMS/WhatsApp/Push notifications, thermal ticket printing, multi-language localization, and self-serve SaaS onboarding.

---

## 2. Phase 1 — MVP Deliverables (`< 4 Hours`)

### What IS Included in MVP
1. **Database & Security Foundation:** Core schema migration (`organizations`, `profiles`, `organization_members`, `services`, `counters`, `queue_sessions`, `queue_tokens`, `service_events`) + RLS policies + seed script for a ready-to-run organization.
2. **Authentication & Staff Guard:** Supabase Auth login for staff/admin + server-side membership check.
3. **Organization / Session Control (Minimal):** Start/close daily `queue_session`, toggle counter `open`/`paused`/`closed`.
4. **QR & Link Visitor Check-In:** Public mobile page (`/q/[orgSlug]`) where visitors select a service, enter minimal info (name optional/first name), and get a token. Printable/viewable QR code page for the organization.
5. **Manual Staff Token Issuance:** Quick walk-in form inside `/staff` for visitors without smartphones.
6. **Live Token Tracking:** Public page (`/track/[tokenId]`) displaying token number, status (`waiting`/`called`/`serving`/`completed`), assigned counter, and FlowSense estimated wait time.
7. **Staff Dashboard + FlowSense v1:** Multi-counter workspace with **Call Next (FlowSense)**, **Recall**, **Start Serving**, **Complete**, **Skip / No-Show**, **Emergency Token** toggle, and visible **Scheduling Explanation** badge.
8. **Live Public Queue Display:** Full-screen board (`/display/[orgSlug]`) showing currently serving tokens per counter and the next waiting tokens, updated via Supabase Realtime.
9. **Core Unit & Smoke Tests:** Unit tests for deterministic FlowSense scheduling & EWMA math + manual E2E verification.

### What Is Explicitly Postponed from MVP
- Full IndexedDB offline mutation queue & Service Worker sync (MVP shows a clear "Connection Lost — Reconnecting" banner instead).
- SMS / WhatsApp / Web Push external notifications.
- Historical Queue Analytics dashboard & automated FlowSense vs. FIFO benchmark charts.
- Self-serve multi-org SaaS registration wizard (MVP uses seeded org/admin or simple SQL setup).
- Audit Log viewer UI (events still recorded at DB/API level where minimal, UI deferred).
- Hardware printer / ESC-POS / physical buzzer integrations.

---

## 3. `< 4 Hour` Implementation Order & Checkpoints

| Timebox | Milestone | Tasks | Dependencies | Verification Checkpoint |
| :--- | :--- | :--- | :--- | :--- |
| **0:00 – 0:35** | **M1: Project & DB Setup** | Initialize Next.js + Tailwind + Zod + Supabase client; apply core SQL migrations, RLS policies, and seed data (`1 org`, `2 services`, `2 counters`, `1 admin/staff`). | Supabase project ready | `npm run dev` boots; seeded tables visible in Supabase |
| **0:35 – 1:25** | **M2: FlowSense Engine & API** | Implement pure TypeScript FlowSense module (`selectNextToken`, `calculateWaitEstimate`, `explainDecision`) + unit tests; build API route handlers for session, public check-in, staff actions (`call-next`, `transition`). | M1 | All FlowSense unit tests pass (priority, aging, emergency, EWMA) |
| **1:25 – 2:15** | **M3: Visitor & Public Display UI** | Build `/q/[orgSlug]` (QR entry), `/track/[tokenId]` (live status + Smart Return Window), `/display/[orgSlug]` (TV board), and QR generator view using locked Stitch tokens (`#FAF8F5` / `#183B2B`). | M2 | Visitor can create token via QR URL and see live status |
| **2:15 – 3:10** | **M4: Staff Auth & Dashboard** | Build `/login` and `/staff` dashboard (counter selector, manual walk-in creation, Call Next with FlowSense explanation, Complete/Skip/Recall, emergency flag). | M2, M3 | Staff calls next token -> Display & Tracker update in real time |
| **3:10 – 3:45** | **M5: Hardening & Deploy** | Add Zod error boundaries, offline/reconnect banner, basic rate limiting, RLS verification check, production build, and Vercel deploy. | M3, M4 | `npm run build` succeeds; deployed URL passes full acceptance walkthrough |

---

## 4. MVP Completion Criteria

The MVP is considered **DONE** only when all of the following pass on the deployed environment:
1. A visitor on a mobile browser scans/opens `/q/[orgSlug]`, generates a token, and sees live wait estimation on `/track/[tokenId]`.
2. Staff logs into `/staff`, creates a manual walk-in token, and creates an emergency token.
3. Clicking **Call Next** selects the emergency token first, then balances priority and standard tokens according to FlowSense rules, displaying the exact explanation string.
4. `/display/[orgSlug]` and `/track/[tokenId]` reflect state changes within ~2 seconds without manual page refresh.
5. Unauthenticated requests to staff endpoints (`POST /api/staff/...`) return `401 Unauthorized`, and cross-organization access is blocked by RLS.

---

## 5. Phase 2 — Offline Resilience, Analytics & Governance (Post-MVP)

| Deliverable | Description |
| :--- | :--- |
| **Offline-First Queue Buffer** | IndexedDB persistence (`qflow_offline_db`) + Service Worker (`sw.js`) for issuing/completing tokens offline with `A-OFF-*` prefixes and deterministic sync reconciliation |
| **Queue Analytics Dashboard** | Daily/hourly throughput, average wait vs. predicted wait accuracy (MAE), abandonment/no-show rate, and counterfactual FIFO vs. FlowSense simulation metrics |
| **Announcements & Audio Callouts** | Live banner management (`announcements` table) and optional Web Speech / chime alerts on public display |
| **Admin Management UI** | Full CRUD for services, counters, staff invitations (`organization_members`), and priority/aging rule tuning |
| **Audit Log & Privacy Controls** | Read-only security audit viewer (`audit_logs`) and automated PII anonymization/retention cron job |

---

## 6. Phase 3 — Scale & Ecosystem Enhancements (Future)

- **Multi-Channel Notifications:** Opt-in SMS, WhatsApp Business API, and Web Push alerts when visitor is `N` positions away.
- **Self-Serve Multi-Tenant Onboarding:** Automated signup, custom subdomain/QR posters, and organization workflow templates (`Clinic`, `Temple`, `Public Office`, `Retail`).
- **Hardware Integration:** WebUSB / network thermal ticket printing (ESC/POS) and dedicated kiosk lock-down mode.
- **Multi-Language UI:** Configurable regional languages (e.g., English, Hindi, Marathi, Tamil) for low-literacy accessibility.
- **Transfer & Multi-Stage Routing:** Seamless handoff across departments (e.g., Registration -> Doctor -> Pharmacy) preserving queue fairness.
