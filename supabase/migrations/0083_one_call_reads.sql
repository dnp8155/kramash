-- One call instead of several for data the app asks for often (counts, the event page, the team page).
-- All three run as the signed-in user (SECURITY INVOKER), so row-level security decides what they can
-- count, exactly as with the separate requests they replace. Nothing new becomes visible.
-- The app falls back to the old requests if these functions are missing, so the order of deploy doesn't matter.

-- 1. Plan usage: events, active team members, active services and leads of one workspace.
--    Before: four requests that downloaded every row just to count them.
CREATE OR REPLACE FUNCTION public.workspace_usage(p_workspace_id UUID)
RETURNS JSON
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT json_build_object(
    'events',       (SELECT count(*) FROM events        WHERE workspace_id = p_workspace_id),
    'team_members', (SELECT count(*) FROM team_members  WHERE workspace_id = p_workspace_id AND status = 'active'),
    'services',     (SELECT count(*) FROM services      WHERE workspace_id = p_workspace_id AND status = 'active'),
    'leads',        (SELECT count(*) FROM leads         WHERE workspace_id = p_workspace_id)
  );
$$;

-- 2. Financial-year lock: the workspace's financial year ids (newest first) and whether it has any
--    payment or event yet. Before: three requests.
CREATE OR REPLACE FUNCTION public.workspace_fy_lock_info(p_workspace_id UUID)
RETURNS JSON
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT json_build_object(
    'year_ids', COALESCE((
      SELECT json_agg(y.id ORDER BY y.start_date DESC)
      FROM (SELECT id, start_date FROM financial_years WHERE workspace_id = p_workspace_id
            ORDER BY start_date DESC LIMIT 100) y
    ), '[]'::json),
    'has_data', EXISTS (SELECT 1 FROM financial_transactions WHERE workspace_id = p_workspace_id)
             OR EXISTS (SELECT 1 FROM events WHERE workspace_id = p_workspace_id)
  );
$$;

-- 3. Admin blue dot: new website messages plus open support tickets. Before: two requests.
--    Non-admins see no rows through RLS, so for them this is simply 0.
CREATE OR REPLACE FUNCTION public.admin_attention_count()
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT ((SELECT count(*) FROM contact_messages WHERE status = 'new')
        + (SELECT count(*) FROM support_tickets  WHERE status = 'open'))::INTEGER;
$$;


-- Rows come back as the same JSON the separate table requests returned (same columns, order and limits),
-- so the app reads them exactly as before.

-- 4. Event details page: the event and everything shown on it. Before: about 14 requests.
--    'event' is null when the event doesn't exist or belongs to another workspace.
CREATE OR REPLACE FUNCTION public.event_page_data(p_workspace_id UUID, p_event_id UUID)
RETURNS JSON
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT json_build_object(
    'event', (SELECT to_json(e) FROM events e WHERE e.id = p_event_id AND e.workspace_id = p_workspace_id),
    'client', (SELECT to_json(c) FROM events e JOIN clients c ON c.id = e.client_id
               WHERE e.id = p_event_id AND e.workspace_id = p_workspace_id AND c.workspace_id = p_workspace_id),
    'assignments', COALESCE((SELECT json_agg(t ORDER BY t.created_at DESC) FROM (SELECT * FROM event_team_assignments
        WHERE workspace_id = p_workspace_id AND event_id = p_event_id ORDER BY created_at DESC LIMIT 500) t), '[]'::json),
    'service_assignments', COALESCE((SELECT json_agg(t ORDER BY t.created_at DESC) FROM (SELECT * FROM event_service_assignments
        WHERE workspace_id = p_workspace_id AND event_id = p_event_id ORDER BY created_at DESC LIMIT 500) t), '[]'::json),
    'transactions', COALESCE((SELECT json_agg(t ORDER BY t.transaction_date DESC) FROM (SELECT * FROM financial_transactions
        WHERE workspace_id = p_workspace_id AND event_id = p_event_id ORDER BY transaction_date DESC LIMIT 500) t), '[]'::json),
    'members', COALESCE((SELECT json_agg(t ORDER BY t.name) FROM (SELECT * FROM team_members
        WHERE workspace_id = p_workspace_id ORDER BY name LIMIT 500) t), '[]'::json),
    'roles', COALESCE((SELECT json_agg(t ORDER BY t.name) FROM (SELECT * FROM team_roles
        WHERE workspace_id = p_workspace_id ORDER BY name LIMIT 200) t), '[]'::json),
    'services', COALESCE((SELECT json_agg(t ORDER BY t.name) FROM (SELECT * FROM services
        WHERE workspace_id = p_workspace_id ORDER BY name LIMIT 500) t), '[]'::json),
    'service_providers', COALESCE((SELECT json_agg(t ORDER BY t.name) FROM (SELECT * FROM (SELECT * FROM service_providers
        WHERE workspace_id = p_workspace_id ORDER BY name LIMIT 500) sp WHERE sp.status = 'active' ORDER BY sp.name) t), '[]'::json),
    'categories', COALESCE((SELECT json_agg(t ORDER BY t.name) FROM (SELECT * FROM expense_categories
        WHERE workspace_id = p_workspace_id ORDER BY name LIMIT 100) t), '[]'::json),
    'quotations', COALESCE((SELECT json_agg(t ORDER BY t.quotation_date DESC) FROM (SELECT * FROM quotations
        WHERE workspace_id = p_workspace_id AND event_id = p_event_id ORDER BY quotation_date DESC LIMIT 200) t), '[]'::json),
    'invoices', COALESCE((SELECT json_agg(t ORDER BY t.invoice_date DESC) FROM (SELECT * FROM invoices
        WHERE workspace_id = p_workspace_id AND event_id = p_event_id ORDER BY invoice_date DESC LIMIT 200) t), '[]'::json),
    'job_sheet', (SELECT to_json(j) FROM job_sheets j
        WHERE j.workspace_id = p_workspace_id AND j.event_id = p_event_id ORDER BY j.created_at DESC LIMIT 1)
  );
