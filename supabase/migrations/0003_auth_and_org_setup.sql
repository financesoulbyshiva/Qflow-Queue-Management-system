-- QFLOW M1 Migration 0003: Auth Profile Trigger & Organization Signup Bootstrap

-- Automatically create a public.profiles row when a new auth.users user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  derived_name text;
BEGIN
  derived_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(SPLIT_PART(NEW.email, '@', 1), ''),
    'QFLOW User'
  );

  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, derived_name)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Transactional RPC allowing a newly signed-in user to bootstrap their organization + defaults
CREATE OR REPLACE FUNCTION public.bootstrap_organization(
  p_org_name text,
  p_org_type text DEFAULT 'clinic'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_org_id uuid;
  v_base_slug text;
  v_slug text;
  v_suffix text;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NULLIF(TRIM(p_org_name), '') IS NULL THEN
    RAISE EXCEPTION 'Organization name is required';
  END IF;

  v_base_slug := REGEXP_REPLACE(LOWER(TRIM(p_org_name)), '[^a-z0-9]+', '-', 'g');
  v_base_slug := TRIM(BOTH '-' FROM v_base_slug);
  IF v_base_slug = '' THEN
    v_base_slug := 'org';
  END IF;

  v_suffix := SUBSTRING(REPLACE(gen_random_uuid()::text, '-', ''), 1, 5);
  v_slug := v_base_slug || '-' || v_suffix;

  INSERT INTO public.profiles (id, full_name)
  VALUES (v_user_id, 'Organization Owner')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.organizations (name, slug, org_type)
  VALUES (TRIM(p_org_name), v_slug, p_org_type)
  RETURNING id INTO v_org_id;

  INSERT INTO public.organization_members (organization_id, user_id, role)
  VALUES (v_org_id, v_user_id, 'owner');

  -- Provision one default service, one counter, and one active session so staff can start immediately
  INSERT INTO public.services (organization_id, name, code_prefix, default_service_minutes)
  VALUES (v_org_id, 'General Queue', 'A', 8.0);

  INSERT INTO public.counters (organization_id, name, code, status)
  VALUES (v_org_id, 'Counter 01', 'C1', 'open');

  INSERT INTO public.queue_sessions (organization_id, session_date, status, opened_by)
  VALUES (v_org_id, CURRENT_DATE, 'active', v_user_id);

  INSERT INTO public.audit_logs (organization_id, actor_user_id, actor_role, action, resource_type, resource_id)
  VALUES (v_org_id, v_user_id, 'owner', 'organization.bootstrapped', 'organizations', v_org_id);

  RETURN v_org_id;
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_organization(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bootstrap_organization(text, text) TO authenticated;
