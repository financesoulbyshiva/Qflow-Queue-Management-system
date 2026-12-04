-- QFLOW M1 Migration 0001: Core 11-Table Schema & Performance Indexes
-- Follows docs/DATABASE_SCHEMA.md and Supabase Postgres best practices.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Organizations (Multi-tenant root)
CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  org_type text NOT NULL CHECK (org_type IN ('clinic', 'hospital', 'temple', 'public_service', 'business', 'other')),
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Organization Members (RBAC join table)
CREATE TABLE IF NOT EXISTS public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'staff', 'viewer')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

-- 4. Services (Configurable queues / departments)
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  code_prefix text NOT NULL CHECK (char_length(code_prefix) BETWEEN 1 AND 4),
  description text NULL,
  default_service_minutes numeric(6,2) NOT NULL DEFAULT 8.0 CHECK (default_service_minutes > 0),
  ewma_service_minutes numeric(6,2) NULL CHECK (ewma_service_minutes IS NULL OR ewma_service_minutes > 0),
  aging_threshold_minutes integer NOT NULL DEFAULT 25 CHECK (aging_threshold_minutes > 0),
  consecutive_priority_cap integer NOT NULL DEFAULT 2 CHECK (consecutive_priority_cap >= 1),
  consecutive_priority_count integer NOT NULL DEFAULT 0 CHECK (consecutive_priority_count >= 0),
  auto_hold_skipped_minutes integer NOT NULL DEFAULT 15 CHECK (auto_hold_skipped_minutes >= 0),
  max_capacity integer NULL CHECK (max_capacity IS NULL OR max_capacity > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, code_prefix)
);

-- 5. Counters (Physical/logical service desks)
CREATE TABLE IF NOT EXISTS public.counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  supported_service_ids uuid[] NOT NULL DEFAULT '{}',
  current_staff_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'closed' CHECK (status IN ('open', 'paused', 'closed')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, code)
);

-- 6. Queue Sessions (Daily / shift sequence reset boundary)
CREATE TABLE IF NOT EXISTS public.queue_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  session_date date NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('scheduled', 'active', 'paused', 'closed')),
  current_sequence integer NOT NULL DEFAULT 0 CHECK (current_sequence >= 0),
  opened_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz NULL
);

-- 7. Queue Tokens (Active and historical visitor tokens)
CREATE TABLE IF NOT EXISTS public.queue_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.queue_sessions(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  counter_id uuid NULL REFERENCES public.counters(id) ON DELETE SET NULL,
  token_number text NOT NULL,
  sequence_number integer NOT NULL,
  visitor_name text NULL,
  visitor_phone text NULL,
  entry_channel text NOT NULL CHECK (entry_channel IN ('qr', 'walk_in_staff', 'web', 'offline_sync')),
  priority_class text NOT NULL DEFAULT 'standard' CHECK (priority_class IN ('emergency', 'priority', 'standard')),
  priority_reason text NULL,
  accessibility_needs boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'called', 'serving', 'completed', 'skipped', 'cancelled', 'no_show')),
  estimated_wait_seconds integer NULL,
  scheduling_score numeric(10,2) NULL,
  scheduling_explanation text NULL,
  check_in_at timestamptz NOT NULL DEFAULT now(),
  called_at timestamptz NULL,
  serving_started_at timestamptz NULL,
  completed_at timestamptz NULL,
  created_by_staff_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  client_offline_id uuid NULL,
  sync_status text NOT NULL DEFAULT 'synced' CHECK (sync_status IN ('synced', 'pending', 'conflict')),
  UNIQUE (session_id, token_number)
);

-- 8. Service Events (Immutable queue lifecycle & FlowSense log)
CREATE TABLE IF NOT EXISTS public.service_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  token_id uuid NOT NULL REFERENCES public.queue_tokens(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.queue_sessions(id) ON DELETE CASCADE,
  counter_id uuid NULL REFERENCES public.counters(id) ON DELETE SET NULL,
  actor_user_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN ('created', 'called', 'recalled', 'started_serving', 'completed', 'skipped', 'cancelled', 'no_show', 'priority_escalated', 'reassigned')),
  previous_status text NULL,
  new_status text NOT NULL,
  reason text NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Announcements (Phase 2 public display banners)
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  session_id uuid NULL REFERENCES public.queue_sessions(id) ON DELETE SET NULL,
  title text NOT NULL,
  message text NOT NULL,
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'urgent')),
  is_active boolean NOT NULL DEFAULT true,
  starts_at timestamptz NULL,
  ends_at timestamptz NULL,
  created_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Notification Preferences (Phase 2/3 opt-in alerts)
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  token_id uuid NULL REFERENCES public.queue_tokens(id) ON DELETE CASCADE,
  user_id uuid NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('in_app', 'web_push', 'sms', 'whatsapp')),
  destination_masked text NULL,
  threshold_positions_ahead integer NOT NULL DEFAULT 2 CHECK (threshold_positions_ahead >= 0),
  is_enabled boolean NOT NULL DEFAULT true,
  consent_given_at timestamptz NULL
);

-- 11. Audit Logs (Security, RBAC & admin trail)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_user_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid NULL,
  changes jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_hash text NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Critical Indexes (including FK & RLS lookup coverage)
CREATE UNIQUE INDEX IF NOT EXISTS idx_queue_sessions_active_org
  ON public.queue_sessions (organization_id)
  WHERE status IN ('active', 'paused');

CREATE INDEX IF NOT EXISTS idx_queue_sessions_org_date
  ON public.queue_sessions (organization_id, session_date DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_queue_tokens_offline_id
  ON public.queue_tokens (organization_id, client_offline_id)
  WHERE client_offline_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_queue_tokens_active_scheduling
  ON public.queue_tokens (organization_id, session_id, status, priority_class, check_in_at)
  WHERE status = 'waiting';

CREATE INDEX IF NOT EXISTS idx_queue_tokens_counter_active
  ON public.queue_tokens (counter_id, status)
  WHERE status IN ('called', 'serving');

CREATE INDEX IF NOT EXISTS idx_queue_tokens_service_id
  ON public.queue_tokens (service_id);

CREATE INDEX IF NOT EXISTS idx_service_events_token
  ON public.service_events (token_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_service_events_org_session
  ON public.service_events (organization_id, session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_members_user_org
  ON public.organization_members (user_id, organization_id)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_services_org
  ON public.services (organization_id)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_counters_org
  ON public.counters (organization_id);

CREATE INDEX IF NOT EXISTS idx_announcements_org_active
  ON public.announcements (organization_id, is_active);

CREATE INDEX IF NOT EXISTS idx_notif_prefs_token
  ON public.notification_preferences (token_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_org_time
  ON public.audit_logs (organization_id, created_at DESC);
