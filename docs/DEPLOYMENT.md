# QFLOW — Deployment & Operations Guide

> **Related Documents:** [TRD](./TRD.md) | [Database Schema](./DATABASE_SCHEMA.md) | [Security](./SECURITY.md) | [Development Roadmap](./DEVELOPMENT_ROADMAP.md)

> **Security Rule:** Never commit real API keys, database passwords, or `SUPABASE_SERVICE_ROLE_KEY` values to Markdown files or Git. All values below are placeholder templates.

---

## 1. Required Accounts & Services

| Service | Purpose | Tier / Notes |
| :--- | :--- | :--- |
| **GitHub** (or Git host) | Source control and CI/CD trigger | Free tier |
| **Supabase** | Managed PostgreSQL, Auth, Realtime | Free tier sufficient for MVP & pilot venues |
| **Vercel** | Next.js frontend & serverless API hosting | Hobby/Pro tier |
| **Upstash Redis** *(Optional / Phase 2)* | Distributed rate limiting across serverless nodes | Pending `OPEN-004` decision |

---

## 2. Environment Variables (Template)

Create `.env.local` locally (ignored by `.gitignore`) and configure identical keys in Vercel Project Settings:

```env
# Public (Safe for browser bundle)
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Server-Only (NEVER prefix with NEXT_PUBLIC_)
SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>
AUDIT_IP_SALT=<random-32-byte-hex-string>
```

*(Future Phase 2/3 variables such as `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, or SMS provider keys will be added here only when those features are implemented.)*

---

## 3. Local Development Setup (Planned)

1. **Prerequisites:** Node.js v20 LTS+, `npm` (or `pnpm`), and optionally Supabase CLI (`supabase`) for local Postgres testing.
2. **Install Dependencies:**
   ```bash
   npm install
   ```
3. **Configure Environment:** Copy `.env.example` to `.env.local` and populate Supabase project keys.
4. **Run Development Server:**
   ```bash
   npm run dev
   ```
   Application serves at `http://localhost:3000`.

---

## 4. Database Initialization & SQL Migrations

### Option A: Supabase CLI (Recommended)
1. Link repository to Supabase project (`supabase link --project-ref <ref>`).
2. Apply ordered migrations from `supabase/migrations/`:
   ```bash
   supabase db push
   ```
3. Load initial demo/seed data (`supabase/seed.sql`) in non-production environments to provision an initial organization, services, counters, and active session.

### Option B: Supabase SQL Editor (Rapid `<4h` MVP Setup)
1. Execute `0001_initial_schema.sql`, `0002_rls_policies.sql`, and `0003_atomic_queue_rpcs.sql` sequentially in the Supabase SQL Editor.
2. Create initial admin user via Supabase Auth Dashboard, then insert corresponding `profiles` and `organization_members` (`role = 'owner'`) rows.

---

## 5. Production Deployment (Vercel + Supabase)

1. **Pre-Deploy Build Verification:**
   ```bash
   npm run lint
   npm test
   npm run build
   ```
   Verify `npm run build` compiles with zero TypeScript errors and confirm `SUPABASE_SERVICE_ROLE_KEY` does not appear in `.next/static/` client bundles.
2. **Vercel Setup:**
   - Import Git repository into Vercel.
   - Set Environment Variables for `Production` and `Preview` environments (use separate Supabase staging project for `Preview` if available).
   - Set `NEXT_PUBLIC_APP_URL` to the production domain (`https://qflow.example.com`).
3. **Supabase Auth Redirect URLs:**
   - Add `https://<your-production-domain>/**` to Supabase Auth -> URL Configuration -> Redirect URLs.
4. **Domain Configuration:**
   - Configure custom domain in Vercel DNS (`A`/`CNAME`), verify automatic TLS certificate provisioning, and test QR URLs (`/q/[orgSlug]`) on mobile cellular data.

---

## 6. Monitoring & Health Checks

- **Application Health Endpoint:** Add lightweight `GET /api/health` checking server readiness (and optionally DB reachability without leaking secrets).
- **Vercel Logs:** Monitor serverless function errors (`5xx`) and cold-start latency.
- **Supabase Dashboard:** Monitor PostgreSQL connection pool usage, Realtime active connections, and slow queries (`pg_stat_statements`).
- **Operational Alerting (Phase 2):** Error tracking (e.g., Sentry) and uptime pings on `/api/health`.

---

## 7. Rollback & Recovery Procedures

### Application Rollback (Vercel)
- Every deployment is immutable. If a release introduces regressions, promote the previous known-good deployment in **Vercel -> Deployments -> Instant Rollback**.

### Database Rollback
- **Never** drop production tables blindly. Write forward-fix migrations (`0004_fix_*.sql`) whenever possible.
- Before applying breaking schema changes, verify a manual or automated Supabase snapshot backup exists.
- If a bad migration corrupts data, restore from Supabase Point-in-Time Recovery / daily backup and re-apply verified migrations.
