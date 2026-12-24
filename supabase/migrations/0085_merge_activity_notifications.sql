-- ============================================================
-- 0085 — Merge "created / deleted" notifications
-- Run this in Supabase SQL Editor (safe to run again).
--
-- Adding several team members (or roles, services, service providers) used to create one notification each.
-- Now, for those ADDITIONS only, the same kind within 2 hours and while still unread is merged into ONE notification:
--   "4 team members added" — "Ravi", "Neha", "Amit" and 1 more have been added
-- Tapping it opens the list. A single addition still shows as before, and opens that item.
-- Everything else is unchanged: deletes, leads (website inquiries too), clients, events, quotations, invoices,
-- payments… still get one notification each. Read or dismissed notifications are never changed.
-- ============================================================

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS group_op TEXT;              -- 'INSERT' / 'DELETE' (activity rows only)
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS group_count INT NOT NULL DEFAULT 1;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS group_names TEXT[];         -- first 3 names, for the message

-- Unread "… created" rows for those items made before this: they can merge too.
UPDATE notifications SET group_op = 'INSERT'
WHERE type = 'general' AND group_op IS NULL AND title LIKE '% created' AND read = false
  AND related_entity_type IN ('team_members', 'team_roles', 'services', 'service_providers');

CREATE INDEX IF NOT EXISTS notifications_group_idx
  ON notifications (user_id, workspace_id, related_entity_type, group_op, created_at DESC)
  WHERE read = false AND group_op IS NOT NULL;

CREATE OR REPLACE FUNCTION notify_workspace_crud()
RETURNS TRIGGER AS $$
DECLARE
  v_workspace_id UUID;
  v_entity_type TEXT;
  v_entity_id TEXT;
  v_entity_name TEXT;
  v_human_type TEXT;
  v_title TEXT;
  v_message TEXT;
  v_current_user UUID;
  v_record JSONB;
  v_member RECORD;
  v_prefs JSONB;
  v_allowed BOOLEAN;
  v_existing RECORD;
  v_count INT;
  v_names TEXT[];
  v_plural TEXT;
  v_mergeable BOOLEAN;
