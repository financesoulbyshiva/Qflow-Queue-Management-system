# QFLOW — Project Overview

> **Related Documents:** [PRD](./PRD.md) | [Development Roadmap](./DEVELOPMENT_ROADMAP.md) | [Architecture Decisions](./DECISIONS.md)

---

## 1. Project Overview

**QFLOW** (*Less Waiting. Smarter Flow.*) is a configurable, web-first smart queue management platform designed for physical service venues where long queues, unclear wait times, and manual token slips degrade visitor experience and staff efficiency.

Unlike expensive enterprise kiosk suites or rigid appointment-only tools, QFLOW combines zero-login QR check-in, rapid staff-assisted token issuance, multi-counter orchestration, live public displays, and **FlowSense**—a deterministic, explainable queue scheduling and wait-time estimation engine.

---

## 2. Vision and Mission

- **Vision:** Make calm, fair, and transparent waiting experiences accessible to every clinic, temple, public office, and neighborhood business regardless of budget or technical infrastructure.
- **Mission:** Deliver a lightweight, configurable queue platform that works smoothly on low-end smartphones, supports visitors without smartphones through staff-assisted tokens, prevents standard-visitor starvation under priority rules, and degrades gracefully under unreliable network conditions.

---

## 3. Problem Statement

Physical queues in small clinics, hospital OPDs, temples, public service centers, and local businesses suffer from five recurring operational failures:

1. **Opaque Waiting Times:** Visitors stand in crowded waiting areas for hours with no reliable estimate of when they will be served.
2. **Manual Overhead & Errors:** Paper tokens, clipboards, and shouted names cause skipped turns, disputes, and heavy cognitive load on reception staff.
3. **Unfair Priority Handling:** Ad-hoc handling of urgent cases, elderly visitors, or appointments often starves standard walk-in visitors without transparent rules or accountability.
4. **Digital Exclusion:** Purely app-based or login-walled booking tools exclude elderly visitors, feature-phone users, and visitors with low digital literacy.
5. **Infrastructure Fragility:** Many target venues operate on congested mobile data, unstable Wi-Fi, and low-cost tablets or shared displays.

---

## 4. Target Users & Organizations

| Organization Type | Typical Queue Characteristics |
| :--- | :--- |
| **Small Clinics** | Single or dual doctor rooms; walk-ins mixed with urgent/follow-up cases |
| **Hospitals & OPDs** | Multiple departments/services, triage priority classes, high daily volume |
| **Temples & Darshan Counters** | High-throughput queues, special/senior darshan lanes, public display boards |
| **Public Service Centers** | Multi-counter document desks, citizen walk-ins, strict fairness expectations |
| **Small Businesses** | Service bays, repair desks, billing counters, salons, pharmacies |

---

## 5. Stakeholders

| Stakeholder | Role & Interest |
| :--- | :--- |
| **Organization Owner / Admin** | Configures services, counters, priority policies, staff roles, and operational hours |
| **Counter Staff / Receptionist** | Generates manual tokens, calls next visitor, handles emergencies, recalls/skips no-shows |
| **Visitors / Citizens / Patients** | Joins queue via QR or staff desk, tracks live turn status, experiences fair wait times |
| **Public Display Viewers** | Waiting-room crowd monitoring shared TV/tablet display boards |
| **Engineering / Operations Team** | Maintains multi-tenant isolation, uptime, data privacy, and deployment pipeline |

---

## 6. Core Use Cases

1. **UC-01 — QR Self Check-In:** A visitor scans a printed QR code at the entrance, selects a service on their mobile browser (without installing an app or creating an account), and receives a live digital token.
2. **UC-02 — Staff-Assisted Walk-In Registration:** A visitor without a smartphone approaches the reception desk; staff generate a token in seconds and hand over a token number (or printed slip in future phases).
3. **UC-03 — FlowSense Priority & Fair Calling:** A counter staff member clicks **Call Next**; FlowSense deterministically selects the next token balancing emergency overrides, priority classes, and waiting-duration fairness, and displays *why* that token was chosen.
4. **UC-04 — Live Public Display Board:** A wall-mounted TV or tablet displays currently serving tokens per counter, active announcements, and upcoming queue tokens in real time.
5. **UC-05 — Multi-Counter Load Balancing:** Multiple counters serve one or more services simultaneously, dynamically updating estimated wait times as counters open, pause, or close.
6. **UC-06 — Offline-Resilient Operation *(Target Architecture — Phase 2 Sync)*:** Staff can continue issuing and advancing tokens during temporary internet drops and reconcile state cleanly upon reconnection.

