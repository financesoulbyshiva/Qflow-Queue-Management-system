# QFLOW — Product Requirements Document (PRD)

> **Related Documents:** [Project Overview](./PROJECT.md) | [SRS](./SRS.md) | [FlowSense Queue Engine](./QUEUE_ENGINE.md) | [Development Roadmap](./DEVELOPMENT_ROADMAP.md)

---

## 1. Product Goals

1. **Eliminate Blind Waiting:** Give every visitor real-time visibility into their token status, queue position, and dynamically updated wait estimate.
2. **Ensure Fair, Explainable Scheduling:** Balance emergencies and priority visitors with strict starvation protection for standard walk-in visitors using **FlowSense**.
3. **Guarantee Inclusive Access:** Support both self-service QR check-in (no app download, no login) and fast staff-assisted walk-in registration.
4. **Adapt Across Organization Types:** Allow clinics, hospitals, temples, public offices, and small businesses to configure services, prefixes, counters, and priority rules without custom code.
5. **Operate Reliably in Low-Resource Settings:** Keep page weights minimal, support shared waiting-room displays, and establish an offline-resilient path (full offline write-sync in Phase 2).

---

## 2. User Personas

| Persona | Profile | Primary Needs | Pain Points |
| :--- | :--- | :--- | :--- |
| **P1: Walk-In Visitor (Smartphone)** | Patient, citizen, or devotee with a budget Android phone and mobile data | Scan QR, see wait time, step outside briefly without losing turn | App installs, mandatory account signups, inaccurate wait guesses |
| **P2: Walk-In Visitor (Non-Digital)** | Elderly visitor or visitor without smartphone/data | Receive a token number quickly from reception; read large TV display clearly | Confusing kiosks, illegible small screens, shouted names |
| **P3: Counter Staff / Receptionist** | Clinic nurse, temple volunteer, municipal clerk | Issue walk-in tokens fast; click one button to call next; handle emergencies calmly | Verbal disputes over priority, tracking paper slips across counters |
| **P4: Organization Admin / Owner** | Clinic doctor-owner, temple trustee, office supervisor | Configure services/counters, monitor queue pressure, enforce fairness & auditability | Staff bypassing rules arbitrarily, lack of visibility into bottlenecks |

---

## 3. Core User Journeys

### Journey 1: Visitor QR Check-In & Live Tracking (MVP)
1. Visitor arrives at venue and scans printed entrance QR code -> opens `/q/[orgSlug]`.
2. Visitor selects service (e.g., *General OPD*), optionally enters name/priority category (if self-selectable; otherwise defaults to `standard`), and taps **Get Token**.
3. System creates token, saves tracking link in browser `localStorage`, and redirects to `/track/[tokenId]`.
4. Visitor sees token badge (e.g., `A-014`), active counter/service, people ahead, and FlowSense estimated wait time.
5. When staff calls `A-014`, visitor's screen updates in real time (`CALLED — Proceed to Counter 2`).

### Journey 2: Staff Walk-In Registration & FlowSense Calling (MVP)
1. Non-digital visitor approaches desk; staff opens `/staff`, clicks **Quick Walk-In Token**, selects service & priority (or emergency), and reads out generated token `A-015`.
2. Staff selects their active Counter (`Counter 1`) and clicks **Call Next (FlowSense)**.
3. FlowSense deterministically selects the highest-eligible waiting token and displays the **Scheduling Explanation** (e.g., *"Promoted: Standard visitor waited 26m >= 25m fairness limit"*).
4. Public display `/display/[orgSlug]` and visitor tracker `/track/[tokenId]` update immediately.
5. Staff marks visitor **Serving** -> **Completed** (feeding observed duration into FlowSense EWMA) or **Skipped / No-Show**.

---

## 4. Functional Requirements Summary (Product Level)

| Capability Area | MVP (Phase 1) | Post-MVP (Phase 2 / 3) |
| :--- | :--- | :--- |
| **Organization & Services** | Pre-seeded or basic admin config for org, services, counters, and daily sessions | Self-serve multi-org onboarding, templates (`Clinic`, `Temple`, `Office`), full CRUD UI |
| **Visitor Entry** | QR URL check-in (`/q/[orgSlug]`) with zero login | Multi-language labels, kiosk mode, thermal receipt print |
| **Staff Token Generation** | One-tap walk-in token issuance + emergency/priority tagging | Bulk group token issuance, scheduled appointment import |
| **Token Tracking** | Live `/track/[tokenId]` status, position ahead, EWMA wait estimate, self-cancel | Push/SMS/WhatsApp alerts when `N` turns away |
| **Multi-Counter Staff Desk** | Counter open/pause/close, Call Next, Recall, Start Serving, Complete, Skip/No-Show | Cross-service token transfer between departments |
| **Live Public Display** | Full-screen board showing serving tokens per counter + upcoming list | Announcements ticker, Web Speech / chime callouts, split-screen media |
| **FlowSense Intelligence** | Deterministic priority + aging fairness + consecutive cap + EWMA + staff reason | Counterfactual FIFO vs. FlowSense analytics charts |
| **Offline & Sync** | Connection status banner, automatic Realtime reconnect & state resync | IndexedDB offline write queue, Service Worker precaching, sync conflict UI |
| **Security & Governance** | Supabase Auth, RBAC (`owner`, `admin`, `staff`), RLS org isolation, Zod validation | Audit log viewer UI, automated PII retention purge jobs |

