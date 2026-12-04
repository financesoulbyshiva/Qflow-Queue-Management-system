# QFLOW — Software Requirements Specification (SRS)

> **Related Documents:** [PRD](./PRD.md) | [API Specification](./API_SPECIFICATION.md) | [Database Schema](./DATABASE_SCHEMA.md) | [Testing Strategy](./TESTING.md)

---

## 1. System Overview

QFLOW is a multi-tenant web software system composed of four logical interfaces:
1. **Public Visitor Portal (`/q/[orgSlug]`, `/track/[tokenId]`):** Zero-login QR check-in and live token status tracking.
2. **Live Public Display (`/display/[orgSlug]`):** Read-only waiting-room board displaying active counters, currently serving tokens, upcoming tokens, and announcements.
3. **Staff & Admin Workspace (`/staff`, `/admin`):** Authenticated multi-counter queue operations, manual token creation, FlowSense scheduling controls, and configuration.
4. **Backend API & FlowSense Engine:** Server-side REST endpoints, Zod validation, transactional PostgreSQL persistence, and Realtime event broadcasting.

---

## 2. Functional Requirements

> **Scope Tag Legend:** `[MVP]` = Phase 1 (`<4h` build) | `[Phase 2]` = Post-MVP Hardening | `[Phase 3]` = Future Enhancement

### 2.1 Visitor Queue Registration & Tracking
| ID | Requirement | Scope |
| :--- | :--- | :--- |
| **FR-001** | Visitor can generate a queue token via QR code or direct URL (`/q/[orgSlug]`) for an active service without creating an account. | `[MVP]` |
| **FR-002** | System prevents duplicate accidental double-submission on the check-in form and stores the active `tokenId` locally for easy page recovery. | `[MVP]` |
| **FR-003** | Visitor can view live token status, assigned counter (when called/serving), approximate position ahead, and FlowSense estimated wait time at `/track/[tokenId]`. | `[MVP]` |
| **FR-004** | Visitor can voluntarily cancel their own `waiting` token from `/track/[tokenId]`, freeing capacity in the queue. | `[MVP]` |
| **FR-005** | Visitor can opt into browser/external notifications when their turn is within `N` positions ahead. | `[Phase 2/3]` |

### 2.2 Staff Operations & Multi-Counter Control
| ID | Requirement | Scope |
| :--- | :--- | :--- |
| **FR-006** | Authenticated staff can generate a manual walk-in token (`entry_channel = walk_in_staff`) for visitors without smartphones. | `[MVP]` |
| **FR-007** | Authenticated staff can open, pause, or close their assigned counter and select which active services the counter handles. | `[MVP]` |
| **FR-008** | Authenticated staff can click **Call Next** to invoke FlowSense, atomically assigning the next eligible `waiting` token to their counter (`status = called`). | `[MVP]` |
| **FR-009** | System displays a deterministic, human-readable **Scheduling Explanation** alongside every FlowSense-selected token. | `[MVP]` |
| **FR-010** | Staff can transition a `called` token to `serving` (recording `serving_started_at`), `recall` (re-alerting display without losing turn), or `no_show` / `skipped`. | `[MVP]` |
| **FR-011** | Staff can mark a `serving` token as `completed` (recording `completed_at` and updating FlowSense EWMA service duration). | `[MVP]` |
| **FR-012** | Authorized staff/admin can create or escalate a token to `priority_class = emergency` with a mandatory reason logged in `service_events`. | `[MVP]` |
| **FR-013** | Authorized staff can transfer a `waiting` or `called` token to another service within the same organization. | `[Phase 2]` |

### 2.3 FlowSense Queue Intelligence
| ID | Requirement | Scope |
| :--- | :--- | :--- |
| **FR-014** | FlowSense ranks waiting tokens deterministically using priority class (`emergency` > `priority` > `standard`), linear wait aging, and tie-breakers (`check_in_at`, `sequence_number`). | `[MVP]` |
| **FR-015** | FlowSense enforces starvation prevention by promoting `standard` tokens exceeding `aging_threshold_minutes` or when `consecutive_priority_cap` is reached. | `[MVP]` |
| **FR-016** | FlowSense computes dynamic wait-time predictions using EWMA over valid observed service durations, active counter count, and current queue depth, falling back to `default_service_minutes` on cold start. | `[MVP]` |
| **FR-017** | FlowSense calculates and surfaces a Queue Pressure indicator (`Low`, `Moderate`, `High`) for staff and display views. | `[MVP]` |
| **FR-018** | System provides historical analytics comparing FlowSense scheduling metrics against simulated FIFO order. | `[Phase 2]` |

### 2.4 Public Display & Organization Management
| ID | Requirement | Scope |
| :--- | :--- | :--- |
| **FR-019** | Live public display (`/display/[orgSlug]`) shows currently `called`/`serving` tokens per counter and upcoming `waiting` tokens without displaying visitor phone numbers or full PII. | `[MVP]` |
| **FR-020** | Admin/Owner can open and close daily `queue_sessions`, resetting sequential token numbering cleanly per session. | `[MVP]` |
| **FR-021** | Admin/Owner can create and configure `services` (prefix, default duration, aging threshold, capacity) and `counters` via Admin UI. | `[Phase 2]` *(Seeded/SQL in MVP)* |
| **FR-022** | Admin/Owner can publish, schedule, and deactivate public `announcements` shown on `/display/[orgSlug]`. | `[Phase 2]` |

