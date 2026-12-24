import React, { useState, useEffect } from "react";
import { sanitizeEmailInput } from "@/lib/validation";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Lock, Loader2, ArrowRight, Check, Circle, X, Gift } from "lucide-react";
import EyeToggle from "@/components/common/EyeToggle";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import Logo from "@/components/common/Logo";
import GoogleIcon from "@/components/GoogleIcon";
import LastUsedTag from "@/components/auth/LastUsedTag";
import { getLastLoginMethod } from "@/lib/lastUsedLogin";
import AuthDesktopPreview from "@/components/landing/previews/AuthDesktopPreview";
import MobilePreview from "@/components/landing/previews/MobilePreview";
import { toast } from "@/components/ui/use-toast";
import { safeReturnTo } from "@/lib/authReturnTo";
import usePageTitle from "@/hooks/usePageTitle";
import { useAuth } from "@/lib/AuthContext";
import { getStoredReferral, fetchInviteInfo, saveReferralCode, normalizeCode } from "@/lib/referral";
import EmailHint, { useTouched } from "@/components/auth/EmailHint";
import { emailTypo } from "@/lib/emailCheck";

const PASSWORD_RULES = [
  { id: "length", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { id: "lower", label: "A lowercase letter (a-z)", test: (p) => /[a-z]/.test(p) },
  { id: "upper", label: "An uppercase letter (A-Z)", test: (p) => /[A-Z]/.test(p) },
  { id: "number", label: "A number (0-9)", test: (p) => /[0-9]/.test(p) },
  { id: "symbol", label: "A symbol (e.g. !@#$%)", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const AGREE_ERROR = "Please agree to the Terms of Service and Privacy Policy to create an account.";

export default function Register() {
  usePageTitle("Sign up");
  const lastMethod = getLastLoginMethod();
  const queryParams = new URLSearchParams(window.location.search);
  const initialEmail = queryParams.get("email") || "";
  const autoRedirected = queryParams.get("autoRedirected") === "true";
  // From Login: signed up earlier but never entered the code. A fresh code was just sent, so open the code boxes.
  const openVerify = queryParams.get("verify") === "1" && !!initialEmail;

  const [email, setEmail] = useState(sanitizeEmailInput(initialEmail));
  const [emailTouched, touchEmail] = useTouched();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [googleBusy, setGoogleBusy] = useState(false);
  // Came from an invite link (?ref=CODE, remembered on this device): show who invited them.
  const [invite, setInvite] = useState(null);
  useEffect(() => {
    const code = getStoredReferral();
    if (!code) return;
    let alive = true;
    fetchInviteInfo(code).then((info) => { if (alive) setInvite(info); });
    return () => { alive = false; };
  }, []);
  // No link? The code can be typed in instead ("Have an invite code?"). Checked first, then saved like a link's code.
  const [codeOpen, setCodeOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const applyCode = async () => {
    const code = normalizeCode(codeInput);
    if (!code) { setCodeError("Please enter the invite code (6 to 12 letters and numbers)."); return; }
    setCodeBusy(true); setCodeError("");
    const info = await fetchInviteInfo(code);
    setCodeBusy(false);
    if (!info?.valid) { setCodeError("That invite code isn't valid or isn't active. Check it with the person who sent it."); return; }
    saveReferralCode(code);
    setInvite(info);
    setCodeOpen(false);
  };
  const [infoBanner] = useState(autoRedirected ? "No account found with this email. Create an account below to get started!" : "");
  const [loading, setLoading] = useState(false);
  const [showOtp, setShowOtp] = useState(openVerify);
  const [resendIn, setResendIn] = useState(openVerify ? 30 : 0); // seconds until Resend can be tapped again
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);
  // Already signed in (and not in the middle of verifying): straight into the app.
  const { isAuthenticated, authChecked } = useAuth();
  useEffect(() => { if (authChecked && isAuthenticated && !showOtp) window.location.replace(safeReturnTo()); }, [authChecked, isAuthenticated]);
  const [otpCode, setOtpCode] = useState("");
  // Something typed on this page: a quiet critical update (usePWA.js) waits instead of reloading and wiping it.
  const typedSomething = Boolean(password || confirmPassword || codeInput || otpCode);
  useEffect(() => {
    if (!typedSomething) return undefined;
    window.__kramashaUnsaved = (window.__kramashaUnsaved || 0) + 1;
    return () => { window.__kramashaUnsaved = Math.max(0, (window.__kramashaUnsaved || 1) - 1); };
  }, [typedSomething]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const passwordChecks = PASSWORD_RULES.map((r) => ({ ...r, ok: r.test(password) }));
  const passwordValid = passwordChecks.every((r) => r.ok);
  const passwordsMatch = password === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    touchEmail();
    // The email first: typed correctly.
    const emailIssue = emailTypo(email);
    if (emailIssue) { setError(emailIssue); return; }
    if (!passwordValid) {
      setError("Please meet all the password requirements.");
      return;
    }
    if (!agreed) {
      setError(AGREE_ERROR);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const data = await base44.auth.register({ email, password });
      // If user is already confirmed, they should log in instead
      // (Supabase hides "already registered" by returning a user with no identities and no error.)
      if ((data?.user?.email_confirmed_at || data?.user?.identities?.length === 0) && !data?.session) {
        throw new Error("An account with this email already exists. Try logging in instead.");
      }
      
      // If Supabase gave us a session immediately (e.g. Email Confirmation is OFF), redirect directly
      if (data?.session) {
        window.location.href = safeReturnTo();
        return;
      }

      setShowOtp(true);
      setResendIn(30);
    } catch (err) {
      const msg = typeof err === 'string' ? err : (err?.message || err?.error_description || "Failed to send verification code. Please try again.");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (code = otpCode) => {
    if (loading || String(code).length < 6) return;
    setError("");
    setLoading(true);
    try {
      await base44.auth.verifyOtp({ email, otpCode: code });
      window.location.href = safeReturnTo();
    } catch (err) {
      const msg = typeof err === 'string' ? err : (err?.message || err?.error_description || "Invalid verification code. Please try again.");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (loading || resendIn > 0) return;
    setError("");
    setLoading(true);
    try {
      await base44.auth.resendOtp(email);
      setResendIn(30);
      toast({
        title: "Code sent",
        description: "Check your email for the new code.",
      });
    } catch (err) {
      const msg = typeof err === 'string' ? err : (err?.message || err?.error_description || "Failed to resend code. Please try again.");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Shows progress straight away, so the button never looks dead while the browser heads to Google.
  const handleGoogle = async () => {
    if (googleBusy) return;
    setGoogleBusy(true);
    setError("");
    try { await base44.auth.loginWithProvider("google", safeReturnTo()); }
    catch { setError("Could not open Google. Please try again."); setGoogleBusy(false); }
  };

  const returnTo = safeReturnTo();
  const loginLink = "/login" + (returnTo !== "/" ? "?returnTo=" + encodeURIComponent(returnTo) : "");

  return (
    <div className="min-h-dvh flex bg-[#FDFBF8]">
      {/* The whole page scrolls (no scroll box inside it); the picture on wide screens stays in place. */}
      {/* Left — form area */}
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
          {showOtp ? (
            <>
              <h1 className="text-3xl font-bold tracking-tight text-[#1A1D21]">Verify your email</h1>
              <p className="text-[#8F9296] mt-2 mb-8">We sent a 6-digit code to {email}</p>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-sm border border-red-100">
                  {error}
                </div>
              )}

              <div className="flex justify-center mb-6">
                <InputOTP
                  maxLength={6}
                  value={otpCode}
                  onChange={(v) => { setOtpCode(v); if (error) setError(""); }}
                  onComplete={(v) => handleVerify(v)}
                  status={error ? "error" : undefined}
                  variant="light"
                  autoFocus
                  autoComplete="one-time-code"
                >
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </div>

              <Button
                className="w-full h-12 bg-[#2D4899] hover:bg-[#243A7A] text-white font-medium rounded-xl gap-2 group"
                onClick={() => handleVerify()}
                disabled={loading || otpCode.length < 6}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    Verify
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </Button>

              <p className="text-center text-sm text-[#8F9296] mt-4">
                Didn't receive the code?{" "}
                <button onClick={handleResend} disabled={loading || resendIn > 0} className="text-[#2D4899] font-medium hover:underline disabled:text-[#B5B7BB] disabled:no-underline">
                  {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend"}
                </button>
              </p>
              <p className="text-center text-sm text-[#8F9296] mt-2">
                Wrong email?{" "}
                <button type="button" onClick={() => { setShowOtp(false); setOtpCode(""); setError(""); }} className="text-[#2D4899] font-medium hover:underline">
                  Change it
                </button>
              </p>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-bold tracking-tight text-[#1A1D21]">Create your account</h1>
              <p className="text-[#8F9296] mt-2 mb-8">Sign up to get started with Kramasha.</p>

              {invite?.valid && !error && (
                <div className="mb-4 p-3.5 rounded-xl bg-[#FBF6E9] border border-[#E9D9AE] text-sm text-[#5C4A1E] flex items-start gap-2.5">
                  <Gift className="w-4 h-4 mt-0.5 shrink-0 text-[#8A6D2B]" />
                  <span><strong className="font-semibold">{invite.business}</strong> invited you. Sign up and get <strong className="font-semibold">{invite.days} days of Pro free</strong>.</span>
                </div>
              )}

              {!invite?.valid && (
                <div className="mb-4 -mt-4">
                  {!codeOpen ? (
                    <button type="button" onClick={() => setCodeOpen(true)} className="text-sm text-[#2D4899] font-medium hover:underline inline-flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5" /> Have an invite code?
                    </button>
                  ) : (
                    <div>
                      <div className="flex gap-2">
                        <Input value={codeInput} onChange={(e) => { setCodeInput(e.target.value.toUpperCase()); setCodeError(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCode(); } }}
                          placeholder="Invite code" aria-label="Invite code" aria-invalid={codeError ? true : undefined} aria-describedby={codeError ? "invite-code-error" : undefined} autoCapitalize="characters" autoComplete="off" maxLength={14} className="h-12 bg-white border-[#E5E3DF] rounded-xl text-[#1A1D21] placeholder:text-[#B5B7BB] placeholder:font-sans placeholder:tracking-normal placeholder:normal-case font-mono tracking-wider uppercase" />
                        <Button type="button" onClick={applyCode} disabled={codeBusy} aria-busy={codeBusy} aria-label={codeBusy ? "Checking invite code" : undefined} className="h-12 px-5 min-w-[84px] shrink-0 bg-[#2D4899] hover:bg-[#243A7A] text-white font-medium rounded-xl">{codeBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Apply"}</Button>
                      </div>
                      {codeError && <p id="invite-code-error" role="alert" className="mt-1.5 text-xs text-red-600">{codeError}</p>}
                    </div>
                  )}
                </div>
              )}

              {infoBanner && !error && (
                <div className="mb-4 p-3 rounded-lg bg-blue-50 text-blue-700 text-sm border border-blue-100">
                  {infoBanner}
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
                  <Label htmlFor="password" className="text-sm font-medium text-[#1A1D21]">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8F9296]" aria-hidden="true" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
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
                  {password.length > 0 && !passwordValid && (
                    <ul className="space-y-1 pt-1" aria-live="polite">
                      {passwordChecks.map((r) => (
                        <li key={r.id} className={`flex items-center gap-2 text-xs ${r.ok ? "text-green-600" : "text-[#8F9296]"}`}>
                          {r.ok ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Circle className="w-3.5 h-3.5" aria-hidden="true" />}
                          {r.label}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirm" className="text-sm font-medium text-[#1A1D21]">Confirm password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8F9296]" aria-hidden="true" />
                    <Input
                      id="confirm"
                      type={showConfirm ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pl-11 pr-11 h-12 bg-white border-[#E5E3DF] rounded-xl text-[#1A1D21] placeholder:text-[#B5B7BB]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm(!showConfirm)}
                      className="no-press absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8F9296] hover:text-[#1A1D21] transition-colors"
                      tabIndex={-1}
                    >
                      <EyeToggle shown={showConfirm} />
                    </button>
                  </div>
                  {confirmPassword.length > 0 && (
                    <p
                      className={`flex items-center gap-2 text-xs pt-1 ${passwordsMatch ? "text-green-600" : "text-red-600"}`}
                      aria-live="polite"
                    >
                      {passwordsMatch ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <X className="w-3.5 h-3.5" aria-hidden="true" />}
                      {passwordsMatch ? "Passwords match" : "Passwords do not match"}
                    </p>
                  )}
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => { setAgreed(e.target.checked); if (e.target.checked) setError((prev) => (prev === AGREE_ERROR ? "" : prev)); }}
                    className="block mt-[2px]"
                    required
                  />
                  <span className="text-sm leading-5 text-[#8F9296]">
                    I agree to the{" "}
                    <Link to="/terms" target="_blank" rel="noopener noreferrer" className="text-[#2D4899] font-medium hover:underline">Terms of Service</Link>
                    {" "}and{" "}
                    <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="text-[#2D4899] font-medium hover:underline">Privacy Policy</Link>.
                  </span>
                </label>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 bg-[#2D4899] hover:bg-[#243A7A] text-white font-medium rounded-xl gap-2 group"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending code...
                    </>
                  ) : (
                    <>
                      Create account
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
              <p className="text-center text-xs text-[#8F9296] mt-2">
                By continuing with Google you agree to the{" "}
                <Link to="/terms" target="_blank" rel="noopener noreferrer" className="text-[#2D4899] hover:underline">Terms</Link>
                {" "}and{" "}
                <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="text-[#2D4899] hover:underline">Privacy Policy</Link>.
              </p>

              {/* Footer link */}
              <p className="text-center text-sm text-[#8F9296] mt-6">
                Already have an account?{" "}
                <Link to={loginLink} className="text-[#2D4899] font-medium hover:underline">
                  Log in
                </Link>
              </p>
            </>
          )}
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