# QFLOW — System Architecture

> **Related Documents:** [TRD](./TRD.md) | [Database Schema](./DATABASE_SCHEMA.md) | [API Specification](./API_SPECIFICATION.md) | [FlowSense Queue Engine](./QUEUE_ENGINE.md) | [Security](./SECURITY.md)

---

## 1. High-Level Architecture

QFLOW uses a **modular serverless architecture** where Next.js serves both the responsive React UI and trusted server-side Route Handlers, while Supabase provides managed PostgreSQL, Authentication, and Realtime WebSocket Broadcasts.

```mermaid
flowchart TD
    Visitor["Visitor Browser (QR / Tracker)"]
    Display["Public Display Screen (TV / Kiosk)"]
    Staff["Staff & Admin Browser (Dashboard)"]

    subgraph NextJS["Next.js App Router (Vercel)"]
        UI["SSR & Client Pages (/q, /track, /display, /staff)"]
        PublicAPI["Public Route Handlers (/api/public/*)"]
        StaffAPI["Authenticated Route Handlers (/api/staff/*, /api/admin/*)"]
        FlowSense["FlowSense Engine (Deterministic Scheduler & EWMA)"]
    end

    subgraph Supabase["Supabase Platform"]
        Auth["Supabase Auth (JWT / Session Cookies)"]
        DB["PostgreSQL + Row Level Security (RLS)"]
        RT["Supabase Realtime (Broadcast Channels)"]
    end

    OfflineStore["IndexedDB + Service Worker (Phase 2)"]

    Visitor -->|HTTPS| UI
    Display -->|HTTPS| UI
    Staff -->|HTTPS| UI

    Visitor -->|POST check-in / cancel| PublicAPI
    Staff -->|POST call-next / walk-in / transition| StaffAPI
    Staff -.->|Phase 2 local outbox| OfflineStore
    OfflineStore -.->|Sync replay| StaffAPI

    PublicAPI --> FlowSense
    StaffAPI --> FlowSense
    StaffAPI --> Auth
    PublicAPI --> DB
    StaffAPI --> DB
    PublicAPI -->|Sanitized ping| RT
    StaffAPI -->|Sanitized ping| RT

    RT -->|WebSocket live updates| Display
    RT -->|WebSocket live updates| Visitor
    RT -->|WebSocket multi-counter sync| Staff
```

---

## 2. Frontend Architecture

- **Route Groups:**
  - **Public Visitor Routes:** `/q/[orgSlug]` (QR check-in), `/track/[tokenId]` (live capability tracker). Minimal JS footprint, zero auth required.
  - **Public Display Route:** `/display/[orgSlug]` (read-only TV/tablet board). Subscribes to `org:{orgId}:display` Broadcast channel and falls back to periodic polling if WebSockets drop.
  - **Staff & Admin Routes:** `/login`, `/staff` (multi-counter desk), `/admin` (session/service/counter config — Phase 2 full CRUD). Protected by Next.js middleware + server-side membership checks.
- **State & Data Synchronization:**
  - Server-fetched initial state on page load to eliminate blank loading waterfalls.
  - Live updates driven by Supabase Realtime Broadcast events triggering lightweight state updates or sanitized re-fetches.
  - Visitor active `tokenId` persisted in `localStorage` under `qflow:active_token:<orgSlug>` so accidental refreshes recover the tracking screen.

---

## 3. Backend Architecture

