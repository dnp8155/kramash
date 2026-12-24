import PublicFooter from "@/components/common/PublicFooter";
import UnavailableScreen from "@/components/common/UnavailableScreen";
import { useState, useEffect, useRef } from "react";
import { richHtmlToText } from "@/lib/richText";
import { foldAdjustmentIntoSubtotal, impliedAdjustment } from "@/lib/quotationCalc";
import { useParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import PortalPageSkeleton from "@/components/common/PortalPageSkeleton";
import { useToast } from "@/components/ui/use-toast";
import { formatMoney, setNumberFormat } from "@/utils/format";
import { setDateFormat } from "@/lib/dates";
import { generateClientQuotationPdf } from "@/lib/quotationClientView";
import QuotationActionBar from "@/components/quotation/public/QuotationActionBar";
import QuotationHeaderBlock from "@/components/quotation/public/QuotationHeaderBlock";
import PortalMilestoneCard from "@/components/portal/PortalMilestoneCard";
import QuotationItemsTable from "@/components/quotation/public/QuotationItemsTable";
import QuotationMilestones from "@/components/quotation/public/QuotationMilestones";
import QuotationBankDetails from "@/components/quotation/public/QuotationBankDetails";
import QuotationSocialLinks from "@/components/quotation/public/QuotationSocialLinks";
import QuotationTerms from "@/components/quotation/public/QuotationTerms";
import QuotationSignSection from "@/components/quotation/public/QuotationSignSection";
import useSEO from "@/hooks/useSEO";
import { getPortalSession } from "@/lib/portalSession";
import LinkPasswordGate from "@/components/portal/LinkPasswordGate";
import { rememberLinkPassword, recallLinkPassword, tryPasswordCandidates } from "@/lib/portalShare";
import { invokeEarly } from "@/lib/earlyData";
import { invokeEdgeFunction } from "@/lib/edgeFunction";
import { RefreshCw, X } from "lucide-react";

function money(n, currency) {
  return formatMoney(n, currency);
}

// What the client actually reads: the quotation (without the clock-driven "expired" flag) and its items.
// Used to tell "the owner changed or revised this quotation" apart from changes that don't need a notice.
function contentSignature(d) {
  if (!d?.quotation) return "";
  const { expired: _expired, ...q } = d.quotation;
  try { return JSON.stringify({ q, items: d.items || [] }); } catch { return ""; }
}

// Remember, on this device, which version of this quotation the client last saw. When the link is opened again (or the
// open page notices a change) and the content is different from what was seen last, the notice shows ONCE and the new
// version becomes "seen", so it never repeats. A first-ever visit has nothing to compare with, so no notice.
const SEEN_PREFIX = "q_seen_";
function hashText(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return `${(h >>> 0).toString(36)}:${str.length}`;
}
function changedSinceLastSeen(token, d) {
  const sig = contentSignature(d);
  if (!sig || !token) return false;
  const now = hashText(sig);
  try {
    const key = SEEN_PREFIX + token;
    const before = localStorage.getItem(key);
    if (before === now) return false;
    localStorage.setItem(key, now);
    return !!before;
  } catch { return false; }
}

const RECHECK_MIN_MS = 15000; // never ask the server more often than this
const NOTICE_MS = 10000; // the "updated" notice hides itself after this

function parseSnapshot(json) {
  if (!json) return null;
  try { return JSON.parse(json); } catch { return null; }
}

// Convert typed name into a signature image (data URL) via canvas
function typedNameToDataUrl(name) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#1a1a1a";
    ctx.font = "italic 42px 'Brush Script MT', cursive, serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(name, canvas.width / 2, canvas.height / 2);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export default function ClientQuotationView() {
  const { token } = useParams();
  const { toast } = useToast();
  const signRef = useRef(null);
  const isPreview = new URLSearchParams(window.location.search).has("preview");

  const [data, setData] = useState(null);
  const [updatedNotice, setUpdatedNotice] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [signed, setSigned] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authenticating, setAuthenticating] = useState(false);

  const load = async (creds) => {
    const isAuthAttempt = !!creds;
    if (!isAuthAttempt) setLoading(true);
    else setAuthenticating(true);
    setError("");
    setAuthError("");
    try {
      const fetchWith = async (p) => {
        const payload = { public_token: token };
        if (p) payload.password = p;
        if (isPreview) payload.skip_tracking = true;
        // Opened from the client portal: the signed-in portal session skips the password prompt.
        const portal = getPortalSession();
        if (portal) { payload.portal_session_token = portal.token; payload.portal_client_id = portal.client_id; }
        const res = await invokeEarly("clientViewQuotation", payload);
        return res?.data || res;
      };
      let pw = creds?.password || recallLinkPassword(token);
      let d;
      // A typed password: small letters work too (generated passwords are CAPITALS + numbers).
      if (creds?.password) ({ result: d, password: pw } = await tryPasswordCandidates(creds.password, fetchWith, (r) => !!r?.requires_auth));
      else d = await fetchWith(pw);
      if (d.requires_auth) {
        setAuthRequired(true);
        setData(null);
      } else {
        setAuthRequired(false);
        if (pw) { rememberLinkPassword(token, pw); setAuthPassword(pw); }
        setData(d);
        if (changedSinceLastSeen(token, d)) setUpdatedNotice(true); // opened again after the owner updated it
        if (d.quotation.status === "accepted" && d.quotation.client_signature) {
          setSigned(true);
        }
      }
    } catch (e) {
      if (isAuthAttempt) {
        setAuthError(e?.message || "Incorrect password. Please try again.");
      } else {
        setError(e?.message || "Failed to load quotation");
      }
    } finally {
      if (!isAuthAttempt) setLoading(false);
      else setAuthenticating(false);
    }
  };

  useEffect(() => { load(); }, [token]);

  // ---- Stay current while the page is open ----
  // The page is loaded once. If the owner revises the quotation (same link, same password) while the client has it
  // open, the client would keep reading the old one. So when the client comes back to this tab, ask quietly for the
  // latest. If the content changed, swap it in and say so ONCE (see changedSinceLastSeen): the same notice shows when
  // the client opens the link again after an update, and never again for the same version.
  const dataRef = useRef(null);
  const lastCheckRef = useRef(0);
  const checkingRef = useRef(false);
  const busyRef = useRef(false);
  useEffect(() => { dataRef.current = data; }, [data]);
  useEffect(() => { busyRef.current = submitting || authenticating; }, [submitting, authenticating]);

  useEffect(() => {
    // Also in the owner's preview: the owner checks a revision the same way the client sees it. The check never
    // counts as a view (skip_tracking), so it does not touch the owner's "viewed" numbers.
    const check = async () => {
      const current = dataRef.current;
      if (!current || checkingRef.current || busyRef.current) return;
      if (Date.now() - lastCheckRef.current < RECHECK_MIN_MS) return;
      lastCheckRef.current = Date.now();
      checkingRef.current = true;
      try {
        const payload = { public_token: token, skip_tracking: true }; // not a new "view" for the owner
        const pw = recallLinkPassword(token);
        if (pw) payload.password = pw;
        const portal = getPortalSession();
        if (portal) { payload.portal_session_token = portal.token; payload.portal_client_id = portal.client_id; }
        const res = await invokeEdgeFunction("clientViewQuotation", payload);
        const fresh = res?.data || res;
        // Offline, a password change, or an unavailable link: say nothing, keep showing what is on screen.
        if (!fresh?.quotation || fresh.requires_auth) return;
        if (JSON.stringify(fresh) === JSON.stringify(dataRef.current)) return;
        setData(fresh);
        if (fresh.quotation.status === "accepted" && fresh.quotation.client_signature) setSigned(true);
        if (changedSinceLastSeen(token, fresh)) setUpdatedNotice(true);
      } catch { /* quiet: the next return to the tab tries again */ }
      finally { checkingRef.current = false; }
    };
    const onVisible = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
    };
  }, [token]);

  useEffect(() => {
    if (!updatedNotice) return undefined;
    const id = setTimeout(() => setUpdatedNotice(false), NOTICE_MS);
    return () => clearTimeout(id);
  }, [updatedNotice]);

  useEffect(() => {
    const business = parseSnapshot(data?.quotation?.business_snapshot);
    setDateFormat(business?.date_format);
    setNumberFormat(business?.number_format);
  }, [data]);

  const seoBusiness = parseSnapshot(data?.quotation?.business_snapshot);
  const seoTitle = seoBusiness?.name
    ? `Quotation from ${seoBusiness.name}`
    : "Your Quotation";
  useSEO({ noIndex: true, path: `/q/${token || ""}`, title: seoTitle });

  const handleSign = async ({ signature, signed_by_name, consent, typedName }) => {
    // If typed mode, convert typed name to signature image
    let sigData = signature;
    if (!sigData && typedName) {
      sigData = typedNameToDataUrl(typedName);
      if (!sigData) {
        toast({ title: "Could not create signature", description: "Please try drawing instead.", variant: "destructive" });
        return;
      }
    }
    if (!sigData) {
      toast({ title: "Signature required", description: "Please draw or type your signature.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const signPayload = {
        public_token: token,
        signature: sigData,
        signed_by_name,
        consent
      };
      if (authPassword) signPayload.password = authPassword;
      const portalSession = getPortalSession();
      if (portalSession) { signPayload.portal_session_token = portalSession.token; signPayload.portal_client_id = portalSession.client_id; }
      const res = await base44.functions.invoke("signQuotation", signPayload);
      const sd = res?.data || res;
      setSigned(true);
      setData((d) => ({ ...d, quotation: { ...d.quotation, ...sd.quotation } }));
      toast({ title: "Quotation accepted", description: "Your signature has been recorded." });
    } catch (e) {
      toast({ title: "Could not sign", description: e?.message || "Please try again.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!data) return;
    setDownloading(true);
    try {
      await generateClientQuotationPdf(data);
    } catch (e) {
      toast({ title: "PDF failed", description: e?.message || "Please try again.", variant: "destructive" });
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    document.body.classList.add("printing-quotation");
    window.print();
    window.onafterprint = () => {
      document.body.classList.remove("printing-quotation");
      window.onafterprint = null;
    };
  };

  const jumpToSign = () => {
    signRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // ---- Loading ----
  if (loading && !authRequired) {
    return <PortalPageSkeleton variant="document" />;
  }

  // ---- Auth gate ----
  if (authRequired && !data) {
    return <LinkPasswordGate title="Password required to view quotation" error={authError} busy={authenticating} onSubmit={(password) => load({ password })} />;
  }
  // ---- Error ----
  if (error) {
    return (
      <UnavailableScreen title="Quotation unavailable" message={error} />
    );
  }

  if (!data) return null;

  const { quotation: q, items } = data;
  const client = parseSnapshot(q.client_snapshot);
  const business = parseSnapshot(q.business_snapshot);
  const event = parseSnapshot(q.event_snapshot);
  const templateConfig = parseSnapshot(q.template_config) || {};
  const paymentMethod = templateConfig.payment?.method || "";
  const paymentInstructions = richHtmlToText(templateConfig.payment?.instructions || "");
  const currency = q.currency || "INR";
  const expired = q.expired || (q.valid_until && new Date(q.valid_until + "T23:59:59.999") < new Date());

  return (
    <div className="min-h-dvh bg-muted/30">
      {/* Action bar */}
      <QuotationActionBar
        validUntil={q.valid_until}
        onDownloadPdf={handleDownloadPdf}
        onPrint={handlePrint}
        onJumpToSign={jumpToSign}
        downloading={downloading}
        signed={signed}
        expired={expired}
      />

      {updatedNotice && (
        <div className="fixed inset-x-0 top-16 z-50 flex justify-center px-4 pointer-events-none print:hidden" role="status" aria-live="polite">
          <div className="pointer-events-auto flex items-start gap-3 max-w-md w-full rounded-[15px] border-[1.5px] border-primary bg-[linear-gradient(hsl(var(--primary)/0.06),hsl(var(--primary)/0.06))] bg-card px-4 py-3 shadow-[0_10px_24px_-10px_hsl(var(--primary)/0.45)]">
            <RefreshCw className="w-4 h-4 mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <p className="flex-1 text-sm text-foreground">
              This quotation was just updated. You're now seeing the latest version.
            </p>
            <button type="button" onClick={() => setUpdatedNotice(false)} aria-label="Close" className="shrink-0 text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-5 print-area">
        {/* Header */}
        <QuotationHeaderBlock quotation={q} client={client} business={business} event={event} items={items} />

        {/* Items */}
        <QuotationItemsTable items={items} showPricing={q.show_pricing} currency={currency} hideTeamNames={q.hide_team_names} business={business} />

        {/* Totals */}
        <div className="bg-card border border-border rounded-[15px] p-5 shadow-card">
          <Totals q={q} currency={currency} />
        </div>

        {/* Milestones */}
        {q.status === "accepted" && data.payment_status?.milestones?.length > 0 ? (
          <PortalMilestoneCard milestones={data.payment_status.milestones} totalReceived={data.payment_status.total_received} grandTotal={q.grand_total} currency={currency} />
        ) : (
          <QuotationMilestones milestones={q.milestones} grandTotal={q.grand_total} currency={currency} />
        )}

        {/* Payment method */}
        {(paymentMethod || paymentInstructions) && !(q.visibility?.bank?.link !== false && q.bank_details && Object.values(q.bank_details).some(Boolean)) && (
          <div className="bg-card border border-border rounded-[15px] p-5 shadow-card">
            <h2 className="text-sm font-semibold text-foreground mb-2">Payment Method</h2>
            {paymentMethod && <p className="text-sm text-foreground">{paymentMethod}</p>}
            {paymentInstructions && <p className="text-sm text-muted-foreground mt-1 whitespace-pre-line">{paymentInstructions}</p>}
          </div>
        )}

        {/* Bank details */}
        {q.visibility?.bank?.link !== false && <QuotationBankDetails bankDetails={q.bank_details} currency={currency} />}

        {/* Social links */}
        {q.visibility?.social?.link !== false && <QuotationSocialLinks socialLinks={q.social_links} />}

        {/* Terms */}
        <QuotationTerms
          terms={q.terms_and_conditions}
          specialNotes={q.special_notes}
          paymentConditions={q.payment_conditions}
          showTerms={q.visibility?.terms?.link !== false}
          showSpecialNotes={q.visibility?.special_notes?.link !== false}
          showPaymentConditions={q.visibility?.payment_conditions?.link !== false}
        />

        {/* Footer message */}
        {q.footer_message && q.visibility?.footer?.link !== false && (
          <div className="text-center text-sm text-muted-foreground py-2">{q.footer_message}</div>
        )}

        {/* Signature section */}
        <div ref={signRef}>
          <QuotationSignSection
            signed={signed}
            expired={expired}
            quotation={q}
            onSign={handleSign}
            submitting={submitting}
            authPassword={authPassword}
          />
        </div>

        <PublicFooter secure="online quotation" className="no-print" />
      </div>
    </div>
  );
}

function Totals({ q: rawQ, currency }) {
  const folded = foldAdjustmentIntoSubtotal({ subtotal: rawQ.subtotal, adjustmentAmount: impliedAdjustment(rawQ), discountType: rawQ.discount_type });
  const q = { ...rawQ, subtotal: folded.subtotal, adjustment_amount: 0, discount_type: folded.discountType };
  return (
    <div className="space-y-1.5 max-w-xs ml-auto text-sm">
      <Row label="Subtotal" value={money(q.subtotal, currency)} />
      {q.discount_amount > 0 && (
        <Row label={`Discount (${q.discount_type === "percent" ? q.discount_value + "%" : "Fixed"})`} value={`– ${money(q.discount_amount, currency)}`} muted />
      )}
      {q.gst_applicable && q.gst_total > 0 && (
        <>
          {q.gst_mode === "igst" ? (
            <Row label="IGST" value={money(q.igst_amount, currency)} muted />
          ) : (
            <>
              <Row label="CGST" value={money(q.cgst_amount, currency)} muted />
              <Row label="SGST" value={money(q.sgst_amount, currency)} muted />
            </>
          )}
        </>
      )}
      <div className="flex justify-between pt-2 mt-1 border-t border-border">
        <span className="font-semibold text-foreground">Grand Total</span>
        <span className="font-bold text-foreground">{money(q.grand_total, currency)}</span>
      </div>
    </div>
  );
}

function Row({ label, value, muted }) {
  return (
    <div className="flex justify-between">
      <span className={muted ? "text-muted-foreground" : "text-foreground"}>{label}</span>
      <span className={muted ? "text-muted-foreground" : "font-medium text-foreground"}>{value}</span>
    </div>
  );
}