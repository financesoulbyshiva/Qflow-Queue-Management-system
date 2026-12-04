# QFLOW — Architecture & Product Decisions Log (ADR)

> **Related Documents:** [System Architecture](./SYSTEM_ARCHITECTURE.md) | [Database Schema](./DATABASE_SCHEMA.md) | [UI/UX Specification](./UI_UX_SPECIFICATION.md) | [Development Roadmap](./DEVELOPMENT_ROADMAP.md)

This log records key architectural, technical, and product decisions for QFLOW, along with unresolved questions that must be settled before or during implementation.

---

## Decision Summary

| ID | Title | Status | Target Phase |
| :--- | :--- | :--- | :--- |
| [ADR-001](#adr-001-deterministic-flowsense-engine-instead-of-mlai) | Deterministic FlowSense Engine instead of ML/AI | **Accepted** | MVP |
| [ADR-002](#adr-002-nextjs-server-route-handlers-for-public-token-mutations) | Next.js Server Route Handlers for Public Token Mutations | **Proposed** | MVP |
| [ADR-003](#adr-003-defer-full-indexeddb-offline-write-sync-to-phase-2) | Defer Full IndexedDB Offline Write-Sync to Phase 2 | **Proposed** | MVP vs. Phase 2 |
| [ADR-004](#adr-004-eleven-core-tables-with-counters-to-services-mapping-strategy) | Eleven Core Tables & Counter-to-Service Mapping Strategy | **Proposed** | MVP |
| [ADR-005](#adr-005-public-token-tracking-without-visitor-login-via-capability-url) | Public Token Tracking Without Visitor Login via Capability URL | **Proposed** | MVP |
| [ADR-006](#adr-006-sanitize-public-realtime-payloads-to-prevent-pii-leakage) | Sanitize Public Realtime Payloads to Prevent PII Leakage | **Proposed** | MVP |
| [ADR-007](#adr-007-google-stitch-as-visual-source-of-truth) | Google Stitch as Visual Source of Truth | **Accepted** | MVP |
| [ADR-008](#adr-008-offline-token-numbering-prefix-to-avoid-sync-collisions) | Offline Token Numbering Prefix to Avoid Sync Collisions | **Proposed** | Phase 2 |
| [ADR-009](#adr-009-adopt-google-stitch-design-tokens-and-reconcile-icon-library) | Adopt Google Stitch Design Tokens & Use `lucide-react` | **Accepted** | MVP |

---

## Architecture Decision Records

### ADR-001: Deterministic FlowSense Engine instead of ML/AI
- **Date:** 2026-12-04
- **Status:** Accepted
- **Context:** QFLOW requires dynamic wait-time estimation, priority scheduling, and fairness protection across diverse small organizations with little or no historical training data.
- **Decision:** Implement FlowSense v1 using deterministic priority scoring, hard starvation-prevention thresholds, consecutive-priority caps, and an Exponentially Weighted Moving Average (EWMA) over recent observed service durations. In the UI, surface **CrowdSense** (Queue Pressure panel) and **FairFlow** (Priority Fairness summary) as views powered by this same FlowSense engine.
- **Alternatives:**
  1. Strict FIFO queue (fails urgent/priority cases and offers poor wait estimation).
  2. Cloud-hosted ML regression model (requires training pipelines, high cost, cold-start failure, and opaque explanations).
- **Reasoning:** Deterministic rules require zero training datasets, run in sub-millisecond time in TypeScript/SQL, are 100% unit-testable, and generate exact human-readable explanations for staff.
- **Consequences:** Documentation and UI must explicitly avoid claiming AI/ML; future ML models can later sit behind the same `FlowSense` interface if desired.

### ADR-002: Next.js Server Route Handlers for Public Token Mutations
- **Date:** 2026-12-04
- **Status:** Proposed
- **Context:** Visitors must create queue tokens via QR scan without logging into Supabase Auth. Allowing direct anonymous browser `INSERT`s into `queue_tokens` via the Supabase anon key creates abuse and integrity risks (spoofing `priority_class`, bypassing capacity limits, or spamming rows).
- **Decision:** Route public visitor actions (`POST /api/public/tokens`, `POST /api/public/tokens/[id]/cancel`) through Next.js server Route Handlers using Zod validation, capacity checks, and rate limiting before writing via server-side Supabase client.
- **Alternatives:**
  1. Open Supabase RLS `INSERT` policy for `anon` role.
  2. PostgreSQL `SECURITY DEFINER` RPC exposed directly to `anon`.
- **Reasoning:** Next.js Route Handlers centralize Zod validation, IP/session throttling, and clean HTTP error codes without exposing table write permissions to unauthenticated clients.
- **Consequences:** Public token creation requires Next.js server reachability (covered by offline fallback in Phase 2).

### ADR-003: Defer Full IndexedDB Offline Write-Sync to Phase 2
- **Date:** 2026-12-04
- **Status:** Proposed
- **Context:** Full offline-first local queue operation with IndexedDB, Service Workers, conflict resolution, and sequence reconciliation is technically complex, while the initial MVP has a strict `< 4 hour` build budget.
- **Decision:** Design the complete offline-first architecture in [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) and include `client_offline_id` / `sync_status` fields in `queue_tokens`, but scope MVP to resilient online operation (connection status indicator, automatic Realtime reconnect, safe retry) and schedule full IndexedDB write-buffering + Service Worker precaching for Phase 2.
- **Alternatives:** Attempt full offline-first CRDT/sync engine inside the 4-hour MVP.
- **Reasoning:** Attempting bidirectional offline sync in under 4 hours risks an unstable core product and unfinished MVP workflows.
- **Consequences:** MVP requires intermittent-or-active internet to issue/advance tokens; Phase 2 plugs into the already-prepared schema fields.

### ADR-004: Eleven Core Tables & Counter-to-Service Mapping Strategy
- **Date:** 2026-12-04
- **Status:** Proposed
- **Context:** The proposed entity list contains 11 tables (`organizations`, `profiles`, `organization_members`, `counters`, `services`, `queue_sessions`, `queue_tokens`, `service_events`, `announcements`, `notification_preferences`, `audit_logs`). Multi-counter venues need counters mapped to one or more services without introducing unnecessary join tables.
- **Decision:** Keep the schema strictly to the 11 core tables by adding `supported_service_ids uuid[]` (empty/null = serves all active org services) on `counters` instead of creating a 12th `counter_services` junction table. Separate `service_events` (domain queue lifecycle for FlowSense/analytics) from `audit_logs` (security/RBAC/admin trail).
- **Alternatives:** Add a `counter_services` M:N join table, or restrict each counter to a single `service_id` FK.
- **Reasoning:** `supported_service_ids uuid[]` supports both single-service and multi-service counters while honoring the 11-table footprint and avoiding duplicate configuration.
- **Consequences:** Application/Zod validation must verify that UUIDs in `supported_service_ids` belong to the same `organization_id` (since Postgres array elements cannot have standard FK constraints).

### ADR-005: Public Token Tracking Without Visitor Login via Capability URL
- **Date:** 2026-12-04
- **Status:** Proposed
- **Context:** Visitors with low digital literacy cannot be forced to register accounts to view their token status. However, sequential numeric IDs or predictable `token_number` URLs would allow enumeration of other visitors' status.
- **Decision:** Each `queue_tokens` row has an unguessable UUID `id` returned to the visitor's browser upon QR check-in and stored in `localStorage` for convenience. The tracking page (`/track/[tokenId]`) queries a sanitized server endpoint returning only non-PII fields.
- **Alternatives:** Require OTP SMS verification for every visitor (adds SMS cost, friction, and latency).
- **Reasoning:** Capability UUID URLs provide instant zero-login access while preventing trivial sequential enumeration.
- **Consequences:** Anyone possessing the exact UUID link can view that token's non-PII queue status (`token_number`, `status`, `estimated_wait_seconds`, `counter_name`).

### ADR-006: Sanitize Public Realtime Payloads to Prevent PII Leakage
- **Date:** 2026-12-04
- **Status:** Proposed
- **Context:** Supabase Realtime `postgres_changes` broadcasts row columns to subscribed clients if `anon` has `SELECT` access. `queue_tokens` may contain optional `visitor_name` or `visitor_phone`.
- **Decision:** Do **not** grant `anon` direct `SELECT` on `queue_tokens`. Instead, public displays (`/display/[orgSlug]`) and public trackers (`/track/[tokenId]`) subscribe to sanitized Supabase Realtime Broadcast channels (emitted by server route handlers with non-PII payloads: `token_number`, `status`, `counter_name`, `service_id`, `estimated_wait_seconds`) or re-fetch sanitized public API endpoints upon broadcast signals.
- **Alternatives:** Grant `anon` `SELECT` on `queue_tokens` (exposes visitor PII to anyone querying Supabase REST API).
- **Reasoning:** Protects visitor privacy and satisfies strict tenant/PII isolation under [SECURITY.md](./SECURITY.md).
- **Consequences:** Server handlers emit a `queue:changed` / `token:updated` broadcast so public views stay live without exposing raw table access.

### ADR-007: Google Stitch as Visual Source of Truth
- **Date:** 2026-12-04
- **Status:** Accepted
- **Context:** Exact UI layouts, colors, typography, and component rules are defined in the Google Stitch bundle (`qflow_design_system.md` + prototypes `01`, `01b`, `02`–`10`).
- **Decision:** Align [UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md) strictly to the complete Stitch design system and strip all prototype demo badges/debug switchers during Next.js implementation.
- **Alternatives:** Invent arbitrary Tailwind palettes and screen layouts in docs.
- **Reasoning:** Ensures engineering implementation matches the approved editorial design system verbatim without "AI-slop" prototype clutter.
- **Consequences:** All design tokens (`#FAF8F5`, `#183B2B`, `Manrope`/`Inter`/`Geist Mono`) and screens `01`–`10` are locked for implementation.

### ADR-008: Offline Token Numbering Prefix to Avoid Sync Collisions
- **Date:** 2026-12-04
- **Status:** Proposed (Phase 2)
- **Context:** When two devices operate offline simultaneously, sequential `token_number` generation (e.g., `A-012`) will collide upon reconnection.
- **Decision:** When offline local mode is active (Phase 2), assign tokens a UUID `id`, a `client_offline_id`, and a device-scoped display label (e.g., `A-OFF-<deviceShort>-<seq>`). Upon sync, the server preserves the client's `check_in_at` timestamp for fair FlowSense ordering while assigning a conflict-free server `sequence_number`.
- **Alternatives:** Pre-allocate numeric ranges per device (fails if a device exceeds its block or goes unused).
- **Reasoning:** Guarantees zero duplicate display numbers while preserving fair arrival ordering.
- **Consequences:** Staff and visitors must understand temporary offline token prefixes during Phase 2 offline outages.

### ADR-009: Adopt Google Stitch Design Tokens & Reconcile Icon Library
- **Date:** 2026-12-04
- **Status:** Accepted
- **Context:** The inspected Stitch prototypes define exact Tailwind colors, fonts (`Manrope`, `Inter`, `Geist Mono`), spacing, radii, and transitions, but use Google **Material Symbols Outlined** icons while the initial project tech direction proposed **Lucide** (`lucide-react`).
- **Decision:** Adopt all Stitch Tailwind color, typography, radius, spacing, and transition tokens verbatim in Next.js `tailwind.config` and use **`lucide-react`** inline SVG icons mapped 1:1 to each Stitch icon semantic (`OPEN-007` approved).
- **Alternatives:** Load Google Fonts Material Symbols CDN at runtime (fails when offline or on slow 3G unless self-hosted).
- **Reasoning:** `lucide-react` treeshakes into inline SVGs with zero network font dependency, ideal for offline-resilient low-bandwidth environments while preserving identical visual semantics.
- **Consequences:** All UI components use `lucide-react` exclusively without external icon font CDNs.

---

## Unresolved Questions (OPEN)

| ID | Question | Owner | Impact |
| :--- | :--- | :--- | :--- |
| **OPEN-001** | **Resolved (2026-12-04):** Full Stitch bundle (`qflow_design_system.md` + `01`–`10`) inspected; Screen `08` lower cards (`Connected Hardware`, `System Health`) documented in [UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md). | Product / Design | Resolved |
| **OPEN-002** | **Resolved (2026-12-04):** Use a seeded demo organization (`supabase/seed.sql`) for initial testing while implementing functional signup (Screen `10` Login + Sign Up + Forgot Password with optional organization creation). | Product / Lead Dev | Resolved |
| **OPEN-003** | **Visitor Phone & PII Retention Default:** Stitch Screen `03` shows optional mobile number + "automatically cleared after 24 hours", while Screen `08` offers `24 hours` or `7 days`. Confirm `24 hours` default retention and whether `visitor_phone` is stored in MVP. | Product / Security | Affects check-in form and PII cleanup job |
| **OPEN-004** | **Rate Limiting Backend:** Should production rate limiting use Upstash Redis or a lightweight PostgreSQL sliding-window table in Supabase to minimize external accounts? | Backend Architect | Affects deployment setup and cost |
| **OPEN-005** | **Audio / Text-to-Speech on Public Display:** Stitch Screen `08` includes a `Browser & Display Chime` toggle. Confirm whether Web Audio chime on `/display/[orgSlug]` is included in MVP or Phase 2 (requires browser user-gesture unlock). | Product / UI | Minor scope / TV kiosk UX |
| **OPEN-006** | **Resolved (2026-12-04):** Defer `Transfer Token` and `Supervisor PIN` functionality from Screen `09` to **Phase 2** to protect the `< 4 hour` MVP scope. | Product / Queue Engine | Resolved |
| **OPEN-007** | **Resolved (2026-12-04):** Use **`lucide-react`** inline SVG icons mapped 1:1 to Stitch icon concepts (`ADR-009` Accepted). | Frontend Lead | Resolved |
| **OPEN-008** | **Resolved (2026-12-04):** Select **Screen `01b`** (`01b_qflow_india_enterprise_saas_landing`) as the primary `/` landing page design. | Product / Design | Resolved |
