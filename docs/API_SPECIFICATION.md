# QFLOW — API Specification

> **Related Documents:** [Database Schema](./DATABASE_SCHEMA.md) | [FlowSense Queue Engine](./QUEUE_ENGINE.md) | [Security](./SECURITY.md) | [SRS](./SRS.md)

---

## 1. API Conventions

- **Base Path:** `/api` (Next.js App Router Route Handlers)
- **Format:** `application/json` (UTF-8)
- **Validation:** Every request body, path parameter, and query string is validated with **Zod**.
- **Standard Success Envelope:**
  ```json
  {
    "data": { ... },
    "meta": { "timestamp": "2026-12-04T15:30:00.000Z" }
  }
  ```
- **Standard Error Envelope:**
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human-readable summary",
      "details": [{ "field": "serviceId", "issue": "Invalid UUID" }]
    }
  }
  ```

---

## 2. Authentication & Authorization Tiers

| Prefix | Auth Requirement | Role Check |
| :--- | :--- | :--- |
| `/api/public/*` | Unauthenticated (`anon` allowed) | Rate-limited; returns sanitized non-PII responses only |
| `/api/staff/*` | Valid Supabase Auth session cookie | `organization_members.role IN ('owner','admin','staff')` |
| `/api/admin/*` | Valid Supabase Auth session cookie | `organization_members.role IN ('owner','admin')` |

---

## 3. Public Endpoints

### 3.1 `GET /api/public/orgs/[orgSlug]`
Fetch public queue entry metadata (active services, open counters count, active session status, queue pressure) for `/q/[orgSlug]`.
- **Auth:** Public
- **Response (`200 OK`):**
  ```json
  {
    "data": {
      "organization": { "id": "uuid", "name": "Seva Care Clinic", "slug": "seva-clinic", "orgType": "clinic" },
      "activeSession": { "id": "uuid", "status": "active", "sessionDate": "2026-12-04" },
      "services": [
        {
          "id": "uuid",
          "name": "General OPD",
          "codePrefix": "A",
          "waitingCount": 7,
          "estimatedWaitMinutes": 24,
          "queuePressure": "moderate",
          "isAvailable": true
        }
      ]
    }
  }
  ```

### 3.2 `POST /api/public/tokens`
Create a visitor queue token via QR/web check-in (`FR-001`).
- **Auth:** Public (Rate-limited per IP + `orgSlug`)
- **Request Schema (Zod):**
  ```json
  {
    "orgSlug": "string (min 2)",
    "serviceId": "uuid",
    "visitorName": "string (optional, max 60)",
    "visitorPhone": "string (optional, E.164 or 10-digit, only if org allows)",
    "priorityRequested": "standard | priority (optional, defaults to standard; ignored if org disables self-priority)",
    "priorityReason": "string (optional, max 80)",
    "accessibilityNeeds": "boolean (optional, defaults to false)"
  }
  ```
  *(Note: `emergency` is **never** accepted on `/api/public/tokens`; any attempt returns `403` or `422`.)*
- **Response (`201 Created`):**
  ```json
  {
    "data": {
      "tokenId": "uuid",
      "tokenNumber": "A-014",
      "status": "waiting",
      "priorityClass": "standard",
      "positionAhead": 6,
      "estimatedWaitSeconds": 1440,
      "trackingUrl": "/track/uuid"
    }
  }
  ```
- **Errors:** `404 ORG_NOT_FOUND`, `409 SESSION_CLOSED` / `CAPACITY_REACHED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`.

### 3.3 `GET /api/public/tokens/[tokenId]`
Retrieve live non-PII status for `/track/[tokenId]` (`FR-003`).
- **Auth:** Public (UUID capability check)
- **Response (`200 OK`):**
  ```json
  {
    "data": {
      "tokenId": "uuid",
      "organization": { "id": "uuid", "name": "Seva Care Clinic", "slug": "seva-clinic" },
      "serviceName": "General OPD",
      "tokenNumber": "A-014",
      "status": "called",
      "priorityClass": "standard",
      "accessibilityNeeds": false,
      "counterName": "Counter 2",
      "positionAhead": 0,
      "estimatedWaitSeconds": 0,
      "smartReturnWindow": {
        "startIso": "2026-12-04T10:20:00Z",
        "endIso": "2026-12-04T10:25:00Z",
        "minMinutes": 0,
        "maxMinutes": 0
      },
      "queuePressure": "moderate",
      "checkInAt": "2026-12-04T10:00:00Z",
      "calledAt": "2026-12-04T10:22:00Z"
    }
  }
  ```
  *(Never returns `visitorPhone` or unrelated tokens.)*

### 3.4 `POST /api/public/tokens/[tokenId]/cancel`
Allow visitor to cancel their own `waiting` token (`FR-004`).
- **Auth:** Public (UUID capability check)
- **Response (`200 OK`):** `{ "data": { "tokenId": "uuid", "status": "cancelled" } }`
- **Errors:** `409 INVALID_STATE_TRANSITION` if token is no longer `waiting`.

### 3.5 `GET /api/public/display/[orgSlug]`
Fetch sanitized board data for `/display/[orgSlug]` (`FR-019`).
- **Auth:** Public
- **Response (`200 OK`):**
  ```json
  {
    "data": {
      "organization": { "id": "uuid", "name": "Seva Care Clinic" },
      "currentlyServing": [
        { "counterId": "uuid", "counterName": "Counter 1", "tokenNumber": "A-012", "status": "serving", "serviceName": "General OPD" },
        { "counterId": "uuid", "counterName": "Counter 2", "tokenNumber": "B-004", "status": "called", "serviceName": "Senior Care" }
      ],
      "upNext": [
        { "tokenNumber": "A-013", "serviceName": "General OPD", "priorityClass": "standard", "estimatedWaitMinutes": 6 }
      ],
      "announcements": []
    }
  }
  ```

---

## 4. Staff Endpoints (`/api/staff/*`)

### 4.1 `GET /api/staff/dashboard`
Fetch active session, counters, active waiting queue (sorted by FlowSense preview rank), and recent completed tokens for the authenticated staff member's organization.
- **Query:** `organizationId` (uuid), optional `serviceId` (uuid).

### 4.2 `POST /api/staff/tokens`
Manual staff walk-in token creation (`FR-006`, `FR-012`).
- **Request Schema (Zod):**
  ```json
  {
    "organizationId": "uuid",
    "serviceId": "uuid",
    "visitorName": "string (optional, max 60)",
    "visitorPhone": "string (optional)",
    "priorityClass": "emergency | priority | standard",
    "priorityReason": "string (required if priorityClass !== 'standard', max 120)"
  }
  ```
- **Response (`201 Created`):** Full staff token view including `tokenNumber`, `estimatedWaitSeconds`, and logged `service_events` record.

### 4.3 `POST /api/staff/counters/[counterId]/call-next`
Invoke FlowSense to atomically select and call the next eligible token for `[counterId]` (`FR-008`, `FR-009`).
- **Request Schema (Zod):** `{ "organizationId": "uuid", "serviceId": "uuid (optional override)" }`
- **Response (`200 OK`):**
  ```json
  {
    "data": {
      "token": { "id": "uuid", "tokenNumber": "A-011", "status": "called", "priorityClass": "standard" },
      "decision": {
        "ruleApplied": "AGING_PROMOTION",
        "score": 62.5,
        "explanation": "Fairness safeguard: Standard token A-011 waited 27m (threshold 25m), promoted ahead of incoming priority tokens."
      }
    }
  }
  ```
- **Errors:** `404 NO_WAITING_TOKENS` (or `200` with `token: null` — standardized as `200 { data: { token: null, message: "Queue is empty" } }`), `409 COUNTER_BUSY` if counter already has an active `serving` token.

### 4.4 `POST /api/staff/tokens/[tokenId]/transition`
Transition an active token (`FR-010`, `FR-011`, `FR-012`).
- **Request Schema (Zod):**
  ```json
  {
    "organizationId": "uuid",
    "action": "start_serving | complete | recall | skip | no_show | escalate_emergency | cancel",
    "counterId": "uuid (required for start_serving/recall)",
    "reason": "string (required for escalate_emergency/skip/cancel)"
  }
  ```
- **Side Effects:**
  - `complete` computes observed duration `completed_at - serving_started_at`, updates `services.ewma_service_minutes` if within valid bounds, and emits sanitized Realtime updates.
  - `escalate_emergency` updates `priority_class = 'emergency'` and logs both `service_events` and `audit_logs`.

### 4.5 `PATCH /api/staff/counters/[counterId]/status`
Open, pause, or close a counter (`FR-007`).
- **Request Schema (Zod):** `{ "organizationId": "uuid", "status": "open | paused | closed" }`

### 4.6 `POST /api/staff/sync` *(Phase 2)*
Replay idempotent offline IndexedDB mutations (`client_offline_id`, `operation`, `payload`, `clientTimestamp`).

---

## 5. Admin Endpoints (`/api/admin/*`)

| Method & Path | Role | Purpose | Scope |
| :--- | :--- | :--- | :--- |
| `POST /api/admin/sessions/open` | `owner`, `admin` | Open a new `queue_session` for today | **MVP** |
| `POST /api/admin/sessions/[id]/close` | `owner`, `admin` | Close active `queue_session` | **MVP** |
| `POST /api/admin/services` / `PATCH /api/admin/services/[id]` | `owner`, `admin` | Create or update service FlowSense rules | **Phase 2** |
| `POST /api/admin/announcements` | `owner`, `admin` | Publish/deactivate public display banner | **Phase 2** |
| `GET /api/admin/analytics/summary` | `owner`, `admin` | Throughput, wait accuracy, FlowSense vs. FIFO report | **Phase 2** |
| `GET /api/admin/audit-logs` | `owner`, `admin` | Paginated security/admin audit trail | **Phase 2** |

---

## 6. Standard Error Codes

| HTTP Status | Code | Description |
| :--- | :--- | :--- |
| `400` | `BAD_REQUEST` | Malformed JSON body |
| `401` | `UNAUTHORIZED` | Missing or expired Supabase Auth session |
| `403` | `FORBIDDEN` | User lacks org membership or required role |
| `404` | `NOT_FOUND` | Organization, service, counter, or token not found |
| `409` | `INVALID_STATE_TRANSITION` | Illegal lifecycle move or counter already occupied |
| `409` | `SESSION_CLOSED` | Organization currently has no active queue session |
| `422` | `VALIDATION_ERROR` | Zod schema validation failed |
| `429` | `RATE_LIMITED` | Too many public token requests from IP/client |

---

## 7. Realtime Event Definitions (Supabase Broadcast)

| Channel | Event Name | Payload (Strictly Non-PII) | Subscribers |
| :--- | :--- | :--- | :--- |
| `org:{orgId}:display` | `queue:changed` | `{ eventType, serviceId, counterId, tokenNumber, status, updatedAt }` | `/display/[orgSlug]` |
| `token:{tokenId}` | `token:updated` | `{ tokenId, status, counterName, positionAhead, estimatedWaitSeconds }` | `/track/[tokenId]` |
| `org:{orgId}:staff` | `staff:sync` | `{ sessionId, serviceId, counterId, action, triggeredBy }` | `/staff` |
