-- QFLOW M2 Migration 0004: Atomic Queue Operations & FlowSense PostgreSQL RPCs

-- 1. Atomic Token Issuance (locks active session row to prevent duplicate sequences)
CREATE OR REPLACE FUNCTION public.issue_queue_token(
  p_org_id uuid,
  p_service_id uuid,
  p_entry_channel text,
  p_priority_class text DEFAULT 'standard',
  p_visitor_name text DEFAULT NULL,
  p_visitor_phone text DEFAULT NULL,
  p_priority_reason text DEFAULT NULL,
  p_accessibility_needs boolean DEFAULT false,
  p_estimated_wait_seconds integer DEFAULT NULL,
  p_created_by_staff_id uuid DEFAULT NULL,
  p_client_offline_id uuid DEFAULT NULL
)
RETURNS TABLE (
  token_id uuid,
  session_id uuid,
  token_number text,
  sequence_number integer,
  status text,
  priority_class text,
  check_in_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_session_id uuid;
  v_next_seq integer;
  v_prefix text;
  v_max_capacity integer;
  v_active_count integer;
  v_token_number text;
  v_token_id uuid;
  v_check_in timestamptz;
  v_existing RECORD;
BEGIN
  -- Idempotency check if client_offline_id provided
  IF p_client_offline_id IS NOT NULL THEN
    SELECT qt.id, qt.session_id, qt.token_number, qt.sequence_number, qt.status, qt.priority_class, qt.check_in_at
    INTO v_existing
    FROM public.queue_tokens qt
    WHERE qt.organization_id = p_org_id
      AND qt.client_offline_id = p_client_offline_id;

    IF FOUND THEN
      RETURN QUERY SELECT
        v_existing.id, v_existing.session_id, v_existing.token_number,
        v_existing.sequence_number, v_existing.status, v_existing.priority_class, v_existing.check_in_at;
      RETURN;
    END IF;
  END IF;

  -- Lock active session row
  SELECT qs.id, qs.current_sequence
  INTO v_session_id, v_next_seq
  FROM public.queue_sessions qs
  WHERE qs.organization_id = p_org_id
    AND qs.status = 'active'
  FOR UPDATE;

  IF v_session_id IS NULL THEN
    RAISE EXCEPTION 'SESSION_CLOSED';
  END IF;

  -- Verify active service in this organization
  SELECT s.code_prefix, s.max_capacity
  INTO v_prefix, v_max_capacity
  FROM public.services s
  WHERE s.id = p_service_id
    AND s.organization_id = p_org_id
    AND s.is_active = true
  FOR SHARE;

  IF v_prefix IS NULL THEN
    RAISE EXCEPTION 'SERVICE_NOT_FOUND';
  END IF;

  IF v_max_capacity IS NOT NULL THEN
    SELECT COUNT(*)
    INTO v_active_count
    FROM public.queue_tokens qt
    WHERE qt.session_id = v_session_id
      AND qt.service_id = p_service_id
      AND qt.status IN ('waiting', 'called', 'serving');

    IF v_active_count >= v_max_capacity THEN
      RAISE EXCEPTION 'CAPACITY_REACHED';
    END IF;
  END IF;

  v_next_seq := v_next_seq + 1;
  UPDATE public.queue_sessions
  SET current_sequence = v_next_seq
  WHERE id = v_session_id;

  v_token_number := v_prefix || '-' || LPAD(v_next_seq::text, 3, '0');

  INSERT INTO public.queue_tokens (
    organization_id,
    session_id,
    service_id,
    token_number,
    sequence_number,
    visitor_name,
    visitor_phone,
    entry_channel,
    priority_class,
    priority_reason,
    accessibility_needs,
    status,
    estimated_wait_seconds,
    created_by_staff_id,
    client_offline_id
  )
  VALUES (
    p_org_id,
    v_session_id,
    p_service_id,
    v_token_number,
    v_next_seq,
    NULLIF(TRIM(p_visitor_name), ''),
    NULLIF(TRIM(p_visitor_phone), ''),
    p_entry_channel,
    p_priority_class,
    NULLIF(TRIM(p_priority_reason), ''),
    COALESCE(p_accessibility_needs, false),
    'waiting',
    p_estimated_wait_seconds,
    p_created_by_staff_id,
    p_client_offline_id
  )
  RETURNING id, public.queue_tokens.check_in_at INTO v_token_id, v_check_in;

  INSERT INTO public.service_events (
    organization_id,
    token_id,
    session_id,
    actor_user_id,
    event_type,
    previous_status,
    new_status,
    reason,
    metadata
  )
  VALUES (
    p_org_id,
    v_token_id,
    v_session_id,
    p_created_by_staff_id,
    'created',
    NULL,
    'waiting',
    NULLIF(TRIM(p_priority_reason), ''),
    jsonb_build_object('entry_channel', p_entry_channel, 'priority_class', p_priority_class)
  );

  IF p_priority_class = 'emergency' THEN
    INSERT INTO public.audit_logs (
      organization_id,
      actor_user_id,
      action,
      resource_type,
      resource_id,
      changes
    )
    VALUES (
      p_org_id,
      p_created_by_staff_id,
      'token.emergency_created',
      'queue_tokens',
      v_token_id,
      jsonb_build_object('token_number', v_token_number, 'reason', COALESCE(p_priority_reason, ''))
    );
  END IF;

  RETURN QUERY SELECT
    v_token_id,
    v_session_id,
    v_token_number,
    v_next_seq,
    'waiting'::text,
    p_priority_class,
    v_check_in;
END;
$$;

REVOKE ALL ON FUNCTION public.issue_queue_token(uuid, uuid, text, text, text, text, text, boolean, integer, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_queue_token(uuid, uuid, text, text, text, text, text, boolean, integer, uuid, uuid) TO service_role;

-- 2. Atomic FlowSense Call Next RPC (prevents concurrent multi-counter double-claims)
CREATE OR REPLACE FUNCTION public.call_next_token_atomic(
  p_org_id uuid,
  p_counter_id uuid,
  p_actor_user_id uuid,
  p_service_id uuid DEFAULT NULL
)
RETURNS TABLE (
  token_id uuid,
  session_id uuid,
  service_id uuid,
  token_number text,
  priority_class text,
  status text,
  rule_applied text,
  score numeric,
  explanation text,
  called_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_counter RECORD;
  v_session_id uuid;
  v_busy_count integer;
  v_selected RECORD;
  v_rule text;
  v_score numeric(10,2);
  v_explanation text;
  v_wait_mins integer;
  v_now timestamptz := now();
  v_called_at timestamptz;
BEGIN
  -- Lock counter row
  SELECT c.id, c.status, c.supported_service_ids, c.name
  INTO v_counter
  FROM public.counters c
  WHERE c.id = p_counter_id
    AND c.organization_id = p_org_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'COUNTER_NOT_FOUND';
  END IF;

  IF v_counter.status <> 'open' THEN
    RAISE EXCEPTION 'COUNTER_NOT_OPEN';
  END IF;

  -- Active session lookup
  SELECT qs.id INTO v_session_id
  FROM public.queue_sessions qs
  WHERE qs.organization_id = p_org_id
    AND qs.status = 'active'
  LIMIT 1;

  IF v_session_id IS NULL THEN
    RAISE EXCEPTION 'SESSION_CLOSED';
  END IF;

  -- Prevent double-calling if counter already has a called or serving token
  SELECT COUNT(*)
  INTO v_busy_count
  FROM public.queue_tokens qt
  WHERE qt.counter_id = p_counter_id
    AND qt.session_id = v_session_id
    AND qt.status IN ('called', 'serving');

  IF v_busy_count > 0 THEN
    RAISE EXCEPTION 'COUNTER_BUSY';
  END IF;

  -- Lock eligible waiting rows in deterministic order (Stage 1..3 FlowSense)
  -- Stage 1: Emergency
  SELECT qt.*, s.aging_threshold_minutes, s.consecutive_priority_cap, s.consecutive_priority_count
  INTO v_selected
  FROM public.queue_tokens qt
  JOIN public.services s ON s.id = qt.service_id
  WHERE qt.organization_id = p_org_id
    AND qt.session_id = v_session_id
    AND qt.status = 'waiting'
    AND s.is_active = true
    AND (p_service_id IS NULL OR qt.service_id = p_service_id)
    AND (CARDINALITY(v_counter.supported_service_ids) = 0 OR qt.service_id = ANY(v_counter.supported_service_ids))
    AND qt.priority_class = 'emergency'
  ORDER BY qt.check_in_at ASC, qt.sequence_number ASC
  LIMIT 1
  FOR UPDATE OF qt SKIP LOCKED;

  IF FOUND THEN
    v_rule := 'EMERGENCY_OVERRIDE';
    v_score := 10000;
    v_explanation := 'Emergency override: Critical token ' || v_selected.token_number || ' prioritized immediately.';
  ELSE
    -- Stage 2a: Hard Aging Threshold for standard tokens
    SELECT qt.*, s.aging_threshold_minutes, s.consecutive_priority_cap, s.consecutive_priority_count
    INTO v_selected
    FROM public.queue_tokens qt
    JOIN public.services s ON s.id = qt.service_id
    WHERE qt.organization_id = p_org_id
      AND qt.session_id = v_session_id
      AND qt.status = 'waiting'
      AND s.is_active = true
      AND (p_service_id IS NULL OR qt.service_id = p_service_id)
      AND (CARDINALITY(v_counter.supported_service_ids) = 0 OR qt.service_id = ANY(v_counter.supported_service_ids))
      AND qt.priority_class = 'standard'
      AND EXTRACT(EPOCH FROM (v_now - qt.check_in_at)) / 60.0 >= s.aging_threshold_minutes
    ORDER BY qt.check_in_at ASC, qt.sequence_number ASC
    LIMIT 1
    FOR UPDATE OF qt SKIP LOCKED;

    IF FOUND THEN
      v_wait_mins := FLOOR(GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_selected.check_in_at)) / 60.0));
      v_rule := 'AGING_PROMOTION';
      v_score := 5000 + v_wait_mins;
      v_explanation := 'Fairness safeguard: Standard token ' || v_selected.token_number || ' waited ' || v_wait_mins || 'm (limit ' || v_selected.aging_threshold_minutes || 'm), promoted ahead of priority queue.';
    ELSE
      -- Stage 2b: Consecutive Priority Cap
      SELECT qt.*, s.aging_threshold_minutes, s.consecutive_priority_cap, s.consecutive_priority_count
      INTO v_selected
      FROM public.queue_tokens qt
      JOIN public.services s ON s.id = qt.service_id
      WHERE qt.organization_id = p_org_id
        AND qt.session_id = v_session_id
        AND qt.status = 'waiting'
        AND s.is_active = true
        AND (p_service_id IS NULL OR qt.service_id = p_service_id)
        AND (CARDINALITY(v_counter.supported_service_ids) = 0 OR qt.service_id = ANY(v_counter.supported_service_ids))
        AND qt.priority_class = 'standard'
        AND s.consecutive_priority_count >= s.consecutive_priority_cap
      ORDER BY qt.check_in_at ASC, qt.sequence_number ASC
      LIMIT 1
      FOR UPDATE OF qt SKIP LOCKED;

      IF FOUND THEN
        v_wait_mins := FLOOR(GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_selected.check_in_at)) / 60.0));
        v_rule := 'FAIRNESS_RATIO_CAP';
        v_score := 4000 + v_wait_mins;
        v_explanation := 'Fairness ratio: ' || v_selected.consecutive_priority_cap || ' consecutive priority tokens served; serving longest-waiting standard token ' || v_selected.token_number || '.';
      ELSE
        -- Stage 3: Weighted Priority + Linear Aging
        SELECT qt.*, s.aging_threshold_minutes, s.consecutive_priority_cap, s.consecutive_priority_count,
          ROUND(
            (CASE WHEN qt.priority_class = 'priority' THEN 40.0 ELSE 0.0 END) +
            GREATEST(0, EXTRACT(EPOCH FROM (v_now - qt.check_in_at)) / 60.0),
            2
          ) AS computed_score
        INTO v_selected
        FROM public.queue_tokens qt
        JOIN public.services s ON s.id = qt.service_id
        WHERE qt.organization_id = p_org_id
          AND qt.session_id = v_session_id
          AND qt.status = 'waiting'
          AND s.is_active = true
          AND (p_service_id IS NULL OR qt.service_id = p_service_id)
          AND (CARDINALITY(v_counter.supported_service_ids) = 0 OR qt.service_id = ANY(v_counter.supported_service_ids))
        ORDER BY computed_score DESC, qt.check_in_at ASC, qt.sequence_number ASC
        LIMIT 1
        FOR UPDATE OF qt SKIP LOCKED;

        IF NOT FOUND THEN
          RETURN;
        END IF;

        v_wait_mins := FLOOR(GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_selected.check_in_at)) / 60.0));
        v_rule := 'WEIGHTED_PRIORITY_SCORE';
        v_score := v_selected.computed_score;
        v_explanation := 'Selected ' || v_selected.token_number || ' (' || v_selected.priority_class || ', base ' ||
          (CASE WHEN v_selected.priority_class = 'priority' THEN '40' ELSE '0' END) ||
          ' + ' || v_wait_mins || 'm wait = ' || v_score || ' pts).';
      END IF;
    END IF;
  END IF;

  -- Update selected token atomically
  UPDATE public.queue_tokens
  SET
    status = 'called',
    counter_id = p_counter_id,
    called_at = v_now,
    scheduling_score = v_score,
    scheduling_explanation = v_explanation
  WHERE id = v_selected.id
  RETURNING public.queue_tokens.called_at INTO v_called_at;

  -- Update consecutive priority streak on service
  IF v_selected.priority_class = 'priority' THEN
    UPDATE public.services
    SET consecutive_priority_count = consecutive_priority_count + 1
    WHERE id = v_selected.service_id;
  ELSIF v_selected.priority_class = 'standard' THEN
    UPDATE public.services
    SET consecutive_priority_count = 0
    WHERE id = v_selected.service_id;
  END IF;

  -- Log domain event
  INSERT INTO public.service_events (
    organization_id,
    token_id,
    session_id,
    counter_id,
    actor_user_id,
    event_type,
    previous_status,
    new_status,
    reason,
    metadata
  )
  VALUES (
    p_org_id,
    v_selected.id,
    v_session_id,
    p_counter_id,
    p_actor_user_id,
    'called',
    'waiting',
    'called',
    v_explanation,
    jsonb_build_object('rule_applied', v_rule, 'score', v_score)
  );

  RETURN QUERY SELECT
    v_selected.id,
    v_session_id,
    v_selected.service_id,
    v_selected.token_number,
    v_selected.priority_class,
    'called'::text,
    v_rule,
    v_score,
    v_explanation,
    v_called_at;
