-- ============================================================
-- 0082 — Nobody can make themselves a platform admin
--
-- Before: a signed-in user could change their own profiles.role (the update policy only checked that it was their row),
-- and sign-up copied a "role" from the sign-up form's metadata into the profile. Either way someone could become a
-- platform admin and see every workspace.
-- After: new profiles always start as 'user', and a role can only be changed by Kramasha's server (service role) or by
-- an existing platform admin. Everything else about one's own profile can still be edited as before.
--
-- Safe to re-run. AFTER RUNNING: check that only real admins have the role:
--   SELECT id, email, created_at FROM profiles WHERE role = 'admin';
-- ============================================================

-- Sign-up: the role is never taken from what the browser sent.
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    'user'::user_role
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Who may set a role: the server (service role / database owner) or an existing platform admin.
-- SECURITY INVOKER on purpose: it must see who is really making the change. (As SECURITY DEFINER it would always run
-- as the database owner and let everyone through.)
CREATE OR REPLACE FUNCTION guard_profile_role()
RETURNS TRIGGER AS $$
DECLARE
  trusted BOOLEAN := coalesce(auth.role(), '') = 'service_role' OR current_user IN ('postgres', 'supabase_admin', 'service_role');
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT trusted AND NEW.role IS DISTINCT FROM 'user'::user_role AND NOT is_platform_admin() THEN
      NEW.role := 'user'::user_role;
    END IF;
  ELSIF NEW.role IS DISTINCT FROM OLD.role AND NOT trusted AND NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Not allowed to change the account role' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public;

DROP TRIGGER IF EXISTS profiles_guard_role ON profiles;
CREATE TRIGGER profiles_guard_role
  BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION guard_profile_role();
