-- QFLOW M1 Migration 0002: Row Level Security (RLS) & Tenant Isolation
-- Follows docs/DATABASE_SCHEMA.md, docs/SECURITY.md, and Supabase RLS best practices.

CREATE SCHEMA IF NOT EXISTS private;

-- Private security-definer membership helper (never exposed via PostgREST)
CREATE OR REPLACE FUNCTION private.is_org_member(org_id uuid, allowed_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = org_id
      AND om.user_id = (SELECT auth.uid())
      AND om.is_active = true
      AND om.role = ANY(allowed_roles)
  );
$$;

-- Keep `private` schema hidden from PostgREST anon access; allow authenticated RLS evaluation
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.is_org_member(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_org_member(uuid, text[]) TO authenticated, service_role;

-- Enable RLS on all 11 tables
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. organizations (No anon direct scans; members can read own org, owners/admins can update)
CREATE POLICY organizations_select_member ON public.organizations
  FOR SELECT TO authenticated
  USING ((SELECT private.is_org_member(id, ARRAY['owner','admin','staff','viewer'])));

CREATE POLICY organizations_update_admin ON public.organizations
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_org_member(id, ARRAY['owner','admin'])))
  WITH CHECK ((SELECT private.is_org_member(id, ARRAY['owner','admin'])));

-- 2. profiles (Own profile + active org peers)
CREATE POLICY profiles_select_self_or_peer ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.organization_members om1
      JOIN public.organization_members om2 ON om1.organization_id = om2.organization_id
      WHERE om1.user_id = (SELECT auth.uid())
        AND om1.is_active = true
        AND om2.user_id = profiles.id
        AND om2.is_active = true
    )
  );

CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- 3. organization_members
CREATE POLICY org_members_select_member ON public.organization_members
  FOR SELECT TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff','viewer'])));

CREATE POLICY org_members_insert_admin ON public.organization_members
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])));

CREATE POLICY org_members_update_admin ON public.organization_members
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])))
  WITH CHECK ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])));

CREATE POLICY org_members_delete_owner ON public.organization_members
  FOR DELETE TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner'])));

-- 4. services
CREATE POLICY services_select_member ON public.services
  FOR SELECT TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff','viewer'])));

CREATE POLICY services_manage_admin ON public.services
  FOR ALL TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])))
  WITH CHECK ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])));

-- 5. counters
CREATE POLICY counters_select_member ON public.counters
  FOR SELECT TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff','viewer'])));

CREATE POLICY counters_update_staff ON public.counters
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff'])))
  WITH CHECK ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff'])));

CREATE POLICY counters_insert_delete_admin ON public.counters
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])));

CREATE POLICY counters_delete_admin ON public.counters
  FOR DELETE TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])));

-- 6. queue_sessions
CREATE POLICY queue_sessions_select_member ON public.queue_sessions
  FOR SELECT TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff','viewer'])));

CREATE POLICY queue_sessions_manage_admin ON public.queue_sessions
  FOR ALL TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])))
  WITH CHECK ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])));

-- 7. queue_tokens (Zero anon direct access; staff+ can read/insert/update own org)
CREATE POLICY queue_tokens_select_member ON public.queue_tokens
  FOR SELECT TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff','viewer'])));

CREATE POLICY queue_tokens_insert_staff ON public.queue_tokens
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff'])));

CREATE POLICY queue_tokens_update_staff ON public.queue_tokens
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff'])))
  WITH CHECK ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff'])));

-- 8. service_events (Append-only for staff+)
CREATE POLICY service_events_select_member ON public.service_events
  FOR SELECT TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff','viewer'])));

CREATE POLICY service_events_insert_staff ON public.service_events
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff'])));

-- 9. announcements
CREATE POLICY announcements_select_member ON public.announcements
  FOR SELECT TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff','viewer'])));

CREATE POLICY announcements_manage_admin ON public.announcements
  FOR ALL TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])))
  WITH CHECK ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])));

-- 10. notification_preferences
CREATE POLICY notif_prefs_select_own_or_admin ON public.notification_preferences
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT private.is_org_member(organization_id, ARRAY['owner','admin']))
  );

CREATE POLICY notif_prefs_manage_own ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (SELECT private.is_org_member(organization_id, ARRAY['owner','admin','staff','viewer']))
  );

-- 11. audit_logs (Admin/owner read-only; inserts via server/service_role)
CREATE POLICY audit_logs_select_admin ON public.audit_logs
  FOR SELECT TO authenticated
  USING ((SELECT private.is_org_member(organization_id, ARRAY['owner','admin'])));
