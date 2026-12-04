# QFLOW — Testing Strategy & Verification Plan

> **Related Documents:** [SRS](./SRS.md) | [FlowSense Queue Engine](./QUEUE_ENGINE.md) | [Security](./SECURITY.md) | [Development Roadmap](./DEVELOPMENT_ROADMAP.md)

> **Status Notice:** No application code or test runner is installed yet. This document defines the **planned test strategy** and acceptance checks for MVP and Phase 2.

---

## 1. Testing Layers & Scope

| Layer | Planned Tooling | MVP vs. Phase 2 | Focus |
| :--- | :--- | :--- | :--- |
| **Unit Tests** | Vitest (or Jest) | **MVP (Critical)** | FlowSense deterministic scheduler, EWMA math, Zod schemas |
| **Integration / API Tests** | Vitest + Supertest / Next route invocation | **MVP (Smoke) / Phase 2 (Full)** | API validation, state transitions, auth/role enforcement |
| **Database & RLS Tests** | Supabase local / SQL test scripts | **MVP (Manual/SQL) / Phase 2 (Automated)** | Cross-tenant isolation, concurrent `call-next` locking |
| **End-to-End (E2E) Tests** | Playwright | **Phase 2** *(Manual walkthrough in `<4h` MVP)* | QR check-in -> Staff Call Next -> Display Realtime update |
| **Offline & Sync Tests** | Playwright offline emulation + unit tests | **Phase 2** | IndexedDB queueing, `OFF-*` labeling, idempotent sync replay |
| **Performance & Responsive Tests** | Vitest micro-benchmarks + Chrome DevTools / Playwright viewports | **Phase 2** | `<10ms` FlowSense ranking, `360px` mobile & `1080p` TV display |

---

## 2. FlowSense Queue Engine Tests *(Mandatory for MVP)*

Because FlowSense is pure TypeScript and deterministic ([QUEUE_ENGINE.md](./QUEUE_ENGINE.md)), it must have 100% branch coverage before UI integration:

1. **Emergency Override Test:** Given waiting `standard` (45m wait), `priority` (20m wait), and `emergency` (1m wait), `selectNextToken` selects `emergency` with `ruleApplied = 'EMERGENCY_OVERRIDE'`.
2. **Aging Starvation Prevention Test:** Given `standard` token waiting `26m` (`aging_threshold_minutes = 25`) and `priority` token waiting `2m`, `selectNextToken` selects the `standard` token with `ruleApplied = 'AGING_PROMOTION'`.
3. **Consecutive Priority Ratio Cap Test:** Given `consecutive_priority_count = 2` (`cap = 2`), `priority` token (5m wait), and `standard` token (5m wait), `selectNextToken` selects `standard` with `ruleApplied = 'FAIRNESS_RATIO_CAP'`.
4. **Weighted Priority Score & Tie-Breaker Test:** Given `priority` (2m -> 42 pts) vs `standard` (15m -> 15 pts), selects `priority`; given equal scores, breaks ties deterministically by `check_in_at ASC, sequence_number ASC`.
5. **EWMA Cold Start & Outlier Filtering Test:**
   - Before completions: uses `default_service_minutes`.
   - Valid completion (`10m` with prior `8m`, $\lambda = 0.3$): outputs `8.6m`.
   - Outlier completion (`0.1m` or `300m`): ignored by EWMA update.
6. **All-Counters-Paused Edge Case:** Returns `"Paused"` / `null` EWT instead of `Infinity` or `NaN`.
7. **Determinism Property Test:** Running `selectNextToken` 100 times on identical input produces identical output and explanation strings.

---

## 3. Database, Concurrency & Security Tests

- **RLS Cross-Tenant Isolation (`NFR-002`):**
  - User A (member of Org A) attempts to query `queue_tokens` or call `/api/staff/dashboard?organizationId=<Org B>` -> must return `403 Forbidden` / 0 rows.
  - Anonymous (`anon`) client queries `queue_tokens` directly via Supabase REST -> must return `0 rows` / permission denied.
- **Concurrent Call-Next Race Test (`NFR-005`):**
  - Fire two simultaneous `POST /api/staff/counters/[c1]/call-next` and `.../counters/[c2]/call-next` requests when 1 token is waiting -> exactly one counter claims the token (`200`), the second receives empty queue (`token: null`), never both claiming the same token.
- **Public Privilege Escalation Test:**
  - `POST /api/public/tokens` with `priorityRequested: "emergency"` -> rejected (`403` or `422`).
- **PII Leakage Check (`NFR-003`):**
  - Inspect `/api/public/display/[orgSlug]`, `/api/public/tokens/[tokenId]`, and Realtime broadcast payloads to confirm `visitorPhone` is absent.

---

## 4. Offline & Synchronization Tests *(Phase 2)*

- **Offline Mutation Queueing:** Disconnect network in Playwright (`context.setOffline(true)`), issue 3 walk-in tokens offline -> verify `A-OFF-*` labels appear immediately in IndexedDB and staff UI.
- **Idempotent Sync Replay:** Reconnect network and trigger `/api/staff/sync` twice with the same `client_offline_id` batch -> verify server creates exactly 3 tokens (no duplicates) and preserves original `check_in_at` timestamps for fair aging.
- **Conflict Handling:** Close a session or complete a token online from Device A while Device B offline tries to modify it -> verify server rejects conflicting transition cleanly and marks `sync_status = 'conflict'` for staff review.

---

## 5. Responsive UI & Accessibility Verification

- **Viewports Checked:** `360x740` (budget Android portrait), `768x1024` (reception tablet), `1440x900` (desktop), `1920x1080` (waiting-room TV).
- **Checks:** Zero horizontal overflow on mobile; touch targets `>= 44x44px`; `aria-live` announcements fire on status change; keyboard-only navigation reaches Call Next, Complete, and Walk-In buttons.

---

## 6. MVP Acceptance Test Scenarios (End-to-End Walkthrough)

| Scenario | Steps | Expected Outcome |
| :--- | :--- | :--- |
| **AT-01: QR Check-In to Completion** | Open `/q/seva-clinic` on mobile -> select `General OPD` -> submit -> open `/staff` -> click **Call Next** -> **Start Serving** -> **Complete** | Visitor receives `A-001`, sees `called`/`serving`/`completed` live on `/track/[id]`; `/display/seva-clinic` updates live |
| **AT-02: Walk-In + Emergency Preemption** | Create 2 standard tokens -> Staff creates 1 `emergency` walk-in -> click **Call Next** | Emergency token is called first with `EMERGENCY_OVERRIDE` explanation |
| **AT-03: Fairness Guardrail** | Configure short test threshold (e.g., `aging_threshold_minutes = 1` in test env) -> wait 65s on standard token -> add priority token -> click **Call Next** | Standard token is promoted ahead of priority token with `AGING_PROMOTION` explanation |
| **AT-04: No-Show & Recovery** | Call token -> click **No-Show** -> click **Call Next** | Counter is freed and advances immediately to next waiting token |
