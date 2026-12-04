# QFLOW — Smart Queue Management Platform

**Tagline:** *Less Waiting. Smarter Flow.*

> **Project Status:** Documentation & Architecture Phase (Application code not yet initialized).  
> All technology choices, schemas, and API contracts below represent the **proposed engineering baseline** prior to implementation.

---

## Product Introduction

**QFLOW** is a low-cost, responsive, and configurable queue management platform built for resource-constrained environments and visitors with varying levels of digital literacy. It replaces chaotic physical waiting lines, paper slips, and opaque FIFO queues with QR-assisted check-in, staff-assisted token issuance, live public displays, and deterministic queue intelligence (**FlowSense**).

Target environments include:
- Small clinics and diagnostic centers
- Hospitals and outpatient departments (OPDs)
- Temples and darshan counters
- Public service centers and municipal offices
- Small businesses with customer waiting lines

---

## Core Capabilities

| Capability | Status (Proposed vs. MVP) | Description |
| :--- | :--- | :--- |
| Organization & Service Management | **MVP (Seeded/Basic CRUD)** | Multi-tenant organization profiles, configurable services, and prefix codes |
| Visitor Queue Registration & QR Entry | **MVP** | Zero-login mobile check-in via QR code or direct URL |
| Manual Staff Token Generation | **MVP** | Rapid walk-in token creation for visitors without smartphones |
| Live Token Tracking | **MVP** | Real-time visitor status page showing queue position and wait estimate |
| Multiple Counters & Staff Dashboard | **MVP** | Counter assignment, Call Next, Recall, Complete, Skip, and No-Show actions |
| Live Public Queue Display | **MVP** | TV/tablet-friendly board showing currently serving and upcoming tokens |
| **FlowSense** Queue Intelligence (v1) | **MVP** | Deterministic priority scheduling, starvation prevention, EWMA wait-time prediction, and staff explanations |
| Role-Based Access Control (RBAC) | **MVP (Core Roles)** | Supabase Auth + Row Level Security (RLS) isolating tenant data |
| Offline-First Local Queue & Sync | **Phase 2 (Post-MVP)** | IndexedDB mutation queue, Service Worker caching, and conflict-safe sync |
| Visitor Notifications (SMS/WhatsApp/Push) | **Phase 2 / 3 (Post-MVP)** | Opt-in alerts; MVP relies on live web tracking and in-browser sound/visual cues |
| Queue Analytics & Audit Log Viewer | **Phase 2 (Post-MVP)** | Historical throughput, FlowSense vs. FIFO benchmarks, and admin audit UI |

---

## Proposed Technology Stack

| Layer | Proposed Technology | Notes |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS | Mobile-first responsive UI; `lucide-react` icons; minimal `framer-motion` respecting reduced motion |
| **Backend** | Next.js Route Handlers / Server Actions (Node.js runtime) | Server-side Zod validation, rate limiting, and privileged public token creation |
| **Database & Auth** | Supabase (PostgreSQL, Supabase Auth, Supabase Realtime) | Multi-tenant RLS isolation and real-time display/tracker updates |
| **Validation** | Zod | Shared request, response, and environment schema validation |
| **Offline Layer** | IndexedDB + Service Workers *(Phase 2)* | Proposed local queue buffer and background reconciliation |
| **Visual Design** | Google Stitch (`qflow_design_system.md` + `01`–`10`) | Locked editorial design system (`#FAF8F5` / `#183B2B`, `Manrope` / `Inter` / `Geist Mono`) |
| **Hosting** | Vercel (Frontend/API) + Supabase Cloud (DB/Auth/Realtime) | Low-cost serverless deployment |

---

## Planned Project Structure

> **Note:** The source directories below (`src/`, `supabase/`) do not exist yet; only `README.md` and `docs/` are present during this documentation phase.