- **Next.js Route Handlers (Node.js runtime):**
  - **Public Boundary (`/api/public/*`):** Validates input with Zod, enforces IP/org rate limiting, uses server-side Supabase client (`service_role` strictly encapsulated on server) to insert `waiting` tokens without granting `anon` direct table write access ([ADR-002](./DECISIONS.md#adr-002-nextjs-server-route-handlers-for-public-token-mutations)).
  - **Staff/Admin Boundary (`/api/staff/*`, `/api/admin/*`):** Extracts authenticated user via `@supabase/ssr` cookie session, verifies active `organization_members` role, executes FlowSense selection inside an atomic PostgreSQL transaction, logs `service_events` (and `audit_logs` where applicable), and emits sanitized Realtime broadcasts.
- **FlowSense Module (`src/lib/flowsense/`):** Pure, side-effect-free TypeScript functions (`selectNextToken`, `computeWaitEstimate`, `computeQueuePressure`, `updateEwmaDuration`) shared by backend handlers and unit tests.

---

## 4. Database Architecture

PostgreSQL (managed by Supabase) acts as the **single source of truth**:
- **Tenant Isolation:** Every business entity carries `organization_id` and enforces Row Level Security (RLS).
- **Concurrency Control:** Atomic sequence numbering (`queue_sessions.current_sequence`) and atomic counter-token assignment (`FOR UPDATE SKIP LOCKED` inside an RPC/transaction) guarantee two counters never claim the same token ([NFR-005](./SRS.md#3-non-functional-requirements)).
- **Domain vs. Security Logs:** `service_events` records immutable queue transitions (powering EWMA and explanations); `audit_logs` records administrative/RBAC/privacy events.

See [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) for the complete ERD and table definitions.

---

## 5. Realtime Communication Flow

To prevent visitor PII exposure ([ADR-006](./DECISIONS.md#adr-006-sanitize-public-realtime-payloads-to-prevent-pii-leakage)), public clients **do not** subscribe directly to `postgres_changes` on `queue_tokens`.

```mermaid
sequenceDiagram
    participant S as Staff Dashboard
    participant API as Next.js /api/staff/call-next
    participant DB as Supabase PostgreSQL
    participant RT as Supabase Realtime Broadcast
    participant D as Public Display / Tracker

    S->>API: POST /api/staff/call-next (counterId)
    API->>DB: Verify staff session & org membership
    API->>DB: BEGIN TX -> Run FlowSense selection -> Lock & update token to "called"
    DB-->>API: Assigned token + scheduling_explanation + updated EWT
    API->>RT: Broadcast sanitized payload to org:{orgId}:display & token:{tokenId}
    API-->>S: 200 OK (Token details + FlowSense explanation)
    RT-->>D: Push sanitized update (token_number, counter_name, status, wait_min)
```

---

## 6. Offline Architecture & Synchronization *(Target Design — Phase 2)*

> **MVP Scope Note:** In the `<4h` MVP, clients detect offline state and display a non-blocking reconnect banner, re-fetching authoritative state when online. Full offline write-buffering below is scoped for **Phase 2** ([ADR-003](./DECISIONS.md#adr-003-defer-full-indexeddb-offline-write-sync-to-phase-2)).

### Phase 2 Offline & Sync Flow
```mermaid
flowchart LR
    Action["Staff Action (Issue Token / Complete / Skip)"] --> NetCheck{"Is Online?"}
    NetCheck -->|Yes| ServerAPI["POST /api/staff/..."]
    NetCheck -->|No| IDB["IndexedDB Outbox (pending_mutations)"]
    IDB --> LocalView["Update Local Snapshot (OFF-dev-seq label)"]
    LocalView -->|Connectivity Restored| SyncWorker["Sync Engine -> POST /api/staff/sync"]
    SyncWorker --> Reconcile["Server Idempotency Check (client_offline_id)"]
    Reconcile --> AssignSeq["Assign Final Server Sequence + Preserve check_in_at"]
    AssignSeq --> ClearOutbox["Clear Synced Outbox Items & Refresh Snapshot"]
```

### Synchronization Rules (Phase 2)
1. **Idempotency:** Every offline mutation carries a UUID `client_offline_id`. Replaying the same batch twice never creates duplicate tokens.
2. **Collision-Free Labels:** Offline tokens receive `OFF-<deviceShort>-<seq>` display numbers locally ([ADR-008](./DECISIONS.md#adr-008-offline-token-numbering-prefix-to-avoid-sync-collisions)) and retain their original `check_in_at` timestamp for fair FlowSense aging upon sync.
3. **Conflict Resolution:** Server state wins if a token was already closed/completed by another online device; conflicts are flagged in the staff sync log rather than silently dropped.

---

## 7. Component Responsibilities & System Boundaries

| Component | Owns | Does NOT Own |
| :--- | :--- | :--- |
| **Visitor UI (`/q`, `/track`)** | Service selection, client form UX, `localStorage` token recovery, Realtime subscription | Priority assignment, sequence generation, direct DB writes |
| **Staff UI (`/staff`)** | Counter status, manual entry form, triggering Call Next/Complete/Skip, viewing explanations | Direct calculation of authoritative DB sequence numbers |
| **Next.js API Layer** | Input validation (Zod), auth/role enforcement, rate limiting, atomic FlowSense invocation, broadcast dispatch | Long-term in-memory state (stateless serverless functions) |
| **FlowSense Engine** | Deterministic token ranking, starvation prevention, EWMA wait prediction, explanation text | Network I/O, DB connections, auth checks |
| **Supabase PostgreSQL** | Persistent state, ACID transactions, RLS tenant isolation, domain/audit logs | UI formatting, client-side caching |
| **Supabase Realtime** | Ephemeral WebSocket fan-out of sanitized state updates | Persistent message queuing or authoritative storage |
