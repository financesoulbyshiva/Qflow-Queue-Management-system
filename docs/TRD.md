# QFLOW — Technical Requirements Document (TRD)

> **Related Documents:** [System Architecture](./SYSTEM_ARCHITECTURE.md) | [Database Schema](./DATABASE_SCHEMA.md) | [Decisions Log](./DECISIONS.md) | [Security](./SECURITY.md)

---

## 1. Proposed Technical Architecture Summary

QFLOW follows a **serverless web-first architecture** centered on Next.js (App Router) and Supabase:

- **Client Tier:** Next.js App Router (React + TypeScript + Tailwind CSS) delivering mobile-first visitor flows, a responsive staff dashboard, and a high-contrast public display board.
- **Server / API Tier:** Next.js Route Handlers (Node.js runtime) enforcing Zod validation, rate limiting, FlowSense transactional state transitions, and sanitized public responses.
- **Data, Auth & Realtime Tier:** Supabase PostgreSQL with Row Level Security (RLS), Supabase Auth (JWT/cookie sessions for staff/admin), and Supabase Realtime Broadcast channels.
- **Offline Tier *(Phase 2 Target)*:** Browser IndexedDB local store + Service Worker background sync.

### Architectural Evaluation & Adjustments to Proposed Stack
During documentation review, the following technical adjustments are recommended over a naive client-direct Supabase setup:

| Proposed Element | Identified Gap / Risk | Required Technical Adjustment |
| :--- | :--- | :--- |
| Direct client Supabase inserts for visitors | Anonymous visitors would need `INSERT` RLS on `queue_tokens`, enabling spam and priority spoofing | Route public token creation and cancellation through Next.js Server Route Handlers with Zod validation and rate limiting ([ADR-002](./DECISIONS.md#adr-002-nextjs-server-route-handlers-for-public-token-mutations)) |
| Public Supabase `postgres_changes` | Exposing `SELECT` to `anon` for Realtime leaks optional PII (`visitor_name`, `visitor_phone`) | Broadcast sanitized non-PII payloads over Supabase Realtime Broadcast channels; keep `queue_tokens` RLS restricted to authenticated org members ([ADR-006](./DECISIONS.md#adr-006-sanitize-public-realtime-payloads-to-prevent-pii-leakage)) |
| Next.js Service Worker assumption | Next.js App Router does not ship a built-in Service Worker | Use a minimal custom `public/sw.js` or `@serwist/next` in Phase 2 rather than blocking the `<4h` MVP |
| Framer Motion on budget devices | Heavy animations degrade low-end Android phones and kiosks | Keep `framer-motion` minimal (e.g., list reorder/token pulse on display) and honor `prefers-reduced-motion` |
| Atomic "Call Next" concurrency | Two counters clicking "Call Next" simultaneously could pick the same token | Execute FlowSense selection + token claim inside a PostgreSQL transaction (`SELECT ... FOR UPDATE SKIP LOCKED` or atomic RPC) |

---

## 2. Frontend Requirements

- **Framework:** Next.js (App Router), React 18/19, TypeScript (`strict: true`).
- **Styling & Icons:** Tailwind CSS configured with exact Google Stitch color, font (`Manrope`, `Inter`, `Geist Mono`), spacing, and radius tokens ([UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md)); `lucide-react` icons mapped to Stitch semantics ([ADR-009](./DECISIONS.md#adr-009-adopt-google-stitch-design-tokens-and-reconcile-icon-library)).
- **Motion:** `framer-motion` used selectively for non-blocking visual transitions; fallback to CSS transitions when `prefers-reduced-motion: reduce` is active.
- **Client Validation:** Zod schemas shared between frontend forms and backend API handlers.
- **QR Generation:** Lightweight client/SVG QR generator (e.g., `qrcode.react` or `qrcode` SVG) so organizations can display or print their `/q/[orgSlug]` QR code without external API calls.

---

## 3. Backend Requirements

- **Runtime:** Next.js Route Handlers running on Node.js runtime (Vercel serverless functions).
- **Concurrency Safety:** Staff "Call Next" and sequential `token_number` generation must execute atomically in PostgreSQL (via RPC or database sequence/lock on `queue_sessions.current_sequence`) to eliminate race conditions across multiple counters.
- **Validation:** Every API payload and query parameter validated with Zod before database access.
- **Error Handling:** Standardized JSON error envelope (`{ error: { code, message, details? } }`).

---

## 4. Database Technology

- **Engine:** PostgreSQL (managed by Supabase).
- **Isolation:** Multi-tenant isolation enforced via `organization_id` foreign keys and PostgreSQL Row Level Security (RLS) policies on all tenant-scoped tables.
- **Migrations:** Version-controlled SQL migration files under `supabase/migrations/` (planned).
- **Core Schema:** 11 tables documented in [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md).

---

## 5. Realtime Requirements

- **Transport:** Supabase Realtime (WebSockets) with automatic reconnect + state re-fetch fallback on `visibilitychange` or reconnect.
- **Channels:**
  - `org:{orgId}:display` — Sanitized public broadcast of currently serving tokens, recently called token, and active announcements.
  - `token:{tokenId}` — Sanitized status/position/wait-time update pings for individual visitor trackers.
  - `org:{orgId}:staff` — Authenticated channel for staff dashboard synchronization across multiple counters.
- **Fallback:** If WebSocket connectivity drops (common on restricted hospital/public Wi-Fi), clients fall back to polling sanitized `GET` endpoints every 10–15 seconds until WebSocket recovers.

---

## 6. Authentication Requirements

- **Staff & Admin Auth:** Supabase Auth (Email + Password for MVP; Magic Link/OTP optional later) using `@supabase/ssr` HTTP-only cookies for Next.js App Router server-side session verification.
- **Visitor Access:** Passwordless, zero-login capability URL (`/track/[tokenId]`) with UUID v4 token identifier ([ADR-005](./DECISIONS.md#adr-005-public-token-tracking-without-visitor-login-via-capability-url)).
- **Authorization:** Role verified against `organization_members` (`owner`, `admin`, `staff`, `viewer`) on every staff/admin request.

---

## 7. Offline Architecture *(Target Design — Implemented in Phase 2)*

- **Phase 1 (MVP):** Online-first with resilient UX:
  - Detect `navigator.onLine` + failed heartbeats and show non-intrusive offline/reconnecting banner.
  - Persist visitor's active `tokenId` in `localStorage` so accidental tab closes recover the tracker URL.
- **Phase 2 (Full Offline-First):**
  - **Service Worker:** App shell caching for `/staff` and `/q/*`.
  - **IndexedDB (`qflow_offline_db`):** Stores cached active session snapshot (`services`, `counters`, `tokens`) and an append-only `pending_mutations` outbox (`idempotency_key`, `operation`, `payload`, `client_timestamp`).
  - **Offline Token Issuance:** Staff devices generate temporary `OFF-<deviceShort>-<seq>` tokens locally using local FlowSense ordering.
  - **Sync Engine:** Replays `pending_mutations` FIFO upon reconnect to `/api/staff/sync`, resolving sequence numbers server-side while preserving original `check_in_at` timestamps.

---

## 8. Hardware Integration Boundaries

- **MVP Boundary:** Zero specialized hardware required. Runs on any smartphone, staff laptop/tablet, and HDMI-connected TV or tablet with a modern web browser.
- **Future Boundaries (Phase 3):** Optional thermal receipt printing via browser print CSS or WebUSB ESC/POS; optional external audio speakers connected to the display device. Direct GPIO/serial buzzer control is out of scope for browser web apps without a local bridge agent.

---

## 9. Performance Requirements

| Metric | Target | Notes |
| :--- | :--- | :--- |
| Initial JS Bundle (Public QR Check-In) | `< 150 KB` gzipped target | Fast load on 3G / congested venue networks |
| API Response (Token Create / Call Next) | `< 500 ms` server processing (p95 target) | Single transactional DB round-trip |
| Realtime Update Propagation | `< 2 s` end-to-end | From staff click to public display update |
| FlowSense Selection Computation | `< 5 ms` | Deterministic in-memory / SQL ranking over active session tokens |

*(Note: Targets above are engineering design goals to be benchmarked once implemented; no observed runtime measurements exist yet.)*

---

## 10. Compatibility Requirements

- **Mobile Browsers:** Chrome for Android (v110+), Safari on iOS (v15+) — viewport widths `360px` to `430px`.
- **Staff Desktop/Tablet:** Chrome, Edge, Firefox, Safari (latest 2 major versions) — `768px` to `1440px+`.
- **Public Display:** Smart TV browsers, Android TV boxes, or Chromium kiosk browsers at `1280x720` and `1920x1080` landscape (plus portrait tablet support).

---

## 11. Technical Constraints & Integration Requirements

- **Serverless Statelessness:** Next.js Route Handlers on Vercel cannot hold in-memory queue state or in-memory rate limiters reliably across cold starts; all authoritative state resides in Supabase PostgreSQL.
- **External Integrations (MVP):** None beyond Supabase (DB/Auth/Realtime) and Vercel hosting.
- **External Integrations (Phase 2/3):** Rate-limit store (Upstash Redis or Postgres table — `OPEN-004`), SMS/WhatsApp provider (e.g., Twilio/Meta Cloud API — deferred), Web Push VAPID keys (deferred).