$$;

-- 5. Event details page, second part: the workspace's team bookings, day plans and leave for clash checks,
--    plus ONLY the other events those bookings belong to. Before: 4 requests, one of them every event (up to 1000).
CREATE OR REPLACE FUNCTION public.event_page_context(p_workspace_id UUID, p_event_id UUID)
RETURNS JSON
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH asg AS (
    SELECT * FROM event_team_assignments WHERE workspace_id = p_workspace_id ORDER BY created_at DESC LIMIT 1000
  )
  SELECT json_build_object(
    'assignments', COALESCE((SELECT json_agg(a ORDER BY a.created_at DESC) FROM asg a), '[]'::json),
    'day_assignments', COALESCE((SELECT json_agg(t ORDER BY t.date) FROM (SELECT * FROM event_day_assignments
        WHERE workspace_id = p_workspace_id ORDER BY date LIMIT 1000) t), '[]'::json),
    'block_dates', COALESCE((SELECT json_agg(t ORDER BY t.start_date DESC) FROM (SELECT * FROM team_block_dates
        WHERE workspace_id = p_workspace_id ORDER BY start_date DESC LIMIT 500) t), '[]'::json),
    'other_events', COALESCE((SELECT json_agg(e) FROM events e
        WHERE e.workspace_id = p_workspace_id AND e.id <> p_event_id
          AND e.id IN (SELECT event_id FROM asg)), '[]'::json)
  );
$$;

-- 6. Team page: members, roles, bookings, payments, leave, providers, expenses, day plans, services and
--    events, in one go. Before: 11 or more requests.
CREATE OR REPLACE FUNCTION public.team_page_data(p_workspace_id UUID)
RETURNS JSON
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT json_build_object(
    'members', COALESCE((SELECT json_agg(t ORDER BY t.name) FROM (SELECT * FROM team_members
        WHERE workspace_id = p_workspace_id ORDER BY name LIMIT 500) t), '[]'::json),
    'roles', COALESCE((SELECT json_agg(t ORDER BY t.name) FROM (SELECT * FROM team_roles
        WHERE workspace_id = p_workspace_id ORDER BY name LIMIT 200) t), '[]'::json),
    'assignments', COALESCE((SELECT json_agg(t ORDER BY t.created_at DESC) FROM (SELECT * FROM event_team_assignments
        WHERE workspace_id = p_workspace_id ORDER BY created_at DESC LIMIT 1000) t), '[]'::json),
    'team_payments', COALESCE((SELECT json_agg(t ORDER BY t.transaction_date DESC) FROM (SELECT * FROM financial_transactions
        WHERE workspace_id = p_workspace_id AND transaction_type = 'TEAM_PAYMENT' AND status = 'ACTIVE'
        ORDER BY transaction_date DESC LIMIT 1000) t), '[]'::json),
    'block_dates', COALESCE((SELECT json_agg(t ORDER BY t.start_date DESC) FROM (SELECT * FROM team_block_dates
        WHERE workspace_id = p_workspace_id ORDER BY start_date DESC LIMIT 500) t), '[]'::json),
    'service_assignments', COALESCE((SELECT json_agg(t ORDER BY t.created_at DESC) FROM (SELECT * FROM event_service_assignments
        WHERE workspace_id = p_workspace_id ORDER BY created_at DESC LIMIT 1000) t), '[]'::json),
    'service_providers', COALESCE((SELECT json_agg(t ORDER BY t.name) FROM (SELECT * FROM (SELECT * FROM service_providers
        WHERE workspace_id = p_workspace_id ORDER BY name LIMIT 500) sp WHERE sp.status = 'active' ORDER BY sp.name) t), '[]'::json),
    'expense_transactions', COALESCE((SELECT json_agg(t ORDER BY t.transaction_date DESC) FROM (SELECT * FROM financial_transactions
        WHERE workspace_id = p_workspace_id AND transaction_type = 'BUSINESS_EXPENSE' AND status = 'ACTIVE'
        ORDER BY transaction_date DESC LIMIT 1000) t), '[]'::json),
    'day_assignments', COALESCE((SELECT json_agg(t ORDER BY t.date) FROM (SELECT * FROM event_day_assignments
        WHERE workspace_id = p_workspace_id ORDER BY date LIMIT 1000) t), '[]'::json),
    'services', COALESCE((SELECT json_agg(t ORDER BY t.name) FROM (SELECT * FROM services
        WHERE workspace_id = p_workspace_id ORDER BY name LIMIT 500) t), '[]'::json),
    'events', COALESCE((SELECT json_agg(t ORDER BY t.created_at DESC) FROM (SELECT * FROM events
        WHERE workspace_id = p_workspace_id ORDER BY created_at DESC LIMIT 1000) t), '[]'::json)
  );
$$;

REVOKE ALL ON FUNCTION public.workspace_usage(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.workspace_fy_lock_info(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_attention_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_usage(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_fy_lock_info(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_attention_count() TO authenticated;
REVOKE ALL ON FUNCTION public.event_page_data(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.event_page_context(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.team_page_data(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.event_page_data(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.event_page_context(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.team_page_data(UUID) TO authenticated;