```text
QFlow-Queue Management System/
├── README.md
├── docs/
│   ├── PROJECT.md
│   ├── PRD.md
│   ├── TRD.md
│   ├── SRS.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_SPECIFICATION.md
│   ├── UI_UX_SPECIFICATION.md
│   ├── QUEUE_ENGINE.md
│   ├── SECURITY.md
│   ├── TESTING.md
│   ├── DEPLOYMENT.md
│   ├── DEVELOPMENT_ROADMAP.md
│   └── DECISIONS.md
├── src/                      # (Planned) Next.js App Router application
├── supabase/                 # (Planned) SQL migrations & seed scripts
├── package.json              # (Planned) Dependencies & scripts
└── .env.example              # (Planned) Environment variable template
```

---

## Setup Instructions & Environment Configuration (Planned)

Full step-by-step setup, Supabase initialization, and production deployment procedures are documented in [DEPLOYMENT.md](./docs/DEPLOYMENT.md).

Once the Next.js codebase is initialized, local setup will follow these steps:
1. Install Node.js (v20 LTS+) and package dependencies (`npm install`).
2. Configure `.env.local` using the template variables defined in [DEPLOYMENT.md](./docs/DEPLOYMENT.md#environment-variables) (Supabase URL, anon key, server-only service role key, and app URL).
3. Apply SQL migrations and seed data to Supabase PostgreSQL (see [DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md)).
4. Start the local development server.

---

## Planned Development Commands

> These commands apply once `package.json` is scaffolded during Phase 1 implementation.

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Create production build and verify TypeScript/bundle |
| `npm run start` | Run compiled production server locally |
| `npm run lint` | Run ESLint checks |
| `npm test` | Run unit and FlowSense queue-engine tests |

---

## Documentation Navigation

| Document | Purpose |
| :--- | :--- |
| [Project Charter & Overview](./docs/PROJECT.md) | Vision, mission, problem statement, stakeholders, scope, and constraints |
| [Product Requirements (PRD)](./docs/PRD.md) | Personas, user journeys, stories, MVP vs. future scope, business rules |
| [Technical Requirements (TRD)](./docs/TRD.md) | Stack evaluation, offline/realtime constraints, compatibility, performance |
| [Software Requirements (SRS)](./docs/SRS.md) | Formal `FR-*` and `NFR-*` specs, external interfaces, traceability |
| [System Architecture](./docs/SYSTEM_ARCHITECTURE.md) | Component boundaries, Mermaid architecture & data-flow diagrams, sync design |
| [Database Schema](./docs/DATABASE_SCHEMA.md) | ERD, 11 core tables, indexes, RLS policies, migration & seed strategy |
| [API Specification](./docs/API_SPECIFICATION.md) | REST endpoints, Zod schemas, auth rules, error codes, Realtime events |
| [UI/UX Specification](./docs/UI_UX_SPECIFICATION.md) | Brand identity, anti-AI-slop rules, Stitch tokens, accessibility, screens `01`–`10` |
| [FlowSense Queue Engine](./docs/QUEUE_ENGINE.md) | Deterministic priority, fairness, aging, EWMA wait prediction, pseudocode |
| [Security Architecture](./docs/SECURITY.md) | Auth, RBAC, RLS isolation, rate limiting, PII privacy, audit logging |
| [Testing Strategy](./docs/TESTING.md) | Unit, FlowSense simulation, RLS, offline/sync, E2E, and acceptance tests |
| [Deployment Guide](./docs/DEPLOYMENT.md) | Accounts, env vars, migrations, Vercel/Supabase deployment, rollback |
| [Development Roadmap](./docs/DEVELOPMENT_ROADMAP.md) | `<4h` MVP execution plan, phases, milestones, and deferred enhancements |
| [Architecture Decisions (ADR)](./docs/DECISIONS.md) | Recorded technical decisions, alternatives, and open questions |

---

## Current Development Status

- **Current Phase:** Phase 0 — Engineering Documentation Foundation (**Complete** once this documentation suite is reviewed).
- **Codebase Status:** Empty repository (`src/` and database migrations not yet created).
- **Design Status:** Complete Google Stitch design system and screens `01`–`10` locked in [UI_UX_SPECIFICATION.md](./docs/UI_UX_SPECIFICATION.md).
- **Next Milestone:** Resolve open decisions in [DECISIONS.md](./docs/DECISIONS.md) and execute the `<4h` MVP build plan in [DEVELOPMENT_ROADMAP.md](./docs/DEVELOPMENT_ROADMAP.md).
