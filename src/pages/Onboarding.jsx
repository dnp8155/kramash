import { useState, useEffect, useRef } from "react";
import { lookupCity } from "@/lib/cityMapping";
import { markSetupWelcomePending } from "@/components/events/SetupWelcomeSheet";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { supabase } from "@/lib/supabaseClient";
import { claimStoredReferral } from "@/lib/referral";
import { resetTour } from "@/lib/appTour";
import { trackSaving } from "@/lib/savingTracker";
import { useAuth } from "@/lib/AuthContext";
import Logo from "@/components/common/Logo";
import AppLoadingScreen from "@/components/common/AppLoadingScreen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Check, User, Phone, Mail, Globe, Building2, MapPin, ReceiptIndianRupee as Receipt, PartyPopper, Camera, Briefcase, Compass, Sofa, Scissors, Megaphone, UtensilsCrossed, HardHat } from "lucide-react";
import { BUSINESS_CATEGORIES, BUSINESS_CATEGORY_OPTIONS, categoryLabel, getBusinessTerminology } from "@/lib/businessTerminology";
import { BUSINESS_TYPE_ICONS } from "@/lib/businessTypeProfiles";
import { getIndustryPresets } from "@/constants/industryPresets";
import { getMemberTypePresets } from "@/lib/memberTypeService";
import { getExpenseCategoryPresets } from "@/constants/financeConfig";
import { ensureDefaultFY } from "@/lib/financialYearService";
import { setFyStartMonth } from "@/lib/dates";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { isValidIndianMobile, sanitizePhoneInput, sanitizeEmailInput, isStrictEmail, PHONE_HINT } from "@/lib/validation";
import { withRetry } from "@/lib/apiRetry";
import { cn } from "@/lib/utils";

import { TIMEZONES_CORE, CURRENCY_TIMEZONE } from "@/constants/regions";
const currencies = ["INR (₹)", "USD ($)", "EUR (€)", "AED (د.إ)"];
const timezones = TIMEZONES_CORE;
const gstRates = [0, 5, 12, 18, 28];
const FY_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// India's financial year runs April to March; most other places use the calendar year. Only a suggestion.
const suggestedFyMonth = (country) => (!String(country || "").trim() || /^india$/i.test(String(country).trim()) ? 4 : 1);

// Same look as the Sign in / Sign up fields: tall, white, rounded-xl, leading icon.
const AUTH_INPUT = "h-12 bg-white border-[#E5E3DF] rounded-xl text-[#1A1D21] placeholder:text-[#B5B7BB]";
const AUTH_SELECT = "w-full h-12 px-3 bg-white border border-[#E5E3DF] rounded-xl text-[#1A1D21] focus:outline-none focus:ring-2 focus:ring-ring/40";
const BTN_PRIMARY = "h-12 bg-[#2D4899] hover:bg-[#243A7A] text-white font-medium rounded-xl";
// The Continue / Back row sticks to the bottom of the screen on a phone, sitting above the browser's bottom bar and the
// home indicator (safe-area inset), like the app's own bottom menu, instead of ending up under them.
const STEP_ACTIONS = "sticky bottom-0 z-10 -mx-6 sm:-mx-8 -mb-6 sm:-mb-8 px-6 sm:px-8 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-8 bg-card rounded-b-[15px]";
const BTN_OUTLINE = "h-12 rounded-xl border-[#E5E3DF] bg-white text-[#1A1D21] hover:bg-[#EDEAE4] hover:border-[#E5E3DF] hover:!text-[#1A1D21]";
const FIELD_ICONS = {
  custom_business_type: Briefcase, your_name: User, name: Building2, phone: Phone, email: Mail,
  city: MapPin, state: MapPin, country: Globe, gstin: Receipt, gst_business_name: Building2,
  gst_billing_address: MapPin, gst_state: MapPin,
};

function IconInput({ icon: Icon, className, ...props }) {
  return (
    <div className="relative">
      <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8F9296]" aria-hidden="true" />
      <Input className={cn(AUTH_INPUT, "pl-11", className)} {...props} />
    </div>
  );
}