END;
$$;

REVOKE ALL ON FUNCTION public.call_next_token_atomic(uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.call_next_token_atomic(uuid, uuid, uuid, uuid) TO service_role;

-- 3. Atomic Token Transition RPC (updates token, EWMA on complete, service_events, and audit_logs)
CREATE OR REPLACE FUNCTION public.transition_queue_token_atomic(
  p_org_id uuid,
  p_token_id uuid,
  p_action text,
  p_actor_user_id uuid DEFAULT NULL,
  p_counter_id uuid DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS TABLE (
  token_id uuid,
  session_id uuid,
  service_id uuid,
  token_number text,
  previous_status text,
  new_status text,
  priority_class text,
  ewma_updated boolean,
  new_ewma_minutes numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tok RECORD;
  v_svc RECORD;
  v_prev_status text;
  v_next_status text;
  v_event_type text;
  v_now timestamptz := now();
  v_obs_minutes numeric;
  v_baseline numeric;
  v_next_ewma numeric;
  v_ewma_updated boolean := false;
BEGIN
  SELECT * INTO v_tok
  FROM public.queue_tokens qt
  WHERE qt.id = p_token_id
    AND qt.organization_id = p_org_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'TOKEN_NOT_FOUND';
  END IF;

  v_prev_status := v_tok.status;

  IF p_action = 'start_serving' THEN
    IF v_prev_status <> 'called' THEN RAISE EXCEPTION 'INVALID_STATE_TRANSITION'; END IF;
    v_next_status := 'serving';
    v_event_type := 'started_serving';
    UPDATE public.queue_tokens
    SET status = 'serving',
        serving_started_at = v_now,
        counter_id = COALESCE(p_counter_id, counter_id)
    WHERE id = p_token_id;

  ELSIF p_action = 'complete' THEN
    IF v_prev_status <> 'serving' THEN RAISE EXCEPTION 'INVALID_STATE_TRANSITION'; END IF;
    v_next_status := 'completed';
    v_event_type := 'completed';
    UPDATE public.queue_tokens
    SET status = 'completed',
        completed_at = v_now
    WHERE id = p_token_id;

    -- Update EWMA if observed duration is within [0.5, 120] minutes
    IF v_tok.serving_started_at IS NOT NULL THEN
      v_obs_minutes := EXTRACT(EPOCH FROM (v_now - v_tok.serving_started_at)) / 60.0;
      IF v_obs_minutes >= 0.5 AND v_obs_minutes <= 120.0 THEN
        SELECT s.default_service_minutes, s.ewma_service_minutes
        INTO v_svc
        FROM public.services s
        WHERE s.id = v_tok.service_id
        FOR UPDATE;

        v_baseline := COALESCE(v_svc.ewma_service_minutes, v_svc.default_service_minutes);
        v_next_ewma := ROUND(0.3 * v_obs_minutes + 0.7 * v_baseline, 2);
        UPDATE public.services SET ewma_service_minutes = v_next_ewma WHERE id = v_tok.service_id;
        v_ewma_updated := true;
      END IF;
    END IF;

  ELSIF p_action = 'recall' THEN
    IF v_prev_status <> 'called' THEN RAISE EXCEPTION 'INVALID_STATE_TRANSITION'; END IF;
    v_next_status := 'called';
    v_event_type := 'recalled';
    UPDATE public.queue_tokens SET called_at = v_now WHERE id = p_token_id;

  ELSIF p_action = 'skip' THEN
    IF v_prev_status <> 'called' THEN RAISE EXCEPTION 'INVALID_STATE_TRANSITION'; END IF;
    v_next_status := 'skipped';
    v_event_type := 'skipped';
    UPDATE public.queue_tokens SET status = 'skipped', counter_id = NULL WHERE id = p_token_id;

  ELSIF p_action = 'no_show' THEN
    IF v_prev_status <> 'called' THEN RAISE EXCEPTION 'INVALID_STATE_TRANSITION'; END IF;
    v_next_status := 'no_show';
    v_event_type := 'no_show';
    UPDATE public.queue_tokens SET status = 'no_show', completed_at = v_now WHERE id = p_token_id;

  ELSIF p_action = 'requeue' THEN
    IF v_prev_status <> 'skipped' THEN RAISE EXCEPTION 'INVALID_STATE_TRANSITION'; END IF;
    v_next_status := 'waiting';
    v_event_type := 'reassigned';
    UPDATE public.queue_tokens SET status = 'waiting', counter_id = NULL WHERE id = p_token_id;

  ELSIF p_action = 'escalate_emergency' THEN
    IF v_prev_status <> 'waiting' THEN RAISE EXCEPTION 'INVALID_STATE_TRANSITION'; END IF;
    v_next_status := 'waiting';
    v_event_type := 'priority_escalated';
    UPDATE public.queue_tokens
    SET priority_class = 'emergency',
        priority_reason = COALESCE(NULLIF(TRIM(p_reason), ''), priority_reason)
    WHERE id = p_token_id;

    INSERT INTO public.audit_logs (
      organization_id, actor_user_id, action, resource_type, resource_id, changes
    ) VALUES (
      p_org_id, p_actor_user_id, 'token.emergency_override', 'queue_tokens', p_token_id,
      jsonb_build_object('token_number', v_tok.token_number, 'reason', COALESCE(p_reason, ''))
    );

  ELSIF p_action = 'cancel' THEN
    IF v_prev_status NOT IN ('waiting', 'called', 'serving', 'skipped') THEN
      RAISE EXCEPTION 'INVALID_STATE_TRANSITION';
    END IF;
    v_next_status := 'cancelled';
    v_event_type := 'cancelled';
    UPDATE public.queue_tokens SET status = 'cancelled', completed_at = v_now WHERE id = p_token_id;

    IF p_actor_user_id IS NOT NULL THEN
      INSERT INTO public.audit_logs (
        organization_id, actor_user_id, action, resource_type, resource_id, changes
      ) VALUES (
        p_org_id, p_actor_user_id, 'token.cancelled_by_staff', 'queue_tokens', p_token_id,
        jsonb_build_object('token_number', v_tok.token_number, 'previous_status', v_prev_status, 'reason', COALESCE(p_reason, ''))
      );
    END IF;

  ELSE
    RAISE EXCEPTION 'INVALID_ACTION';
  END IF;

  INSERT INTO public.service_events (
    organization_id,
    token_id,
    session_id,
    counter_id,
    actor_user_id,
    event_type,
    previous_status,
    new_status,
    reason
  )
  VALUES (
    p_org_id,
    p_token_id,
    v_tok.session_id,
    COALESCE(p_counter_id, v_tok.counter_id),
    p_actor_user_id,
    v_event_type,
    v_prev_status,
    v_next_status,
    NULLIF(TRIM(p_reason), '')
  );

  RETURN QUERY SELECT
    p_token_id,
    v_tok.session_id,
    v_tok.service_id,
    v_tok.token_number,
    v_prev_status,
    v_next_status,
    (CASE WHEN p_action = 'escalate_emergency' THEN 'emergency' ELSE v_tok.priority_class END)::text,
    v_ewma_updated,
    v_next_ewma;
END;
$$;

REVOKE ALL ON FUNCTION public.transition_queue_token_atomic(uuid, uuid, text, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_queue_token_atomic(uuid, uuid, text, uuid, uuid, text) TO service_role;
