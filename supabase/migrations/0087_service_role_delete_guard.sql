-- 0087: Services and team roles follow the same rule as clients and team members (0086):
-- never used → can be deleted; used anywhere → archived (status 'inactive'), never deleted.
--
-- Why: event_service_assignments.service_id is ON DELETE CASCADE, so deleting a service deletes every event
-- booking of it (and the payments' link to them). Roles have no foreign key, so a deleted role leaves members,
-- bookings, quotation lines and packages pointing at nothing (events match quotation roles by name when synced).
-- Needs 0086 (person_history_counts, _history_total, _is_direct_user_delete). Safe to run more than once.

-- Packages: the app saves structure_json as a JSON string holding the array (older rows hold the array
-- itself). Unwrap either form; a malformed row counts as empty instead of breaking the check.
CREATE OR REPLACE FUNCTION _package_items(p JSONB)
RETURNS SETOF JSONB
LANGUAGE plpgsql IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE j JSONB := p;
BEGIN
  IF j IS NULL THEN RETURN; END IF;
  IF jsonb_typeof(j) = 'string' THEN
    BEGIN j := (j #>> '{}')::jsonb; EXCEPTION WHEN others THEN RETURN; END;
  END IF;
  RETURN QUERY SELECT x FROM jsonb_path_query(j, '$[*].items[*]', '{}'::jsonb, true) AS x;
END;
$$;
REVOKE ALL ON FUNCTION _package_items(JSONB) FROM PUBLIC, anon, authenticated;

-- Used by: event bookings, quotation lines, events / day plans that list it, packages.
CREATE OR REPLACE FUNCTION _service_history(p_id UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'bookings',   (SELECT count(*) FROM event_service_assignments WHERE service_id = p_id),
    'quotations', (SELECT count(DISTINCT quotation_id) FROM quotation_items
                    WHERE item_type = 'service' AND reference_id = p_id::text),
    'events',     (SELECT count(*) FROM events WHERE p_id = ANY (service_ids)),
    'days',       (SELECT count(*) FROM event_day_assignments WHERE p_id = ANY (service_ids)),
    'packages',   (SELECT count(*) FROM quotation_packages s
                    WHERE s.workspace_id = (SELECT workspace_id FROM services WHERE id = p_id)
                      AND EXISTS (SELECT 1 FROM _package_items(s.structure_json) it WHERE it ->> 'reference_id' = p_id::text))
  );
$$;

-- Used by: team members with it, work bookings (not removed), quotation lines and packages — by id, or by name
-- for team lines (a line with a member picked keeps the role only as its description).
CREATE OR REPLACE FUNCTION _role_history(p_id UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH r AS (SELECT id, workspace_id, lower(btrim(name)) AS lname FROM team_roles WHERE id = p_id)
  SELECT jsonb_build_object(
    'members',    (SELECT count(*) FROM team_members WHERE role_id = p_id),
    'bookings',   (SELECT count(*) FROM event_team_assignments
                    WHERE role_id = p_id AND assignment_status IS DISTINCT FROM 'removed'),
    'quotations', (SELECT count(DISTINCT qi.quotation_id) FROM quotation_items qi, r
                    WHERE qi.item_type IN ('role', 'team')
                      AND (qi.reference_id = p_id::text
                           OR (qi.workspace_id = r.workspace_id AND r.lname <> '' AND lower(btrim(qi.description)) = r.lname))),
    'packages',   (SELECT count(*) FROM quotation_packages s, r
                    WHERE s.workspace_id = r.workspace_id
                      AND EXISTS (SELECT 1 FROM _package_items(s.structure_json) it
                                   WHERE it ->> 'item_type' IN ('role', 'team')
                                     AND (it ->> 'reference_id' = p_id::text
                                          OR (r.lname <> '' AND lower(btrim(it ->> 'description')) = r.lname))))
  );
$$;
REVOKE ALL ON FUNCTION _service_history(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION _role_history(UUID) FROM PUBLIC, anon, authenticated;

-- person_history_counts now also answers p_kind 'service' and 'role'.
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
  ELSIF p_kind = 'service' THEN
    SELECT workspace_id, created_by_id INTO ws, owner FROM services WHERE id = p_id;
  ELSIF p_kind = 'role' THEN
    SELECT workspace_id, created_by_id INTO ws, owner FROM team_roles WHERE id = p_id;
  ELSE
    RETURN NULL;
  END IF;
  IF ws IS NULL AND owner IS NULL THEN RETURN NULL; END IF;
  IF NOT (COALESCE(owner = auth.uid(), false) OR COALESCE(ws = ANY (user_workspace_ids()), false)) THEN RETURN NULL; END IF;
  RETURN CASE p_kind
    WHEN 'client' THEN _client_history(p_id)
    WHEN 'team' THEN _team_member_history(p_id)
    WHEN 'service' THEN _service_history(p_id)
    ELSE _role_history(p_id)
  END;
END;
$$;
REVOKE ALL ON FUNCTION person_history_counts(TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION person_history_counts(TEXT, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION guard_service_delete()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF _is_direct_user_delete() AND _history_total(_service_history(OLD.id)) > 0 THEN
    RAISE EXCEPTION 'service_in_use: this service is used in events, quotations or packages. Archive it instead.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS services_guard_delete ON services;
CREATE TRIGGER services_guard_delete BEFORE DELETE ON services FOR EACH ROW EXECUTE FUNCTION guard_service_delete();

CREATE OR REPLACE FUNCTION guard_role_delete()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF _is_direct_user_delete() AND _history_total(_role_history(OLD.id)) > 0 THEN
    RAISE EXCEPTION 'role_in_use: this role is used by team members, bookings, quotations or packages. Archive it instead.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS team_roles_guard_delete ON team_roles;
CREATE TRIGGER team_roles_guard_delete BEFORE DELETE ON team_roles FOR EACH ROW EXECUTE FUNCTION guard_role_delete();