const ICON_COMPONENTS = { Camera, PartyPopper, Building2, Sofa, Scissors, Briefcase, Megaphone, UtensilsCrossed, HardHat, Compass };
const CATEGORY_ICONS = Object.fromEntries(Object.entries(BUSINESS_TYPE_ICONS).map(([key, name]) => [key, ICON_COMPONENTS[name]]));

export default function Onboarding() {
  const { user, checkUserAuth } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const { saving, start, stop } = useSubmitGuard();
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState("");
  const [enterError, setEnterError] = useState("");
  const [form, setForm] = useState({
    your_name: "", name: "", business_category: "", custom_business_type: "", business_type: "",
    phone: "", email: sanitizeEmailInput(user?.email), city: "", state: "", country: "India", currency: "INR", timezone: "Asia/Kolkata", fy_start_month: 4,
    gst_enabled: false, gstin: "", gst_business_name: "", gst_billing_address: "", gst_state: "", default_gst_rate: 18
  });

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  // A known city fills in its state and country (still editable). Same lookup as Preferences → Profile & Workspace.
  // Currency and time zone follow the city until the person picks one themselves; after that their choice is kept.
  // So Dubai → AED, then changing the city to Mumbai → back to INR, but a currency chosen by hand is never overridden.
  const currencyPicked = useRef(false);
  const timezonePicked = useRef(false);
  const fyPicked = useRef(false);
  const onCityChange = (val) => {
    const match = lookupCity(val);
    setForm((p) => {
      const next = { ...p, city: val };
      if (!match) return next;
      next.state = match.state;
      next.country = match.country;
      const cur = match.country === "India" ? "INR" : match.currency;
      if (cur && !currencyPicked.current) next.currency = cur;
      const tz = CURRENCY_TIMEZONE[next.currency];
      if (cur && tz && !timezonePicked.current) next.timezone = tz;
      if (!fyPicked.current) next.fy_start_month = suggestedFyMonth(next.country);
      return next;
    });
  };
  const createdRef = useRef(false);
  // The form stays hidden until we know this person has no workspace yet, so someone who already has one
  // is taken into the app without the setup form flashing on screen first.
  const [checkingWorkspace, setCheckingWorkspace] = useState(true);
  // The "do you already have a workspace?" check failed (no internet): never show the form then, or someone who
  // already has a workspace could make a second one. They get a Retry screen instead.
  const [checkFailed, setCheckFailed] = useState(false);
  const [checkTry, setCheckTry] = useState(0);

  // The business-type list scrolls inside its own box, and while more is hidden below it fades out at the bottom, so
  // the next items peek through (about the last fifth of the box) and it is clear there is more to choose from.
  const listRef = useRef(null);
  const [moreBelow, setMoreBelow] = useState(false);
  const checkMore = () => {
    const el = listRef.current;
    if (el) setMoreBelow(el.scrollTop + el.clientHeight < el.scrollHeight - 6);
  };
  useEffect(() => {
    checkMore();
    window.addEventListener("resize", checkMore);
    return () => window.removeEventListener("resize", checkMore);
  }, [step, checkingWorkspace, form.business_category]);

  // Someone who already has a workspace (refresh, back button, second tab) must not
  // be able to create another one — send them straight into the app.
  useEffect(() => {
    if (!user?.id) { setCheckingWorkspace(false); return; }
    let cancelled = false;
    base44.entities.WorkspaceMember.filter({ user_id: user.id })
      .then((m) => {
        if (cancelled) return;
        if (!createdRef.current && m && m.length > 0) navigate("/events", { replace: true }); // keep the loading screen up while leaving
        else setCheckingWorkspace(false);
      })
      .catch(() => { if (!cancelled) { setCheckFailed(true); setCheckingWorkspace(false); } });
    return () => { cancelled = true; };
  }, [user?.id, navigate, checkTry]);

  // Warm the first screens' code while the welcome page is showing.
  useEffect(() => {
    if (step === 5) { import("@/pages/Events").catch(() => {}); import("@/pages/Dashboard").catch(() => {}); }
  }, [step]);

  const createWorkspace = async () => {
    if (!start()) return;
    setError("");
    if (!form.your_name.trim()) { setError("Please enter your name."); stop(); return; }
    if (!form.name.trim()) { setError("Please enter your business name."); stop(); return; }
    if (!form.phone.trim() || !isValidIndianMobile(form.phone)) { setError(PHONE_HINT); stop(); return; }
    if (!form.email.trim() || !isStrictEmail(form.email)) { setError("Please enter a valid email address (letters, numbers and . _ % + - only)."); stop(); return; }
    if (!form.city.trim()) { setError("Please enter your city."); stop(); return; }
    if (isIndia && !form.state.trim()) { setError("Please enter your state."); stop(); return; }
    try {
      const category = form.business_category || BUSINESS_CATEGORIES.OTHER;
      const businessType = category === BUSINESS_CATEGORIES.OTHER ? (form.custom_business_type || "Other") : categoryLabel(category);
      const { error: profileErr } = await trackSaving(() => withRetry(() => supabase.from('profiles').upsert({ id: user.id, email: user.email, full_name: form.your_name.trim(), phone: form.phone || null }, { onConflict: 'id' })));
      if (profileErr) { setError("We couldn't save your details. Please check your internet and try again."); stop(); return; }
      const { your_name: _yourName, ...workspaceData } = form;
      const presets = getIndustryPresets(category);
      const memberTypes = getMemberTypePresets(category);
      // Already has a workspace (second tab, or the first check was cut short): go in, never make a second one.
      const already = await withRetry(() => base44.entities.WorkspaceMember.filter({ user_id: user.id }));
      if (already && already.length > 0) { createdRef.current = true; navigate("/events", { replace: true }); return; }
      // A workspace left behind by an earlier try whose connection dropped before the membership was saved:
      // finish that one instead of making another (Admin would otherwise show an empty workspace).
      let leftover = null;
      try {
        const own = await base44.entities.Workspace.filter({ owner_user_id: user.id });
        leftover = (own || [])[0] || null;
      } catch { /* none readable: create as usual */ }
      const workspaceFields = { ...workspaceData, ...(form.currency === "INR" ? {} : { gst_enabled: false, gstin: "", gst_business_name: "", gst_billing_address: "", gst_state: "" }), email: form.email.trim(), business_category: category, business_type: businessType, owner_user_id: user.id, plan_type: "free", plan_status: "active", team_member_types: JSON.stringify(memberTypes), number_format: form.currency === "INR" ? "indian" : "western" };
      const workspace = leftover
        ? await withRetry(() => base44.entities.Workspace.update(leftover.id, workspaceFields))
        : await withRetry(() => base44.entities.Workspace.create(workspaceFields));
      await withRetry(() => base44.entities.WorkspaceMember.create({ workspace_id: workspace.id, user_id: user.id, role: "owner", status: "active" }));
      createdRef.current = true;
      setFyStartMonth(Number(form.fy_start_month) || 4); // the first financial year below is built from the chosen month

      // Everything below only needs the workspace + membership, so run it in parallel
      // instead of one round trip after another. Failed tasks get one retry.
      const tasks = {
        link: () => base44.auth.updateMe({ linked_workspace_id: workspace.id }),
        roles: async () => { if (presets.roles.length > 0) await base44.entities.TeamRole.bulkCreate(presets.roles.map((r) => ({ ...r, workspace_id: workspace.id, status: "active" }))); },
        expenses: () => base44.entities.ExpenseCategory.bulkCreate(getExpenseCategoryPresets(category).map((n) => ({ workspace_id: workspace.id, name: n, status: "active" }))),
        fy: () => ensureDefaultFY(workspace.id),
        // The Free plan row (Admin's plan history). Only the server may write it, so this asks initWorkspaceSubscription.
        // Never fails onboarding: before that function is deployed, or if it errors, the app simply treats the
        // workspace as Free (resolveWorkspacePlan falls back to FREE).
        // Then, if they came from an invite link, their 15 free days of Pro. After the Free row, never alongside it,
        // so the Pro days are the newest plan. Never fails onboarding either.
        plan: async () => {
          await supabase.functions.invoke("initWorkspaceSubscription", { body: { workspace_id: workspace.id } }).catch(() => {});
          await claimStoredReferral(workspace.id);
          resetTour(user.id); // a new workspace always starts with the guided tour, even for someone who has seen it before
        },
        services: async () => {
          if (!Array.isArray(presets.services) || presets.services.length === 0) return;
          const existing = await base44.entities.Service.filter({ workspace_id: workspace.id });
          if (existing && existing.length > 0) return;
          // At most 3 starters: the Free plan allows 5 services, so a new workspace never starts at its limit.
          await base44.entities.Service.bulkCreate(presets.services.slice(0, 3).map((s) => ({ ...s, workspace_id: workspace.id, status: "active" })));
        },
      };
      const names = Object.keys(tasks);
      const first = await Promise.allSettled(names.map((n) => tasks[n]()));
      const failed = names.filter((_, i) => first[i].status === "rejected");
      if (failed.length > 0) {
        await new Promise((r) => setTimeout(r, 600));
        await Promise.allSettled(failed.map((n) => tasks[n]()));
      }
      // Refresh the cached user so Preferences shows the same full name entered here.
      try { await checkUserAuth(false); } catch { /* non-fatal */ }
      // Trigger Welcome Email (best-effort)
      try {
        supabase.functions.invoke("sendWelcomeEmail", {
          body: { email: form.email.trim() || user.email, name: form.your_name.trim() }
        }).catch(() => {});
      } catch { /* best-effort */ }
      markSetupWelcomePending(); // even if they refresh on the next screen, the Events page still greets them once
      setStep(5);
    } catch (err) {
      // Network trouble reads as a plain sentence; anything else keeps its own message (no database wording).
      const msg = String(err?.message || "");
      setError(/fetch|network|timeout|load failed/i.test(msg) || !msg ? "We couldn't reach the server. Please check your internet and try again." : "Something went wrong while creating your workspace. Please try again.");
    }
    finally { stop(); }
  };

  const enterApp = async () => {
    if (entering) return;
    setEntering(true);
    setEnterError("");
    try {
      const memberships = await withRetry(() => base44.entities.WorkspaceMember.filter({ user_id: user.id }));
      if (!memberships || memberships.length === 0) throw new Error("Your workspace is still being set up.");
      markSetupWelcomePending(); // the Events page greets a brand-new workspace once
      navigate("/events", { replace: true });
    } catch (e) {
      setEnterError(e?.message || "Couldn't open your workspace.");
      setEntering(false);
    }
  };

  const canNext1 = !!form.business_category && (form.business_category !== BUSINESS_CATEGORIES.OTHER || form.custom_business_type.trim());
  // Country decides how strict the form is: the state is only required for India.
  const isIndia = !form.country.trim() || /^india$/i.test(form.country.trim());
  const canNext2 = form.your_name.trim() && form.name.trim() && form.phone.trim() && isValidIndianMobile(form.phone) && isStrictEmail(form.email);
  const canNext3 = form.city.trim() && (!isIndia || form.state.trim()) && form.country.trim();

  if (checkingWorkspace) return <AppLoadingScreen />;
  if (checkFailed) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background p-6">
        <div className="max-w-sm w-full bg-card border border-border rounded-[15px] p-6 text-center space-y-3">
          <h1 className="text-base font-semibold text-foreground">Couldn't check your workspace</h1>
          <p className="text-sm text-muted-foreground">Please check your internet connection, then try again.</p>
          <Button data-enter className={cn(BTN_PRIMARY, "w-full")} onClick={() => { setCheckFailed(false); setCheckingWorkspace(true); setCheckTry((n) => n + 1); }}>Retry</Button>
        </div>
      </div>
    );
  }
  // The business's own words (Events / Projects / Shoots…) once a type is picked.
  const termPicked = getBusinessTerminology({ business_category: form.business_category || BUSINESS_CATEGORIES.OTHER });

  return (
    <div className="min-h-dvh flex items-center justify-center bg-background px-4 pt-8 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-lg">
        <div className="flex justify-center mb-6"><Logo size={48} className="rounded-xl bg-white shadow-sm" /></div>
        <div className="flex items-center mb-8">
          {[1, 2, 3, 4].map((s) => {
            const hasGst = form.currency === "INR";
            const ease = "cubic-bezier(0.32, 0.72, 0, 1)";
            // Dot 4 (GST) shrinks to nothing and the line before it folds away, so the dots re-space instead of jumping.
            if (s === 4) {
              return (
                <div key={s} aria-hidden={!hasGst} className="shrink-0 overflow-hidden motion-reduce:!transition-none" style={{ width: hasGst ? 32 : 0, opacity: hasGst ? 1 : 0, transition: `width 500ms ${ease}, opacity 300ms` }}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${step >= s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{step > s ? <Check className="w-4 h-4" /> : s}</div>
                </div>
              );
            }
            const lastShown = s === 3 && !hasGst;
            return (
              <div key={s} className="flex items-center motion-reduce:!transition-none" style={{ flexGrow: lastShown ? 0 : 1, flexShrink: 1, flexBasis: "0%", transition: `flex-grow 500ms ${ease}` }}>
                <div className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-sm font-medium ${step >= s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{step > s ? <Check className="w-4 h-4" /> : s}</div>
                <div className={`h-0.5 flex-1 motion-reduce:!transition-none ${step > s ? "bg-primary" : "bg-muted"}`} style={{ marginInline: lastShown ? 0 : 8, opacity: lastShown ? 0 : 1, transition: `margin 500ms ${ease}, opacity 300ms, background-color 300ms` }} />
              </div>
            );
          })}
        </div>

        {/* Enter in a text box presses this step's main button (Continue / Create Workspace), if it's enabled. */}
        <div
          className="bg-card rounded-[15px] shadow-sm border border-border p-6 sm:p-8"
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.target.tagName !== "INPUT") return;
            const btn = e.currentTarget.querySelector("button[data-enter]:not([disabled])");
            if (btn) { e.preventDefault(); btn.click(); }
          }}
        >
          {error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}

          {step === 1 && (
            <StepShell icon={Compass} title="What type of business do you run?" subtitle="Choose your industry. It sets the words the app uses (like Event or Project) and can't be changed later.">
              <div
                ref={listRef}
                onScroll={checkMore}
                className="max-h-[min(26rem,52dvh)] overflow-y-auto overscroll-contain scrollbar-thin -mx-1 px-1 py-1"
                style={moreBelow ? { WebkitMaskImage: "linear-gradient(to bottom, #000 76%, transparent 100%)", maskImage: "linear-gradient(to bottom, #000 76%, transparent 100%)" } : undefined}
              >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {BUSINESS_CATEGORY_OPTIONS.map((opt) => {
                  const Icon = CATEGORY_ICONS[opt.value];
                  const selected = form.business_category === opt.value;
                  return (
                    <button key={opt.value} type="button" onClick={() => set("business_category", opt.value)} className={`text-left p-4 rounded-xl border-2 transition-all ${selected ? "border-primary bg-primary/5" : "border-border hover:border-primary/40 hover:bg-muted/40"}`}>
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-2 ${selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}><Icon className="w-[18px] h-[18px]" /></div>
                      <div className="text-sm font-semibold text-foreground">{opt.label}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 leading-snug">{opt.description}</div>
                    </button>
                  );
                })}
              </div>
              </div>
              {form.business_category === BUSINESS_CATEGORIES.OTHER && (
                <div className="space-y-1.5 animate-fade-in">
                  <Label className="text-sm font-medium text-[#1A1D21]">Business Type / Industry Name <span className="text-destructive">*</span></Label>
                  <IconInput icon={FIELD_ICONS.custom_business_type} value={form.custom_business_type} onChange={(e) => set("custom_business_type", e.target.value)} placeholder="Business type / industry" autoFocus />
                  <p className="text-xs text-muted-foreground">Tell us what you do — this customises your workspace.</p>
                </div>
              )}
              <div className={STEP_ACTIONS}>
  <Button data-enter className={cn(BTN_PRIMARY, "w-full")} disabled={!canNext1} onClick={() => setStep(2)}>Continue</Button>
              </div>
            </StepShell>
          )}

          {step === 2 && (
            <StepShell icon={Building2} title="Business Details" subtitle="Tell us about your business.">
              <Field label="Your Name *"><IconInput icon={FIELD_ICONS.your_name} value={form.your_name} onChange={(e) => set("your_name", e.target.value)} placeholder="Full name" autoFocus name="your_name" autoComplete="name" /></Field>
              <Field label="Business / Workspace Name *"><IconInput icon={FIELD_ICONS.name} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Business name" name="workspace_name" autoComplete="organization" /></Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Phone *"><IconInput icon={FIELD_ICONS.phone} value={form.phone} onChange={(e) => set("phone", sanitizePhoneInput(e.target.value))} inputMode="tel" placeholder="Mobile number" />
                  <p className="mt-1.5 text-[11px] text-muted-foreground">Outside India? Start with your country code, for example +1 202 555 0123 or +44 7911 123456.</p>
                </Field>
                <Field label="Email *"><IconInput icon={FIELD_ICONS.email} type="email" value={form.email} onChange={(e) => set("email", sanitizeEmailInput(e.target.value))} placeholder="Email address" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} name="email" /></Field>
              </div>
              <div className={cn(STEP_ACTIONS, "flex gap-2")}><Button variant="outline" className={cn(BTN_OUTLINE, "flex-1")} onClick={() => setStep(1)}>Back</Button><Button data-enter className={cn(BTN_PRIMARY, "flex-1")} disabled={!canNext2} onClick={() => setStep(3)}>Continue</Button></div>
            </StepShell>
          )}

          {step === 3 && (
            <StepShell icon={MapPin} title="Location & Preferences" subtitle="Where is your business based?">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="City *"><IconInput icon={FIELD_ICONS.city} value={form.city} onChange={(e) => onCityChange(e.target.value)} placeholder="City" autoFocus /></Field>
                <Field label={isIndia ? "State *" : "State / Region"}><IconInput icon={FIELD_ICONS.state} value={form.state} onChange={(e) => set("state", e.target.value)} placeholder="State" /></Field>
                <Field label="Country *"><IconInput icon={FIELD_ICONS.country} value={form.country} onChange={(e) => { const v = e.target.value; setForm((p) => ({ ...p, country: v, ...(fyPicked.current ? {} : { fy_start_month: suggestedFyMonth(v) }) })); }} placeholder="Country" /></Field>
                <Field label="Currency"><select value={form.currency} onChange={(e) => { currencyPicked.current = true; set("currency", e.target.value); }} className={AUTH_SELECT}>{currencies.map((c) => <option key={c} value={c.split(" ")[0]}>{c}</option>)}</select></Field>
                <Field label="Timezone" className="sm:col-span-2"><select value={form.timezone} onChange={(e) => { timezonePicked.current = true; set("timezone", e.target.value); }} className={AUTH_SELECT}>{timezones.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></Field>
                <Field label="Financial year starts in" className="sm:col-span-2">
                  <select value={form.fy_start_month} onChange={(e) => { fyPicked.current = true; set("fy_start_month", Number(e.target.value)); }} className={AUTH_SELECT}>{FY_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
                  <p className="text-xs text-[#8F9296] mt-1.5 leading-relaxed">
                    {termPicked.workItemPlural}, payments and reports are grouped by financial year ({FY_MONTHS[form.fy_start_month - 1]} to {FY_MONTHS[(form.fy_start_month + 10) % 12]}). Pick the month your accounts year starts. You can change it in Preferences until you add your first {termPicked.workItemSingular.toLowerCase()} or payment; after that it is locked.
                  </p>
                </Field>
              </div>
              <div className={cn(STEP_ACTIONS, "flex gap-2")}><Button variant="outline" className={cn(BTN_OUTLINE, "flex-1")} onClick={() => setStep(2)}>Back</Button><Button data-enter className={cn(BTN_PRIMARY, "flex-1")} disabled={!canNext3 || (form.currency !== "INR" && saving)} onClick={() => (form.currency === "INR" ? setStep(4) : createWorkspace())}><span key={form.currency === "INR" ? "next" : "create"} className="animate-fade-in inline-flex items-center">{form.currency === "INR" ? "Continue" : saving ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating…</>) : "Create Workspace"}</span></Button></div>
            </StepShell>
          )}

          {step === 4 && (
            <StepShell icon={Receipt} title="GST Registration" subtitle="Is your business GST registered?">
              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => set("gst_enabled", false)} className={`h-12 rounded-xl border text-sm font-medium ${!form.gst_enabled ? "border-primary bg-primary/5 text-foreground" : "border-border text-muted-foreground"}`}>No</button>
                <button onClick={() => set("gst_enabled", true)} className={`h-12 rounded-xl border text-sm font-medium ${form.gst_enabled ? "border-primary bg-primary/5 text-foreground" : "border-border text-muted-foreground"}`}>Yes</button>
              </div>
              {form.gst_enabled && (
                <div className="space-y-4 mt-4 animate-fade-in">
                  <Field label="GSTIN *"><IconInput icon={FIELD_ICONS.gstin} value={form.gstin} onChange={(e) => set("gstin", e.target.value)} placeholder="GSTIN" /></Field>
                  <Field label="Registered Business Name *"><IconInput icon={FIELD_ICONS.gst_business_name} value={form.gst_business_name} onChange={(e) => set("gst_business_name", e.target.value)} placeholder="Registered business name" /></Field>
                  <Field label="GST Billing Address *"><IconInput icon={FIELD_ICONS.gst_billing_address} value={form.gst_billing_address} onChange={(e) => set("gst_billing_address", e.target.value)} placeholder="Billing address" /></Field>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="GST State *"><IconInput icon={FIELD_ICONS.gst_state} value={form.gst_state} onChange={(e) => set("gst_state", e.target.value)} placeholder="State" /></Field>
                    <Field label="Default GST Rate (%)"><select value={form.default_gst_rate} onChange={(e) => set("default_gst_rate", Number(e.target.value))} className={AUTH_SELECT}>{gstRates.map((r) => <option key={r} value={r}>{r}%</option>)}</select></Field>
                  </div>
                </div>
              )}
              <div className={cn(STEP_ACTIONS, "flex gap-2")}><Button variant="outline" className={cn(BTN_OUTLINE, "flex-1")} onClick={() => setStep(3)}>Back</Button><Button data-enter className={cn(BTN_PRIMARY, "flex-1")} disabled={saving || (form.gst_enabled && (!form.gstin || !form.gst_business_name || !form.gst_billing_address || !form.gst_state))} onClick={createWorkspace}>{saving ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating…</>) : "Create Workspace"}</Button></div>
            </StepShell>
          )}

          {step === 5 && (
            <div className="text-center py-6">
              <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4"><PartyPopper className="w-8 h-8 text-success" /></div>
              <h2 className="text-xl font-semibold">Workspace created!</h2>
              <p className="text-sm text-muted-foreground mt-1 mb-6">{form.name} is ready. You're on the Free plan — welcome to Kramasha.</p>
              {enterError && <div className="mb-3 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{enterError}</div>}
              <Button data-enter className={cn(BTN_PRIMARY, "w-full")} disabled={entering} onClick={enterApp}>{entering ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" />Loading your workspace…</>) : (enterError ? "Try again" : "Enter Kramasha")}</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StepShell({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="animate-fade-in">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Icon className="w-5 h-5 text-primary" /></div>
        <div><h2 className="text-lg font-semibold">{title}</h2><p className="text-sm text-muted-foreground">{subtitle}</p></div>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Field({ label, className, children }) {
  return (<div className={className}><Label className="mb-2 block text-sm font-medium text-[#1A1D21]">{label}</Label>{children}</div>);
}