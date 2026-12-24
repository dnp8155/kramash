-- Messages sent from the public Contact page (kramasha.com/contact), by anyone, signed in or not.
-- Written only by the submitContactMessage server function (service role): there is no insert policy, so the
-- public can't write here directly. Platform admins read and manage them in Admin → Support tickets.
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  topic TEXT NOT NULL DEFAULT 'general',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'replied', 'closed')),
  admin_note TEXT,
  -- A one-way fingerprint of the sender's network address (never the address itself), only to limit how many
  -- messages one sender can send per hour.
  sender_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contact_messages_created_idx ON contact_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS contact_messages_sender_idx ON contact_messages (sender_hash, created_at DESC);

ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cm_admin_read ON contact_messages;
CREATE POLICY cm_admin_read ON contact_messages FOR SELECT USING (is_platform_admin());
DROP POLICY IF EXISTS cm_admin_update ON contact_messages;
CREATE POLICY cm_admin_update ON contact_messages FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS cm_admin_delete ON contact_messages;
CREATE POLICY cm_admin_delete ON contact_messages FOR DELETE USING (is_platform_admin());
