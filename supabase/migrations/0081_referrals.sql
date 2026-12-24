-- Refer & earn.
-- Every business gets one invite code. A new business that signs up with it gets 15 days of Pro free; the business
-- that invited them gets 15 days of Pro once the new business pays for Pro (first payment only).
-- Both tables are written only by the referralProgram server function and the payment engine (service role):
-- there are no insert/update policies for app users. Owners read their own invites through the function.

-- A new way Pro can arrive (shown as "Referral" in Your Plan and Admin).
ALTER TYPE subscription_source ADD VALUE IF NOT EXISTS 'REFERRAL';

CREATE TABLE IF NOT EXISTS referral_codes (
  workspace_id UUID PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9]{6,12}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  -- One invite per new business, ever. Kept (as empty) if that business is deleted, e.g. by a Factory Reset, so
  -- deleting and starting again can't be used to collect free days a second time.
  referred_workspace_id UUID UNIQUE REFERENCES workspaces(id) ON DELETE SET NULL,
  -- The person who owns the new business: one invite per person, ever, whatever happens to the business.
  referred_owner_id UUID,
  code TEXT NOT NULL,
  -- The new business's name when it joined, so the inviter can see who joined without reading their workspace.
  referred_name TEXT,
  -- joined: the new business has its 15 free days. rewarded: it paid, and the inviter got 15 days.
  -- capped: it paid, but the inviter had already earned the most rewards allowed (10), so no days were added.
  status TEXT NOT NULL DEFAULT 'joined' CHECK (status IN ('joined', 'rewarded', 'capped')),
  invitee_subscription_id UUID REFERENCES workspace_subscriptions(id) ON DELETE SET NULL,
  referrer_reward_until DATE,
  -- One-way fingerprint of the network address the invite was used from (never the address itself), only to limit how
  -- many new businesses can join from one device / network.
  claim_ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  rewarded_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS referrals_referrer_idx ON referrals (referrer_workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS referrals_owner_idx ON referrals (referred_owner_id);
CREATE INDEX IF NOT EXISTS referrals_ip_idx ON referrals (claim_ip_hash, created_at DESC);

-- Switches the platform admin can flip without a new release (Admin → Plans & Pricing). Readable by everyone (they are
-- plain on/off flags, needed on the sign-up page too); only platform admins can change them.
CREATE TABLE IF NOT EXISTS platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ps_read ON platform_settings;
CREATE POLICY ps_read ON platform_settings FOR SELECT USING (true);
DROP POLICY IF EXISTS ps_admin_insert ON platform_settings;
CREATE POLICY ps_admin_insert ON platform_settings FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS ps_admin_update ON platform_settings;
CREATE POLICY ps_admin_update ON platform_settings FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
-- Refer & Earn starts switched on.
INSERT INTO platform_settings (key, value) VALUES ('referrals_enabled', 'true'::jsonb) ON CONFLICT (key) DO NOTHING;

-- Adds days to a Pro period in one step (two referral rewards at the same moment both count). From the later of its
-- current end and today, so days never go to a period that already ended. Server only.
CREATE OR REPLACE FUNCTION extend_subscription_days(p_subscription_id UUID, p_days INTEGER, p_note TEXT)
RETURNS DATE LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE workspace_subscriptions
     SET expires_at = GREATEST(expires_at, CURRENT_DATE) + p_days,
         note = CASE WHEN coalesce(note, '') = '' THEN p_note ELSE note || ' · ' || p_note END,
         updated_at = now()
   WHERE id = p_subscription_id AND expires_at IS NOT NULL
  RETURNING expires_at;
$$;
REVOKE ALL ON FUNCTION extend_subscription_days(UUID, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;

ALTER TABLE referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

-- Platform admins can see everything (support and checks). App users have no direct access.
DROP POLICY IF EXISTS rc_admin_read ON referral_codes;
CREATE POLICY rc_admin_read ON referral_codes FOR SELECT USING (is_platform_admin());
DROP POLICY IF EXISTS rf_admin_read ON referrals;
CREATE POLICY rf_admin_read ON referrals FOR SELECT USING (is_platform_admin());
