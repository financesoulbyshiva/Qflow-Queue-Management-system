# QFLOW — Database Schema Specification

> **Related Documents:** [System Architecture](./SYSTEM_ARCHITECTURE.md) | [API Specification](./API_SPECIFICATION.md) | [Security](./SECURITY.md) | [Decisions Log](./DECISIONS.md)

---

## 1. Entity Evaluation & Design Summary

All 11 proposed entities have been evaluated for necessity, normalization, and non-duplication ([ADR-004](./DECISIONS.md#adr-004-eleven-core-tables-with-counters-to-services-mapping-strategy)):

| # | Table | Purpose | MVP vs. Phase 2 |
| :--- | :--- | :--- | :--- |
| 1 | `organizations` | Multi-tenant root entity & workflow configuration | **MVP** |
| 2 | `profiles` | User profile metadata linked 1:1 to `auth.users` | **MVP** |
| 3 | `organization_members` | Maps users to organizations with RBAC roles | **MVP** |
| 4 | `services` | Configurable queues/departments and FlowSense parameters | **MVP** |
| 5 | `counters` | Physical/logical service desks & counter status | **MVP** |
| 6 | `queue_sessions` | Daily/shift sessions managing sequence resets (`current_sequence`) | **MVP** |
| 7 | `queue_tokens` | Active and historical visitor tokens | **MVP** |
| 8 | `service_events` | Immutable queue transition & FlowSense decision log | **MVP** |
| 9 | `announcements` | Public display banners / urgent notices | **Phase 2** *(Schema included)* |
| 10 | `notification_preferences` | Opt-in visitor/staff notification settings | **Phase 2/3** *(Schema included)* |
| 11 | `audit_logs` | Security, RBAC, and administrative change log | **MVP (Critical writes) / Phase 2 (UI)** |

### Key Structural Decisions
- **No `counter_services` join table:** `counters.supported_service_ids uuid[]` (empty array = serves all active services in the organization) supports 1-to-many and many-to-many counter/service routing without adding a 12th table. Application validation ensures all UUIDs belong to the same `organization_id`.
- **Clean separation of `service_events` vs. `audit_logs`:** `service_events` stores high-frequency queue domain lifecycle transitions (driving EWMA and FlowSense explanations); `audit_logs` stores low-frequency administrative, security, and privacy-sensitive actions.

---

## 2. Entity Relationship Model

```mermaid
erDiagram
    organizations ||--o{ organization_members : has
    profiles ||--o{ organization_members : belongs_to
    organizations ||--o{ services : defines
    organizations ||--o{ counters : operates
    organizations ||--o{ queue_sessions : runs
    organizations ||--o{ queue_tokens : issues
    organizations ||--o{ announcements : publishes
    organizations ||--o{ audit_logs : records

    services ||--o{ queue_tokens : categorizes
    queue_sessions ||--o{ queue_tokens : scopes
    counters ||--o{ queue_tokens : serves
    profiles ||--o{ counters : staffs

    queue_tokens ||--o{ service_events : logs
    queue_tokens ||--o{ notification_preferences : configures
    profiles ||--o{ service_events : triggers
```

---

## 3. Table Definitions

### 3.1 `organizations`
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Tenant identifier |
| `name` | `text` | `NOT NULL` | Display name (e.g., "Seva Care Clinic") |
| `slug` | `text` | `NOT NULL UNIQUE` | URL slug used in `/q/[slug]` and `/display/[slug]` |
| `org_type` | `text` | `NOT NULL CHECK (org_type IN ('clinic','hospital','temple','public_service','business','other'))` | Organization category for default labels/workflows |
| `timezone` | `text` | `NOT NULL DEFAULT 'Asia/Kolkata'` | IANA timezone for `session_date` calculations |
| `settings` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Org-level toggles (e.g., `allow_public_priority_select`, `require_visitor_phone`) |
| `is_active` | `boolean` | `NOT NULL DEFAULT true` | Soft-disable flag |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

### 3.2 `profiles`
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Matches Supabase Auth user UUID |
| `full_name` | `text` | `NOT NULL` | Staff or admin display name |
| `phone` | `text` | `NULL` | Optional contact phone |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last update timestamp |

### 3.3 `organization_members`
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Membership ID |
| `organization_id` | `uuid` | `NOT NULL REFERENCES organizations(id) ON DELETE CASCADE` | Tenant FK |
| `user_id` | `uuid` | `NOT NULL REFERENCES profiles(id) ON DELETE CASCADE` | User FK |
| `role` | `text` | `NOT NULL CHECK (role IN ('owner','admin','staff','viewer'))` | RBAC role |
| `is_active` | `boolean` | `NOT NULL DEFAULT true` | Active membership flag |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| **Unique** | — | `UNIQUE (organization_id, user_id)` | One role per user per organization |

### 3.4 `services`
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Service ID |
| `organization_id` | `uuid` | `NOT NULL REFERENCES organizations(id) ON DELETE CASCADE` | Tenant FK |
| `name` | `text` | `NOT NULL` | Service name (e.g., "General OPD", "Special Darshan") |
| `code_prefix` | `text` | `NOT NULL` | Token prefix (e.g., `A`, `B`, `D`); max 4 chars |
| `description` | `text` | `NULL` | Short visitor-facing description |
| `default_service_minutes` | `numeric(6,2)` | `NOT NULL DEFAULT 8.0 CHECK (default_service_minutes > 0)` | Cold-start wait duration |
| `ewma_service_minutes` | `numeric(6,2)` | `NULL` | Current FlowSense EWMA observed duration |
| `aging_threshold_minutes` | `integer` | `NOT NULL DEFAULT 25 CHECK (aging_threshold_minutes > 0)` | Starvation-prevention wait threshold (FairFlow escalation) |
| `consecutive_priority_cap` | `integer` | `NOT NULL DEFAULT 2 CHECK (consecutive_priority_cap >= 1)` | Max priority streak before guaranteed standard turn |
| `consecutive_priority_count` | `integer` | `NOT NULL DEFAULT 0` | Current streak of consecutive priority tokens called |
| `auto_hold_skipped_minutes` | `integer` | `NOT NULL DEFAULT 15 CHECK (auto_hold_skipped_minutes >= 0)` | Recall hold window for skipped tokens |
| `max_capacity` | `integer` | `NULL CHECK (max_capacity IS NULL OR max_capacity > 0)` | Optional max active waiting tokens |
| `is_active` | `boolean` | `NOT NULL DEFAULT true` | Whether service accepts tokens |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| **Unique** | — | `UNIQUE (organization_id, code_prefix)` | Distinct prefix per org |

### 3.5 `counters`
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Counter ID |
| `organization_id` | `uuid` | `NOT NULL REFERENCES organizations(id) ON DELETE CASCADE` | Tenant FK |
| `name` | `text` | `NOT NULL` | Display label (e.g., "Counter 1", "Room 204") |
| `code` | `text` | `NOT NULL` | Short identifier (e.g., `C1`) |
| `supported_service_ids` | `uuid[]` | `NOT NULL DEFAULT '{}'` | Empty = serves all active org services |
| `current_staff_id` | `uuid` | `NULL REFERENCES profiles(id) ON DELETE SET NULL` | Currently signed-in operator |
| `status` | `text` | `NOT NULL DEFAULT 'closed' CHECK (status IN ('open','paused','closed'))` | Counter operational state |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Last state change |
| **Unique** | — | `UNIQUE (organization_id, code)` | Distinct counter code per org |

### 3.6 `queue_sessions`
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Session ID |
| `organization_id` | `uuid` | `NOT NULL REFERENCES organizations(id) ON DELETE CASCADE` | Tenant FK |
| `session_date` | `date` | `NOT NULL` | Local operating date |
| `status` | `text` | `NOT NULL DEFAULT 'active' CHECK (status IN ('scheduled','active','paused','closed'))` | Session lifecycle state |
| `current_sequence` | `integer` | `NOT NULL DEFAULT 0` | Atomic counter for sequential token numbers |
| `opened_by` | `uuid` | `NULL REFERENCES profiles(id) ON DELETE SET NULL` | Staff/admin who opened session |
| `opened_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Opening timestamp |
| `closed_at` | `timestamptz` | `NULL` | Closing timestamp |

*(Note: A partial unique index enforces at most one `active` or `paused` session per `organization_id` at a time.)*

### 3.7 `queue_tokens`
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Also serves as unguessable capability ID for `/track/[id]` |
| `organization_id` | `uuid` | `NOT NULL REFERENCES organizations(id) ON DELETE CASCADE` | Tenant FK |
| `session_id` | `uuid` | `NOT NULL REFERENCES queue_sessions(id) ON DELETE CASCADE` | Session FK |
| `service_id` | `uuid` | `NOT NULL REFERENCES services(id) ON DELETE RESTRICT` | Target service FK |
| `counter_id` | `uuid` | `NULL REFERENCES counters(id) ON DELETE SET NULL` | Assigned counter once called |
| `token_number` | `text` | `NOT NULL` | Human-readable label (e.g., `A-014`, or `A-OFF-1-003` in Phase 2) |
| `sequence_number` | `integer` | `NOT NULL` | Numeric ordering within session |
| `visitor_name` | `text` | `NULL` | Optional short display name / initials |
| `visitor_phone` | `text` | `NULL` | Optional contact (never exposed publicly) |
| `entry_channel` | `text` | `NOT NULL CHECK (entry_channel IN ('qr','walk_in_staff','web','offline_sync'))` | Origin channel |
| `priority_class` | `text` | `NOT NULL DEFAULT 'standard' CHECK (priority_class IN ('emergency','priority','standard'))` | Scheduling tier |
| `priority_reason` | `text` | `NULL` | Optional reason (e.g., "Senior Citizen", "Acute Chest Pain") |
| `accessibility_needs` | `boolean` | `NOT NULL DEFAULT false` | Wheelchair or mobility assistance requested |
| `status` | `text` | `NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','called','serving','completed','skipped','cancelled','no_show'))` | Token lifecycle status |
| `estimated_wait_seconds` | `integer` | `NULL` | Latest FlowSense wait estimate at creation/update |
| `scheduling_score` | `numeric(10,2)` | `NULL` | FlowSense score at time of call |
| `scheduling_explanation` | `text` | `NULL` | Plain-language explanation generated by FlowSense |
| `check_in_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Arrival timestamp (preserved across offline sync) |
| `called_at` | `timestamptz` | `NULL` | First called timestamp |
| `serving_started_at` | `timestamptz` | `NULL` | Actual service start timestamp |
| `completed_at` | `timestamptz` | `NULL` | Terminal completion timestamp |
| `created_by_staff_id` | `uuid` | `NULL REFERENCES profiles(id) ON DELETE SET NULL` | Staff creator if manual |
| `client_offline_id` | `uuid` | `NULL` | Idempotency key for Phase 2 offline sync |
| `sync_status` | `text` | `NOT NULL DEFAULT 'synced' CHECK (sync_status IN ('synced','pending','conflict'))` | Sync status for Phase 2 |
| **Unique** | — | `UNIQUE (session_id, token_number)` | No duplicate visible tokens in a session |
| **Unique** | — | `UNIQUE (organization_id, client_offline_id)` | Idempotent offline replay (when non-null) |

### 3.8 `service_events`
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Event ID |
| `organization_id` | `uuid` | `NOT NULL REFERENCES organizations(id) ON DELETE CASCADE` | Tenant FK |
| `token_id` | `uuid` | `NOT NULL REFERENCES queue_tokens(id) ON DELETE CASCADE` | Token FK |
| `session_id` | `uuid` | `NOT NULL REFERENCES queue_sessions(id) ON DELETE CASCADE` | Session FK |
| `counter_id` | `uuid` | `NULL REFERENCES counters(id) ON DELETE SET NULL` | Counter involved |
| `actor_user_id` | `uuid` | `NULL REFERENCES profiles(id) ON DELETE SET NULL` | Staff user (`NULL` for visitor/system) |
| `event_type` | `text` | `NOT NULL CHECK (event_type IN ('created','called','recalled','started_serving','completed','skipped','cancelled','no_show','priority_escalated','reassigned'))` | Domain transition type |
| `previous_status` | `text` | `NULL` | Prior token status |
| `new_status` | `text` | `NOT NULL` | Resulting token status |
| `reason` | `text` | `NULL` | Explanation or operator note |
| `metadata` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | FlowSense breakdown (`base_weight`, `wait_minutes`, `fairness_triggered`) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Event timestamp |

### 3.9 `announcements` *(Phase 2 UI; Schema Ready)*
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Announcement ID |
| `organization_id` | `uuid` | `NOT NULL REFERENCES organizations(id) ON DELETE CASCADE` | Tenant FK |
| `session_id` | `uuid` | `NULL REFERENCES queue_sessions(id) ON DELETE SET NULL` | Optional session scope |
| `title` | `text` | `NOT NULL` | Headline |
| `message` | `text` | `NOT NULL` | Public display message |
| `severity` | `text` | `NOT NULL DEFAULT 'info' CHECK (severity IN ('info','warning','urgent'))` | Display styling hint |
| `is_active` | `boolean` | `NOT NULL DEFAULT true` | Active toggle |
| `starts_at` | `timestamptz` | `NULL` | Optional schedule start |
| `ends_at` | `timestamptz` | `NULL` | Optional schedule end |
| `created_by` | `uuid` | `NULL REFERENCES profiles(id) ON DELETE SET NULL` | Author |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |

### 3.10 `notification_preferences` *(Phase 2/3; Schema Ready)*
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Preference ID |
| `organization_id` | `uuid` | `NOT NULL REFERENCES organizations(id) ON DELETE CASCADE` | Tenant FK |
| `token_id` | `uuid` | `NULL REFERENCES queue_tokens(id) ON DELETE CASCADE` | Visitor token FK |
| `user_id` | `uuid` | `NULL REFERENCES profiles(id) ON DELETE CASCADE` | Optional staff user FK |
| `channel` | `text` | `NOT NULL CHECK (channel IN ('in_app','web_push','sms','whatsapp'))` | Alert channel |
| `destination_masked` | `text` | `NULL` | Masked endpoint or Web Push subscription JSON ref |
| `threshold_positions_ahead` | `integer` | `NOT NULL DEFAULT 3 CHECK (threshold_positions_ahead >= 0)` | Trigger threshold |
| `is_enabled` | `boolean` | `NOT NULL DEFAULT true` | Opt-in state |
| `consent_given_at` | `timestamptz` | `NULL` | Timestamp of explicit opt-in |

### 3.11 `audit_logs`
| Column | Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Audit entry ID |
| `organization_id` | `uuid` | `NOT NULL REFERENCES organizations(id) ON DELETE CASCADE` | Tenant FK |
| `actor_user_id` | `uuid` | `NULL REFERENCES profiles(id) ON DELETE SET NULL` | Authenticated actor |
| `actor_role` | `text` | `NULL` | Role at time of action |
| `action` | `text` | `NOT NULL` | e.g., `member.role_updated`, `session.closed`, `token.emergency_override` |
| `resource_type` | `text` | `NOT NULL` | Target table/resource |
| `resource_id` | `uuid` | `NULL` | Target entity ID |
| `changes` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Before/after non-sensitive diff |
| `ip_hash` | `text` | `NULL` | SHA-256 salted hash of client IP (privacy-safe) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Immutable timestamp |

---

## 4. Critical Indexes

- `idx_queue_tokens_active_scheduling`: `(organization_id, session_id, status, priority_class, check_in_at)` WHERE `status = 'waiting'` — accelerates FlowSense next-token selection.
- `idx_queue_tokens_counter_active`: `(counter_id, status)` WHERE `status IN ('called', 'serving')` — enforces fast counter lookup.
- `idx_queue_sessions_active_org`: `UNIQUE (organization_id)` WHERE `status IN ('active', 'paused')` — prevents duplicate open sessions.
- `idx_service_events_token`: `(token_id, created_at DESC)` — fast timeline retrieval.
- `idx_org_members_user`: `(user_id, organization_id)` WHERE `is_active = true` — accelerates RLS membership lookups.
- `idx_audit_logs_org_time`: `(organization_id, created_at DESC)`.

---

## 5. Row Level Security (RLS) & Tenant Isolation Strategy

RLS **must be enabled on all 11 tables**. Helper SQL function (security-invoker/stable):
- `is_org_member(org_id uuid, allowed_roles text[])`: checks `EXISTS (SELECT 1 FROM organization_members WHERE organization_id = org_id AND user_id = auth.uid() AND is_active = true AND role = ANY(allowed_roles))`.

### Policy Matrix
| Table | `anon` Access | Authenticated Member (`staff`/`viewer`) | Authenticated Admin (`owner`/`admin`) |
| :--- | :--- | :--- | :--- |
| `organizations` | Read minimal active public fields only via server API (no direct `anon` table scan needed) | `SELECT` own org | `SELECT`, `UPDATE` own org |
| `profiles` | None | `SELECT`/`UPDATE` own row (`id = auth.uid()`) + `SELECT` org peers | Same |
| `organization_members` | None | `SELECT` own org memberships | `INSERT`, `UPDATE`, `DELETE` own org members |
| `services`, `counters` | None (fetched via sanitized public API) | `SELECT` own org; `staff` can `UPDATE` assigned counter `status` | Full CRUD in own org |
| `queue_sessions`, `queue_tokens`, `service_events` | **NONE** (public writes & reads go through validated Next.js APIs; [ADR-002](./DECISIONS.md#adr-002-nextjs-server-route-handlers-for-public-token-mutations)) | `SELECT`, `INSERT`, `UPDATE` (`queue_tokens`/`service_events`) within own org | Full CRUD within own org (`service_events` append-only) |
| `announcements` | None (via public API) | `SELECT` own org | Full CRUD in own org |
| `notification_preferences` | None | `SELECT`/`UPDATE` own user prefs | `SELECT` in own org |
| `audit_logs` | None | None (`viewer`/`staff` restricted) | `SELECT` own org (append-only via server/trigger) |

---

## 6. Migration & Seed Strategy

- **Migrations (`supabase/migrations/`):** Sequential timestamped SQL files (`0001_initial_schema.sql`, `0002_rls_policies.sql`, `0003_atomic_queue_rpcs.sql`). Every migration is idempotent or strictly forward-versioned and tested locally before remote push.
- **Seed Data (`supabase/seed.sql`):** For `<4h` MVP verification, provides 1 demo organization (`seva-clinic`, type `clinic`), 2 services (`General OPD` prefix `A`, `Priority / Senior` prefix `B`), 2 open counters (`Counter 1`, `Counter 2`), 1 active `queue_session`, and sample waiting tokens—never containing real production passwords or PII.