---

## 7. Product Scope

### In-Scope (Full Product Vision)
- Multi-tenant organization, service, counter, and daily session management
- QR code and web link visitor registration + manual staff token issuance
- Real-time token tracking page and live public display mode
- Multi-counter staff dashboard with RBAC
- **FlowSense** deterministic scheduling, fairness protection, starvation prevention, EWMA wait-time estimation, and scheduling explanations
- Queue analytics and comparative FlowSense vs. FIFO reporting
- Visitor notifications (in-app/browser alerts in MVP; external channels in later phases)
- Offline-first local operation and synchronization
- Audit logging and privacy/retention controls

### Out-of-Scope (Explicitly Excluded from QFLOW v1)
- Payment gateway / online fee collection or ticketing commerce
- Electronic Health Records (EHR), clinical diagnostics, or prescription management
- Native iOS / Android mobile applications (web-first PWA approach only)
- Black-box machine learning / AI forecasting models (v1 uses transparent, deterministic algorithms)
- Automated outbound telephony / IVR voice calls
- Biometric or Aadhaar/national-ID hardware verification

> **MVP Scope Note:** Because the initial build has a strict **under-4-hour** constraint, Phase 1 delivers a focused, production-clean vertical slice. See [Development Roadmap](./DEVELOPMENT_ROADMAP.md) for the exact MVP vs. Post-MVP boundary.

---

## 8. Unique Selling Propositions (USPs)

1. **FlowSense Explainable Scheduling:** Every priority call, fairness promotion, and wait estimate is deterministic and accompanied by a plain-language reason visible to staff—eliminating "black box" distrust.
2. **Starvation-Proof Fairness:** Hard aging thresholds and consecutive-priority caps ensure standard walk-in visitors are never indefinitely pushed back by priority entries.
3. **Zero-App, Dual-Channel Entry:** Works equally well for smartphone QR users and zero-smartphone walk-in visitors via one-click staff registration.
4. **Configurable Multi-Domain Workflows:** One data model adapts to clinics, temples, municipal desks, and retail queues via service prefixes, priority rules, and counter mappings.
5. **Built for Constrained Environments:** Lightweight payload, low-bandwidth real-time updates, and planned offline-first local continuity.

---

## 9. Project Constraints

| Constraint | Impact |
| :--- | :--- |
| **Time Constraint (`< 4 hours` for MVP)** | Requires strict prioritization; offline IndexedDB write-sync, SMS gateways, and historical analytics must be deferred to Phase 2 |
| **Low-Cost Hosting Requirement** | Architecture must run comfortably within Vercel + Supabase free/low-tier quotas |
| **Low-Literacy & Low-Device Accessibility** | UI must use high contrast, large touch targets, minimal required form fields, and clear visual token badges |
| **Visual Source of Truth** | Exact UI layout and design tokens are locked to the Google Stitch bundle (`qflow_design_system.md` + screens `01`–`10`) |
| **No Fabricated AI Claims** | All FlowSense documentation and UI copy must accurately describe deterministic heuristics/EWMA, not ML/AI |

---

## 10. Success Criteria

1. **Operational Speed:** Staff can issue a walk-in token or call the next visitor in under 5 seconds (<= 2 clicks).
2. **Zero-Friction Check-In:** A visitor can scan a QR code and obtain a tracked token without login in under 30 seconds.
3. **Fairness Guarantee:** Zero standard tokens remain starved beyond the configured `aging_threshold_minutes` when counters are active and no emergencies are blocking.
4. **Tenant Isolation:** 100% of organization data is isolated via PostgreSQL RLS and server-side authorization checks.
5. **MVP Delivery:** Core end-to-end flow (Org/Service setup -> QR/Manual token -> Staff FlowSense Call Next -> Live Tracker & Public Display) runs reliably within the `< 4 hour` build window.
