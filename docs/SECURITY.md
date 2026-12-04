# QFLOW — Security & Privacy Architecture

> **Related Documents:** [Database Schema](./DATABASE_SCHEMA.md) | [API Specification](./API_SPECIFICATION.md) | [System Architecture](./SYSTEM_ARCHITECTURE.md) | [Testing Strategy](./TESTING.md)

---

## 1. Security Objectives

1. **Strict Multi-Tenant Isolation:** Prevent any user or public caller from reading, enumerating, or modifying another organization's queues, tokens, staff, or settings.
2. **Zero-Trust Public Boundaries:** Allow frictionless QR check-in without exposing raw database tables or visitor PII.
3. **Least-Privilege Access Control:** Enforce granular RBAC across `owner`, `admin`, `staff`, and `viewer` roles.
4. **Tamper-Evident Accountability:** Separate immutable security `audit_logs` from operational `service_events`.

---

## 2. Authentication

- **Staff & Admin Authentication:** Managed by **Supabase Auth** (`@supabase/ssr`) using HTTP-only, `SameSite=Lax`, `Secure` session cookies. No JWTs are stored in `localStorage`.
- **Session Verification:** Every `/api/staff/*` and `/api/admin/*` Route Handler calls `supabase.auth.getUser()` server-side (not trusting unverified `getSession()` claims alone) and checks `organization_members`.
- **Visitor Access:** Passwordless capability URL (`/track/[tokenId]`) using cryptographically random UUID v4 identifiers (`gen_random_uuid()`), returning strictly non-PII status fields ([ADR-005](./DECISIONS.md#adr-005-public-token-tracking-without-visitor-login-via-capability-url)).

---

## 3. Authorization & Role-Based Permissions (RBAC)

| Action | Public (`anon`) | `viewer` | `staff` | `admin` | `owner` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Create QR/web token (`standard` / allowed `priority`) | Yes (via API) | Yes | Yes | Yes | Yes |
| View sanitized `/display/[orgSlug]` & `/track/[tokenId]` | Yes (via API) | Yes | Yes | Yes | Yes |
| Cancel own `waiting` token | Yes (via API) | — | Yes | Yes | Yes |
| Issue manual walk-in token | No | No | Yes | Yes | Yes |
| Create or escalate `emergency` token | No | No | Yes | Yes | Yes |
| Call Next, Recall, Serving, Complete, Skip, No-Show | No | No | Yes | Yes | Yes |
| Open/Pause/Close Counter | No | No | Yes | Yes | Yes |
| Open/Close Daily `queue_session` | No | No | Optional | Yes | Yes |
| Manage `services`, `counters`, `announcements` | No | No | No | Yes | Yes |
| Manage `organization_members` & Roles | No | No | No | Yes (non-owner) | Yes |
| View `audit_logs` | No | No | No | Yes | Yes |

---

## 4. Row Level Security (RLS) & Organization Isolation

- **Defense in Depth:** Authorization is enforced in **both** Next.js Route Handlers and PostgreSQL RLS policies ([DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md#5-row-level-security-rls--tenant-isolation-strategy)).
- **No Public `anon` Table Writes or PII Reads:** `anon` has **zero** `INSERT`/`UPDATE`/`DELETE` policies on `queue_tokens` and **zero** `SELECT` access on `queue_tokens` or `profiles`.
- **Server-Side Privileged Client:** `SUPABASE_SERVICE_ROLE_KEY` is used **only** inside validated Next.js server routes (`/api/public/tokens`, `/api/public/tokens/[tokenId]`, `/api/public/display/[orgSlug]`) and **always** projects an explicit allowlist of non-PII columns.

---

## 5. Input Validation & Abuse Prevention

- **Zod Schema Validation:** All API inputs enforce strict types, string length caps (`visitorName <= 60`, `priorityReason <= 120`), enum constraints, and UUID formats.
- **Privilege Field Stripping:** `/api/public/tokens` rejects `emergency` priority requests (`403`/`422`) and ignores any client-supplied `sequence_number`, `status`, or `scheduling_score`.
- **Rate Limiting:**
  - `/api/public/tokens`: Limit per IP + `orgSlug` (e.g., max 5 tokens per 5 minutes per IP, configurable) to prevent queue flooding.
  - `/api/public/tokens/[id]` & `/api/public/display/*`: Reasonable burst protection against scraping.
  - Storage mechanism (PostgreSQL sliding window vs. Upstash Redis) is tracked as `OPEN-004` in [DECISIONS.md](./DECISIONS.md).
- **XSS / Injection Protection:** React auto-escapes rendered text; parameterized queries via Supabase client prevent SQL injection; no raw `dangerouslySetInnerHTML`.

---

## 6. Sensitive Information Handling & Privacy Controls

- **Data Minimization:** `visitor_phone` is optional (or disabled in MVP per `OPEN-003`). `visitor_name` is optional so privacy-conscious visitors can check in anonymously with only a token number.
- **Public Payload Sanitization ([ADR-006](./DECISIONS.md#adr-006-sanitize-public-realtime-payloads-to-prevent-pii-leakage)):**
  - Public displays (`/display/[orgSlug]`) show `tokenNumber`, `counterName`, `serviceName`, and `status` — **never** `visitorPhone` or full visitor names.
  - Supabase Realtime Broadcast payloads contain only non-PII operational identifiers.
- **IP Privacy:** When recording `audit_logs.ip_hash` or rate-limit keys, hash client IPs with a server-side salt (`AUDIT_IP_SALT`) rather than storing raw IP addresses indefinitely.

---

## 7. Audit Logging

`audit_logs` records security-relevant actions as an append-only ledger:
- `auth.login_failed` / `member.invited` / `member.role_changed` / `member.deactivated`
- `session.opened` / `session.closed`
- `token.emergency_override` (tracks who invoked emergency priority and why)
- `service.rules_updated` (changes to aging thresholds or priority caps)

*(Operational queue transitions live in `service_events` to keep security audits uncluttered.)*

---

## 8. Secure Secrets Management

- **Never commit `.env`, `.env.local`, or service role keys** to version control.
- **Client vs. Server Env Boundary:**
  - Safe for browser (`NEXT_PUBLIC_*`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`.
  - Strictly server-only (never prefixed with `NEXT_PUBLIC_`): `SUPABASE_SERVICE_ROLE_KEY`, `AUDIT_IP_SALT`, future SMS/Push secrets.
- Rotate `SUPABASE_SERVICE_ROLE_KEY` immediately if exposure is suspected.

---

## 9. Data Retention, Backup & Recovery

- **Retention Policy (Proposed):**
  - Anonymize or purge `visitor_name` and `visitor_phone` from closed `queue_tokens` after **24 hours** by default (matching the visitor privacy notice in [UI_UX_SPECIFICATION.md](./UI_UX_SPECIFICATION.md), configurable to 7 or 30 days in Organization Settings) while preserving anonymized aggregate counts and `service_events` durations for analytics.
  - Retain `audit_logs` for 180–365 days per compliance needs.
- **Backup & Recovery:** Rely on Supabase automated daily database backups (and Point-in-Time Recovery on paid tiers) plus version-controlled SQL migrations in `supabase/migrations/`.

---

## 10. Threat Considerations (STRIDE Summary)

| Threat | Mitigation |
| :--- | :--- |
| **Queue Flooding / Spam Bots** | Rate limiting on `/api/public/tokens`, optional `max_capacity` per service, and staff ability to cancel spam tokens |
| **Priority Spoofing via Public API** | Server ignores/rejects `emergency` on public endpoints; `allow_public_priority_select` is org-configurable |
| **Cross-Tenant Data Leak** | Mandatory `organization_id` scoping + PostgreSQL RLS on all 11 tables + negative cross-tenant tests |
| **IDOR on Token Tracker** | Unguessable UUID v4 `tokenId` + non-PII response projection |
| **Race Condition Double-Call** | Transactional `FOR UPDATE SKIP LOCKED` counter assignment in PostgreSQL |