BEGIN
  v_entity_type := TG_TABLE_NAME;
  v_current_user := auth.uid();

  IF TG_OP = 'INSERT' THEN v_record := to_jsonb(NEW); ELSE v_record := to_jsonb(OLD); END IF;

  v_workspace_id := (v_record->>'workspace_id')::UUID;
  IF v_workspace_id IS NULL THEN RETURN NULL; END IF;
  v_entity_id := v_record->>'id';

  v_human_type := CASE v_entity_type
    WHEN 'events'                 THEN 'Event'
    WHEN 'clients'                THEN 'Client'
    WHEN 'leads'                  THEN 'Lead'
    WHEN 'quotations'             THEN 'Quotation'
    WHEN 'invoices'               THEN 'Invoice'
    WHEN 'team_members'           THEN 'Team Member'
    WHEN 'services'               THEN 'Service'
    WHEN 'financial_transactions' THEN 'Transaction'
    WHEN 'payment_milestones'     THEN 'Payment Milestone'
    WHEN 'expense_categories'     THEN 'Expense Category'
    WHEN 'team_block_dates'       THEN 'Block Date'
    WHEN 'job_sheets'             THEN 'Job Sheet'
    WHEN 'team_roles'             THEN 'Team Role'
    WHEN 'service_providers'      THEN 'Service Provider'
    ELSE v_entity_type
  END;

  v_entity_name := COALESCE(
    v_record->>'name', v_record->>'title', v_record->>'quotation_number', v_record->>'invoice_number',
    v_record->>'project_title', v_record->>'fy_id',
    v_human_type || ' ' || LEFT(COALESCE(v_entity_id, ''), 8)
  );

  IF TG_OP = 'INSERT' THEN
    v_title := v_human_type || ' created';
    v_message := '"' || v_entity_name || '" has been added';
  ELSE
    v_title := v_human_type || ' deleted';
    v_message := '"' || v_entity_name || '" has been removed';
  END IF;

  -- Audience: the workspace owner only (and never the person who made the change)
  FOR v_member IN
    SELECT w.owner_user_id AS user_id
    FROM workspaces w
    WHERE w.id = v_workspace_id
      AND w.owner_user_id IS NOT NULL
      AND w.owner_user_id IS DISTINCT FROM v_current_user
  LOOP
    SELECT notification_preferences INTO v_prefs FROM profiles WHERE id = v_member.user_id;
    v_prefs := COALESCE(v_prefs, '{"in_app":true,"push":true,"events":true,"quotations":true,"invoices":true}'::jsonb);

    v_allowed := COALESCE((v_prefs->>'in_app')::boolean, true);
    IF v_allowed THEN
      IF v_entity_type = 'events' AND NOT COALESCE((v_prefs->>'events')::boolean, true) THEN
        v_allowed := false;
      ELSIF v_entity_type = 'quotations' AND NOT COALESCE((v_prefs->>'quotations')::boolean, true) THEN
        v_allowed := false;
      ELSIF v_entity_type IN ('invoices', 'financial_transactions') AND NOT COALESCE((v_prefs->>'invoices')::boolean, true) THEN
        v_allowed := false;
      END IF;
    END IF;

    IF v_allowed AND NOT EXISTS (
      SELECT 1 FROM notifications
      WHERE user_id = v_member.user_id
        AND related_entity_id = v_entity_id
        AND type = 'general'
        AND created_at > NOW() - INTERVAL '24 hours'
    ) THEN
      -- Merge: the same kind of change (e.g. team members added) within 2 hours, still unread, becomes ONE
      -- notification ("4 team members added") instead of one per row.
      -- Only additions of team setup items merge; everything else keeps one notification each, as before.
      v_mergeable := TG_OP = 'INSERT' AND v_entity_type IN ('team_members', 'team_roles', 'services', 'service_providers');

      SELECT id, group_count, group_names INTO v_existing
      FROM notifications
      WHERE user_id = v_member.user_id
        AND workspace_id = v_workspace_id
        AND type = 'general'
        AND related_entity_type = v_entity_type
        AND group_op = TG_OP
        AND read = false
        AND dismissed = false
        AND created_at > NOW() - INTERVAL '2 hours'
        AND v_mergeable
      ORDER BY created_at DESC
      LIMIT 1
      FOR UPDATE;

      IF FOUND THEN
        v_count := COALESCE(v_existing.group_count, 1) + 1;
        v_names := COALESCE(v_existing.group_names, '{}');
        IF array_length(v_names, 1) IS NULL OR array_length(v_names, 1) < 3 THEN
          v_names := v_names || v_entity_name;
        END IF;
        v_plural := lower(v_human_type);
        v_plural := CASE WHEN v_plural LIKE '%y' THEN left(v_plural, -1) || 'ies' ELSE v_plural || 's' END;
        UPDATE notifications SET
          group_count = v_count,
          group_names = v_names,
          title = v_count || ' ' || v_plural || CASE WHEN TG_OP = 'INSERT' THEN ' added' ELSE ' deleted' END,
          message = '"' || array_to_string(v_names, '", "') || '"'
            || CASE WHEN v_count > array_length(v_names, 1) THEN ' and ' || (v_count - array_length(v_names, 1)) || ' more' ELSE '' END
            || CASE WHEN TG_OP = 'INSERT' THEN ' have been added' ELSE ' have been removed' END,
          related_entity_id = NULL,   -- several items: a tap opens the list
          created_at = NOW()          -- back to the top of the bell
        WHERE id = v_existing.id;
      ELSE
        INSERT INTO notifications
          (workspace_id, user_id, type, title, message, related_entity_type, related_entity_id, read, group_op, group_count, group_names)
        VALUES
          (v_workspace_id, v_member.user_id, 'general', v_title, v_message, v_entity_type, v_entity_id, false,
           CASE WHEN v_mergeable THEN TG_OP END, 1, ARRAY[v_entity_name]);
      END IF;
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;
