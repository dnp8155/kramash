import React, { useState, useEffect } from "react";
import { sanitizeEmailInput } from "@/lib/validation";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Lock, Loader2, ArrowRight } from "lucide-react";
import EyeToggle from "@/components/common/EyeToggle";
import Logo from "@/components/common/Logo";
import GoogleIcon from "@/components/GoogleIcon";
import LastUsedTag from "@/components/auth/LastUsedTag";
import { getLastLoginMethod } from "@/lib/lastUsedLogin";
import AuthDesktopPreview from "@/components/landing/previews/AuthDesktopPreview";
import MobilePreview from "@/components/landing/previews/MobilePreview";
import { safeReturnTo } from "@/lib/authReturnTo";
import usePageTitle from "@/hooks/usePageTitle";
import { SESSION_EXPIRED_KEY } from "@/lib/sessionKeeper";
import { useAuth } from "@/lib/AuthContext";
import EmailHint, { useTouched } from "@/components/auth/EmailHint";
import { emailTypo } from "@/lib/emailCheck";

export default function Login() {
  usePageTitle("Sign in");
  const lastMethod = getLastLoginMethod();
  const [email, setEmail] = useState("");
  const [emailTouched, touchEmail] = useTouched();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  // Password typed: a quiet critical update (usePWA.js) waits instead of reloading and wiping it.
  useEffect(() => {
    if (!password) return undefined;
    window.__kramashaUnsaved = (window.__kramashaUnsaved || 0) + 1;
    return () => { window.__kramashaUnsaved = Math.max(0, (window.__kramashaUnsaved || 1) - 1); };
  }, [Boolean(password)]);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const returnTo = safeReturnTo();
  // Set when the session ended on its own (see sessionKeeper.js): explain why we are back on the login page.
  const [sessionExpired] = useState(() => { try { return !!sessionStorage.getItem(SESSION_EXPIRED_KEY); } catch { return false; } });
  // Sent here after the account was deleted (see WorkspaceRoute).
  const [accountDeleted] = useState(() => { try { return new URLSearchParams(window.location.search).get("reason") === "deleted"; } catch { return false; } });
  // Sent here after a Factory Reset (Settings → Delete Workspace): the account is still there.
  const [workspaceReset] = useState(() => { try { return new URLSearchParams(window.location.search).get("reason") === "reset"; } catch { return false; } });
  useEffect(() => { try { sessionStorage.removeItem(SESSION_EXPIRED_KEY); } catch { /* noop */ } }, []);
  // Already signed in: straight into the app (same as the landing page), not a login form.
  const { isAuthenticated, authChecked } = useAuth();
  useEffect(() => { if (authChecked && isAuthenticated) window.location.replace(returnTo); }, [authChecked, isAuthenticated]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    touchEmail();
    const emailIssue = emailTypo(email);
    if (emailIssue) { setError(emailIssue); return; }
    setLoading(true);
    try {
      await base44.auth.loginViaEmailPassword(email, password);
      window.location.href = returnTo;
    } catch (err) {
      const msg = err?.message || err?.error_description || String(err || "");
      if (msg.toLowerCase().includes("invalid login credentials") || msg.toLowerCase().includes("user not found")) {
        // Registered email + bad password: say the password is wrong. Unknown email: send to Register.
        let registered = null;
        try {
          const { data } = await supabase.rpc("email_registered", { p_email: email });
          registered = data;
        } catch { /* unknown; fall through to the generic message */ }
        if (registered === true) {
          setError("Incorrect password. Please try again.");
          return;
        }
        if (registered === false) {
          const queryParams = new URLSearchParams();
          if (email) queryParams.set("email", email);
          if (returnTo && returnTo !== "/") queryParams.set("returnTo", returnTo);
          queryParams.set("autoRedirected", "true");
          window.location.href = `/register?${queryParams.toString()}`;
          return;
        }
        setError("Invalid email or password");
        return;
      }
      // Signed up but never entered the code (closed the app): send a fresh code and open the code screen.
      if (/not confirmed/i.test(msg)) {
        try { await base44.auth.resendOtp(email); } catch { /* the code screen has its own Resend */ }
        const qp = new URLSearchParams({ email, verify: "1" });
        if (returnTo && returnTo !== "/") qp.set("returnTo", returnTo);
        window.location.href = `/register?${qp.toString()}`;
        return;
      }
      setError(msg || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  // Shows progress straight away, so the button never looks dead while the browser heads to Google.
  const handleGoogle = async () => {
    if (googleBusy) return;
    setGoogleBusy(true);
    setError("");
    try { await base44.auth.loginWithProvider("google", returnTo); }
    catch { setError("Could not open Google. Please try again."); setGoogleBusy(false); }
  };

  return (
    <div className="min-h-dvh flex bg-[#FDFBF8]">
      {/* The whole page scrolls (no scroll box inside it); the picture on wide screens stays in place. */}
      {/* Left — login form */}
      <div className="flex-1 min-w-0 flex flex-col px-6 sm:px-10 lg:px-16 xl:px-20 py-6">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 self-start">
          <Logo size={40} className="rounded-xl" />
          <span className="text-xl font-bold text-[#1A1D21]">Kramasha</span>
        </Link>

        {/* Form area */}
        {/* Scrolls from the top when the form is taller than the screen (small phones), centred otherwise. */}
        <div className="flex-1 flex flex-col max-w-md w-full mx-auto lg:mx-0 py-8">
          <div className="my-auto">
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1D21]">Welcome back</h1>
          <p className="text-[#8F9296] mt-2 mb-8">Sign in to continue managing your business.</p>

          {accountDeleted && !error && (
            <div className="mb-4 p-3 rounded-lg bg-slate-50 text-slate-700 text-sm border border-slate-200">
              Your account has been deleted. You can <Link to="/register" className="font-medium underline underline-offset-2">create a new account</Link> any time.
            </div>
          )}

          {workspaceReset && !error && (
            <div className="mb-4 p-3 rounded-lg bg-slate-50 text-slate-700 text-sm border border-slate-200">
              Your workspace has been deleted. Sign in again to set up a new one.
            </div>
          )}

          {sessionExpired && !error && !accountDeleted && !workspaceReset && (
            <div className="mb-4 p-3 rounded-lg bg-amber-50 text-amber-800 text-sm border border-amber-100">
              Your session expired, so we signed you out to keep your account safe. Please sign in again.
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-sm border border-red-100">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium text-[#1A1D21]">Email address</Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8F9296]" aria-hidden="true" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(sanitizeEmailInput(e.target.value))} onBlur={touchEmail} inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                  className="pl-11 h-12 bg-white border-[#E5E3DF] rounded-xl text-[#1A1D21] placeholder:text-[#B5B7BB]"
                  required
                />
              </div>
              <EmailHint email={email} touched={emailTouched} />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-medium text-[#1A1D21]">Password</Label>
                <Link to="/forgot-password" className="text-xs text-[#2D4899] hover:underline font-medium">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8F9296]" aria-hidden="true" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-11 pr-11 h-12 bg-white border-[#E5E3DF] rounded-xl text-[#1A1D21] placeholder:text-[#B5B7BB]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="no-press absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8F9296] hover:text-[#1A1D21] transition-colors"
                  tabIndex={-1}
                >
                  <EyeToggle shown={showPassword} />
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="relative w-full h-12 bg-[#2D4899] hover:bg-[#243A7A] text-white font-medium rounded-xl gap-2 group"
            >
              {lastMethod === "email" && <LastUsedTag onDark />}
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </Button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E5E3DF]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-[#FDFBF8] px-3 text-[#8F9296]">or</span>
            </div>
          </div>

          {/* Google */}
          <Button
            variant="outline"
            className="relative w-full h-12 bg-white border-[#E5E3DF] hover:bg-gray-50 text-[#1A1D21] hover:text-[#1A1D21] font-medium rounded-xl"
            disabled={googleBusy}
            onClick={handleGoogle}
          >
            {lastMethod === "google" && <LastUsedTag />}
            {googleBusy ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <GoogleIcon className="w-5 h-5 mr-2" />}
            {googleBusy ? "Opening Google…" : "Continue with Google"}
          </Button>

          {/* Footer link */}
          <p className="text-center text-sm text-[#8F9296] mt-6">
            New to Kramasha?{" "}
            <Link
              to={"/register" + (returnTo !== "/" ? "?returnTo=" + encodeURIComponent(returnTo) : "")}
              className="text-[#2D4899] font-medium hover:underline"
            >
              Create account
            </Link>
          </p>
          </div>
        </div>

        {/* Copyright */}
        <p className="text-xs text-[#B5B7BB]">© 2026 Kramasha</p>
      </div>

      {/* Right — dashboard preview */}
      <div className="hidden lg:flex flex-1 max-w-[760px] border-l border-[#E5E3DF] bg-[#F5F3EF] items-center justify-center p-10 overflow-hidden sticky top-0 h-dvh self-start">
        <div className="absolute -inset-4 bg-[#C8A95E]/5 rounded-3xl blur-3xl" />
        <div className="relative w-full max-w-[640px]">
          <AuthDesktopPreview />
          <div className="hidden lg:block absolute -bottom-10 -right-8 z-20 origin-bottom-right scale-[0.8]">
            <MobilePreview shot="/landing/portal-phone.webp" shotAlt="The Kramasha client portal on a phone" shotBg="#F8F6F2" />
          </div>
        </div>
      </div>
    </div>
  );
}