### 2.5 Offline Operation, Sync & Governance
| ID | Requirement | Scope |
| :--- | :--- | :--- |
| **FR-023** | UI displays an explicit connection-status indicator and automatically re-syncs queue state when connectivity resumes. | `[MVP]` |
| **FR-024** | Staff devices can issue and advance tokens offline using IndexedDB with `OFF-*` temporary prefixes and synchronize conflict-free upon reconnection. | `[Phase 2]` |
| **FR-025** | System records security-sensitive administrative/RBAC actions in `audit_logs` separately from domain `service_events`. | `[Phase 2]` *(Schema ready in MVP)* |

---

## 3. Non-Functional Requirements

| ID | Category | Requirement | Verification |
| :--- | :--- | :--- | :--- |
| **NFR-001** | Responsiveness | Visitor check-in and tracking interfaces must function cleanly on mobile viewports (`>= 360px` width) with touch targets `>= 44x44px`. | Responsive UI testing |
| **NFR-002** | Multi-Tenancy | Organization data must remain strictly isolated; no user of Org A can read or mutate Org B's data. | RLS & API auth tests |
| **NFR-003** | Privacy | Public APIs, public displays, and Realtime broadcast payloads must never expose visitor `visitor_phone` or private staff emails. | API & payload inspection |
| **NFR-004** | Determinism | Given identical queue snapshots and parameters, FlowSense must return the exact same next token, score, and explanation 100% of the time. | Deterministic unit tests |
| **NFR-005** | Concurrency | Simultaneous "Call Next" requests across counters must never assign the same token to two counters. | Concurrent DB transaction test |
| **NFR-006** | Accessibility | Public display and visitor interfaces must meet WCAG 2.1 AA contrast ratios (`>= 4.5:1` body, `>= 3:1` large text) and keyboard navigability. | Accessibility audit |
| **NFR-007** | Reliability | Public tracker and display views must recover automatically from transient WebSocket disconnects via reconnect + API re-fetch. | Network throttle/drop test |
| **NFR-008** | Performance | FlowSense evaluation for up to 500 active waiting tokens must complete in `< 10ms`. | Unit benchmark |
| **NFR-009** | Input Safety | All API request bodies and query parameters must be validated server-side with Zod before touching PostgreSQL. | Negative API validation tests |
| **NFR-010** | Maintainability | All environment secrets (`SUPABASE_SERVICE_ROLE_KEY`) must reside strictly on the server and never be bundled into client JS. | Build/bundle inspection |

---

## 4. External Interfaces

- **User Interfaces:** Next.js responsive web routes (`/q/[orgSlug]`, `/track/[tokenId]`, `/display/[orgSlug]`, `/login`, `/staff`, `/admin`). See [UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md).
- **API & Realtime Interfaces:** JSON over HTTPS (`/api/public/*`, `/api/staff/*`, `/api/admin/*`) and Supabase Realtime WebSocket Broadcast channels. See [API_SPECIFICATION.md](./API_SPECIFICATION.md).
- **Database Interface:** Supabase PostgreSQL over TLS (`@supabase/supabase-js` / `@supabase/ssr`).

---

## 5. System Constraints & Error Handling

- **Constraints:** `< 4h` MVP timeline; browser-only execution (no native drivers); serverless stateless API layer; strict adherence to Stitch editorial tokens (`#FAF8F5` / `#183B2B`).
- **Error Handling Standard:**
  - `400 BAD_REQUEST` / `422 VALIDATION_ERROR`: Returned with field-level Zod issues.
  - `401 UNAUTHORIZED` / `403 FORBIDDEN`: Returned for missing session or cross-tenant/insufficient role access.
  - `409 CONFLICT`: Returned on invalid token state transitions (e.g., completing an already cancelled token) or concurrent claim collision.
  - `429 RATE_LIMITED`: Returned when public token creation exceeds per-IP/org threshold.
  - `503 SERVICE_UNAVAILABLE`: Triggers client offline/retry banner without crashing UI.

---

## 6. Acceptance Conditions & Requirement Traceability Matrix

| Requirement Range | Architecture Component | Primary Test Suite |
| :--- | :--- | :--- |
| `FR-001` – `FR-005` | Public API Routes + `/q/*`, `/track/*` | Public Check-In Integration & E2E Tests |
| `FR-006` – `FR-013` | Staff API Routes + Atomic Claim RPC + `/staff` | Staff Workflow & Concurrency Tests |
| `FR-014` – `FR-018` | `src/lib/flowsense/` Pure Engine | FlowSense Deterministic Unit & Simulation Suite |
| `FR-019` – `FR-022` | Realtime Broadcast + `/display/*` + Session API | Realtime Propagation & Display E2E Tests |
| `FR-023` – `FR-024` | Connection Monitor + Phase 2 IndexedDB/SW | Offline & Sync Reconciliation Tests |
| `FR-025`, `NFR-002`–`003`, `NFR-009`–`010` | Supabase RLS + Zod + Audit Logger | Security, RLS Isolation & Negative API Tests |
