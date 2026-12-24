-- 0086: Archive clients instead of deleting them, and never delete anyone who has history.
--
-- Why: events.client_id is ON DELETE CASCADE, so deleting a client row deletes every event of that client.
-- Quotations, invoices, payments, milestones and converted leads survive but lose the client link. Team work
-- assignments are ON DELETE CASCADE too. So:
--   * clients get status ('active' | 'archived') + archived_at, like team members' active/inactive;
--   * person_history_counts() tells the app what history a client or team member has (one call, full counts);
--   * a BEFORE DELETE trigger refuses to delete a client or team member that has history when the delete comes
--     from the app (a signed-in user). Deletes that come from a workspace or account being removed (a cascade),
--     or from the service role / SQL editor, are not blocked.
-- Safe to run more than once. Run it BEFORE publishing the frontend.

ALTER TABLE clients ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE clients ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'clients_status_check') THEN
    ALTER TABLE clients ADD CONSTRAINT clients_status_check CHECK (status IN ('active', 'archived'));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS clients_workspace_status_idx ON clients (workspace_id, status);

-- Counts, without any access check: used by the trigger and (after its own check) by person_history_counts().
CREATE OR REPLACE FUNCTION _client_history(p_client_id UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'events',     (SELECT count(*) FROM events WHERE client_id = p_client_id),
    'quotations', (SELECT count(*) FROM quotations WHERE client_id = p_client_id),
    'invoices',   (SELECT count(*) FROM invoices WHERE client_id = p_client_id),
    'payments',   (SELECT count(*) FROM financial_transactions WHERE client_id = p_client_id),
    'milestones', (SELECT count(*) FROM payment_milestones WHERE client_id = p_client_id),
    'leads',      (SELECT count(*) FROM leads WHERE converted_client_id = p_client_id)
  );
$$;

-- Team: work assignments (not removed), services they provided, payments made to them.
CREATE OR REPLACE FUNCTION _team_member_history(p_member_id UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'assignments', (SELECT count(*) FROM event_team_assignments
                     WHERE team_member_id = p_member_id AND assignment_status IS DISTINCT FROM 'removed'),
    'services',    (SELECT count(*) FROM event_service_assignments WHERE provider_id = p_member_id),
    'payments',    (SELECT count(*) FROM financial_transactions WHERE team_member_id = p_member_id)
  );
$$;

CREATE OR REPLACE FUNCTION _history_total(p JSONB)
RETURNS BIGINT LANGUAGE sql IMMUTABLE
SET search_path = public, pg_temp
AS $$ SELECT COALESCE(sum(value::bigint), 0) FROM jsonb_each_text(COALESCE(p, '{}'::jsonb)); $$;

-- What the app calls before showing Delete or Archive. p_kind: 'client' | 'team'.
-- Only for someone in the record's workspace; anyone else gets NULL.
CREATE OR REPLACE FUNCTION person_history_counts(p_kind TEXT, p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE ws UUID; owner UUID;
BEGIN
  IF p_kind = 'client' THEN
    SELECT workspace_id, created_by_id INTO ws, owner FROM clients WHERE id = p_id;
  ELSIF p_kind = 'team' THEN
    SELECT workspace_id, created_by_id INTO ws, owner FROM team_members WHERE id = p_id;
  ELSE
    RETURN NULL;
  END IF;
  IF ws IS NULL AND owner IS NULL THEN RETURN NULL; END IF;
  IF NOT (COALESCE(owner = auth.uid(), false) OR COALESCE(ws = ANY (user_workspace_ids()), false)) THEN RETURN NULL; END IF;
  RETURN CASE WHEN p_kind = 'client' THEN _client_history(p_id) ELSE _team_member_history(p_id) END;
END;
$$;
-- Supabase gives anon and authenticated EXECUTE on new public functions by default, so revoke from them by name.
-- The _helpers have no access check of their own: only the trigger and person_history_counts() may call them.
REVOKE ALL ON FUNCTION person_history_counts(TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION person_history_counts(TEXT, UUID) TO authenticated;
REVOKE ALL ON FUNCTION _client_history(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _team_member_history(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _history_total(JSONB) FROM PUBLIC, anon, authenticated;

-- True when the statement came straight from a signed-in user (PostgREST sets the JWT claims), and this is the
-- row they asked to delete, not one removed because its workspace or account was deleted (a cascade runs at a
-- deeper trigger level).
CREATE OR REPLACE FUNCTION _is_direct_user_delete()
RETURNS BOOLEAN LANGUAGE sql STABLE
SET search_path = public, pg_temp
AS $$
  SELECT pg_trigger_depth() <= 1
     AND COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') IN ('authenticated', 'anon');
$$;
REVOKE ALL ON FUNCTION _is_direct_user_delete() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION guard_client_delete()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF _is_direct_user_delete() AND _history_total(_client_history(OLD.id)) > 0 THEN
    RAISE EXCEPTION 'client_has_history: this client has events, quotations, invoices or payments. Archive them instead.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS clients_guard_delete ON clients;
CREATE TRIGGER clients_guard_delete BEFORE DELETE ON clients FOR EACH ROW EXECUTE FUNCTION guard_client_delete();

CREATE OR REPLACE FUNCTION guard_team_member_delete()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF _is_direct_user_delete() AND _history_total(_team_member_history(OLD.id)) > 0 THEN
    RAISE EXCEPTION 'member_has_history: this team member has work or payments. Set them inactive instead.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS team_members_guard_delete ON team_members;
CREATE TRIGGER team_members_guard_delete BEFORE DELETE ON team_members FOR EACH ROW EXECUTE FUNCTION guard_team_member_delete();
