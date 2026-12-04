-- QFLOW Demo Seed Data (Idempotent for initial testing — OPEN-002)
-- Creates one demo clinic organization, two services, two counters, and an active session.

INSERT INTO public.organizations (id, name, slug, org_type, timezone, settings)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'City Care Clinic',
  'city-care-clinic',
  'clinic',
  'Asia/Kolkata',
  '{"allow_public_priority_select": true, "pii_retention_hours": 24}'::jsonb
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.services (id, organization_id, name, code_prefix, description, default_service_minutes, aging_threshold_minutes, consecutive_priority_cap, max_capacity)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111111',
    'General Consultation',
    'A',
    'Outpatient general physician consultation',
    8.0,
    25,
    2,
    60
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111111',
    'Priority & Senior Desk',
    'P',
    'Senior citizens, expectant mothers, and mobility support',
    6.0,
    25,
    2,
    30
  )
ON CONFLICT (organization_id, code_prefix) DO NOTHING;

INSERT INTO public.counters (id, organization_id, name, code, supported_service_ids, status)
VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    '11111111-1111-4111-8111-111111111111',
    'Counter 01',
    'C1',
    ARRAY['22222222-2222-4222-8222-222222222201']::uuid[],
    'open'
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '11111111-1111-4111-8111-111111111111',
    'Counter 02',
    'C2',
    ARRAY['22222222-2222-4222-8222-222222222201','22222222-2222-4222-8222-222222222202']::uuid[],
    'open'
  )
ON CONFLICT (organization_id, code) DO NOTHING;

INSERT INTO public.queue_sessions (id, organization_id, session_date, status, current_sequence)
VALUES (
  '44444444-4444-4444-8444-444444444401',
  '11111111-1111-4111-8111-111111111111',
  CURRENT_DATE,
  'active',
  0
)
ON CONFLICT DO NOTHING;