---

## 5. Non-Functional Requirements Summary

- **Usability:** Mobile-first (`360px`+), high-contrast typography, large touch targets (`>= 44px`), and maximum 2-step QR check-in.
- **Latency:** Token creation and FlowSense Call Next actions respond in `< 1s` under normal network conditions; live updates propagate in `< 2s`.
- **Determinism:** FlowSense outputs must be 100% reproducible given identical queue state and configuration.
- **Privacy:** Public displays and public tracking pages must never leak visitor phone numbers or unrelated visitors' personal names.
- **Cost Efficiency:** Operates within serverless free/starter tiers (Vercel + Supabase).

---

## 6. User Stories & Acceptance Criteria (MVP Priority)

| ID | User Story | Acceptance Criteria | Priority |
| :--- | :--- | :--- | :--- |
| **US-01** | As a **Visitor**, I want to scan a QR code and join a queue without logging in so I can get a token quickly. | Given an active session, selecting a service and submitting creates a `waiting` token and opens `/track/[tokenId]` with token number & wait estimate. | **P0 (MVP)** |
| **US-02** | As **Staff**, I want to issue a manual token for a walk-in visitor so non-smartphone users are served equally. | Staff selects service (and optional priority/emergency), clicks Generate, and receives a sequential token number immediately. | **P0 (MVP)** |
| **US-03** | As **Staff**, I want to click "Call Next" and see *why* a token was chosen so I can trust and explain the order. | FlowSense picks the next eligible token, transitions it to `called`, assigns the staff's counter, and shows `scheduling_explanation`. | **P0 (MVP)** |
| **US-04** | As a **Standard Visitor**, I want protection against endless priority skips so my wait remains bounded. | When a standard token's wait reaches `aging_threshold_minutes` (or `consecutive_priority_cap` triggers), FlowSense selects the standard token ahead of non-emergency priority tokens. | **P0 (MVP)** |
| **US-05** | As a **Visitor in a Waiting Room**, I want to see currently called tokens on a public screen so I know when to walk to a counter. | `/display/[orgSlug]` displays each open counter, current token number, and upcoming tokens, updating automatically without manual refresh. | **P0 (MVP)** |
| **US-06** | As **Staff**, I want to mark a visitor No-Show or Recall them so empty counters do not block the queue. | Staff can Recall (staying `called`, logging event) or mark `no_show`/`skipped`, freeing the counter to call the next visitor. | **P0 (MVP)** |
| **US-07** | As an **Admin**, I want organization data isolated so no other clinic or center can view or alter our queues. | Unauthenticated requests to `/api/staff/*` fail with `401`; cross-org queries return empty/403 via RLS and server guards. | **P0 (MVP)** |
| **US-08** | As **Staff in a Poor-Network Clinic**, I want to keep issuing tokens offline and sync later. | Offline IndexedDB write queue stores tokens with `OFF-*` labels and reconciles safely when online *(Post-MVP Phase 2)*. | **P1 (Phase 2)** |

---

## 7. Feature Prioritization (MoSCoW)

- **Must Have (MVP `< 4h`):** Org/Service/Counter seed + session control, QR check-in, Staff manual token creation, Live tracker, Live public display, Multi-counter staff workspace, FlowSense v1 (Priority + Aging + Emergency + EWMA + Explanation), Auth & RLS isolation.
- **Should Have (Phase 2):** Offline IndexedDB queue & Service Worker sync, Admin CRUD UI for services/staff, Announcements banner, Queue Analytics & FIFO benchmark, Audit Log viewer.
- **Could Have (Phase 3):** SMS/WhatsApp/Web Push alerts, Thermal printer integration, Multi-language i18n, Self-serve SaaS onboarding.
- **Won't Have (v1 Scope):** Payments, EHR/clinical notes, black-box ML models, native mobile apps.

---

## 8. Core Business Rules

1. **Active Session Requirement:** Visitor tokens can only be generated when the target organization/service has an `active` `queue_session` and capacity has not reached `max_capacity` (if set).
2. **Daily Sequence Reset:** Sequential token numbers (`A-001`, `A-002`) are scoped per `queue_session` + `service` prefix so queues reset cleanly each operating day.
3. **Public Priority Restriction:** Public QR self-registration defaults to `standard` (or org-approved self-declared priority categories only if explicitly enabled by service config); `emergency` tokens can **only** be created or escalated by authenticated staff/admins.
4. **Single Active Call per Counter:** A counter in `serving` state should complete, skip, or mark `no_show` on its current token before calling a new token (or explicitly enforce atomic transition).
5. **Valid Duration Sampling:** Only transitions with both `serving_started_at` and `completed_at` within configurable sanity bounds (e.g., 30 seconds to 120 minutes) update the service's EWMA duration.
6. **Immutability of Domain Events:** `service_events` and `audit_logs` are append-only; corrections create new events rather than mutating historical records.
