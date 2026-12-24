import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { UserPlus, Wallet, CalendarPlus, MessageCircle, Check, X, Loader2, Copy, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { usePlan } from "@/hooks/usePlan";
import { useFinancialYear } from "@/hooks/useFinancialYear";
import { resolveFYForDate } from "@/lib/financialYearService";
import { verifyClientPaymentRefs } from "@/lib/financeService";
import { reconcileEventInvoices } from "@/lib/clientEdgeFunctions";
import { getDefaultMilestoneTemplate, generateMilestonesFromTemplate } from "@/lib/milestoneService";
import { invalidateEntities, invalidateRelated } from "@/lib/queryInvalidation";
import { formatDate, eventDayList } from "@/lib/dates";
import { formatMoney } from "@/utils/format";
import { openWhatsApp } from "@/lib/openWhatsApp";
import { cn } from "@/lib/utils";

// The card under an assistant reply that proposes an action. Nothing is saved until Confirm is tapped, and then it is
// saved the same way the app's own forms save it (plan limits, financial year, the client check on payments).
// state: "open" | "saving" | "done" | "cancelled", kept on the chat message so it survives re-renders.

const META = {
  create_lead: { icon: UserPlus, title: "New lead", go: "/leads", goLabel: "Open Leads" },
  record_payment: { icon: Wallet, title: "Payment received", go: null, goLabel: "Open booking" },
  create_event: { icon: CalendarPlus, title: "New booking", go: null, goLabel: "Open booking" },
  draft_reply: { icon: MessageCircle, title: "Reply to send" },
};

const datesText = (list) => {
  const d = (list || []).filter(Boolean);
  if (!d.length) return "";
  if (d.length === 1) return formatDate(d[0]);
  return `${formatDate(d[0])} – ${formatDate(d[d.length - 1])}${d.length > 2 ? ` (${d.length} days)` : ""}`;
};

function Row({ label, value }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div className="flex gap-3 text-xs py-1">
      <span className="w-20 shrink-0 text-muted-foreground">{label}</span>
      <span className="flex-1 min-w-0 text-foreground font-medium break-words">{value}</span>
    </div>
  );
}

export default function AssistantActionCard({ proposal, state = "open", result, onState, onOpen }) {
  const { workspaceId, workspace } = useWorkspace();
  const { canCreate } = usePlan();
  const { fiscalYears } = useFinancialYear();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  // A client made by an earlier Confirm whose booking then failed: reused on the next try, never made twice.
  const [madeClientId, setMadeClientId] = useState(null);
  const currency = workspace?.currency || "INR";
  const meta = META[proposal?.kind];
  if (!meta) return null;
  const Icon = meta.icon;
  const busy = state === "saving";

  const confirm = async () => {
    setError("");
    onState("saving");
    try {
      if (proposal.kind === "create_lead") {
        if (!canCreate("max_leads").allowed) throw new Error("You've reached the Free plan's lead limit. Upgrade in Your Plan to add more.");
        const l = proposal.lead;
        const notes = [l.venue ? `Venue: ${l.venue}` : "", l.notes].filter(Boolean).join("\n");
        const saved = await base44.entities.Lead.create({
          workspace_id: workspaceId, name: l.name, phone: l.phone || "", email: l.email || "", source: "other",
          event_type: l.event_type || "", event_date: l.event_date || null, event_end_date: l.event_end_date || l.event_date || null,
          event_dates: l.event_dates?.length ? l.event_dates : (l.event_date ? eventDayList({ start_date: l.event_date, end_date: l.event_end_date || l.event_date }) : null),
          budget: Number(l.budget) || 0, status: "new", priority: "warm", next_followup_date: null, notes,
        });
        invalidateEntities(queryClient, ["Lead"]);
        queryClient.invalidateQueries({ queryKey: ["leads", workspaceId] });
        onState("done", { link: "/leads", id: saved?.id });
      } else if (proposal.kind === "record_payment") {
        const p = proposal.payment;
        // Same checks as Record Payment: the event and client still match, and the date has a financial year.
        if (!(await verifyClientPaymentRefs(workspaceId, p.event_id, p.client_id))) throw new Error("This booking changed meanwhile. Please record the payment from the booking itself.");
        const fy = resolveFYForDate(p.date, fiscalYears);
        if (!fy) throw new Error("No financial year covers this date. Create it in Financial first.");
        await base44.entities.FinancialTransaction.create({
          workspace_id: workspaceId, financial_year_id: fy.id, event_id: p.event_id, transaction_type: "CLIENT_RECEIPT",
          client_id: p.client_id, amount: Number(p.amount), payment_method: p.method, transaction_date: p.date,
          reference_number: "", notes: p.notes || "Recorded with the AI assistant", status: "ACTIVE",
        });
        invalidateEntities(queryClient, ["FinancialTransaction", "Event"]);
        queryClient.invalidateQueries({ queryKey: ["financial", workspaceId] });
        // Money received also counts towards the booking's invoices (as when recorded from the app).
        reconcileEventInvoices(workspaceId, p.event_id).then((changed) => { if (changed) invalidateRelated(queryClient, "Invoice"); }).catch(() => {});
        onState("done", { link: `/events/${p.event_id}` });
      } else if (proposal.kind === "create_event") {
        if (!canCreate("max_events").allowed) throw new Error("You've reached the Free plan's limit. Upgrade in Your Plan to add more.");
        const e = proposal.event;
        let client = null;
        const existingId = proposal.client?.id || madeClientId;
        if (existingId) {
          try { client = await base44.entities.Client.get(existingId); } catch { client = null; }
          if (client && client.workspace_id !== workspaceId) client = null;
        }
        if (!client) {
          client = await base44.entities.Client.create({ workspace_id: workspaceId, name: proposal.client.name, phone: proposal.client.phone || "", email: proposal.client.email || "", notes: "" });
          setMadeClientId(client.id);
        }
        const ev = await base44.entities.Event.create({
          workspace_id: workspaceId, client_id: client.id, title: e.title, event_type: e.event_type || "",
          start_date: e.start_date, end_date: e.end_date || e.start_date, event_dates: e.event_dates?.length ? e.event_dates : [e.start_date],
          venue: e.venue || "", status: "upcoming", contract_value: Number(e.contract_value) || 0, notes: e.notes || "",
        });
        // The workspace's default payment milestones, as for a booking made from the form (best effort).
        try {
          const tpl = getDefaultMilestoneTemplate(workspace);
          if (tpl) await generateMilestonesFromTemplate(workspaceId, ev.id, client.id, Number(e.contract_value) || 0, tpl, e.start_date, e.end_date || e.start_date);
        } catch { /* the booking is saved; milestones can be added on it */ }
        invalidateEntities(queryClient, ["Event", "Client", "PaymentMilestone"]);
        queryClient.invalidateQueries({ queryKey: ["events", workspaceId] });
        onState("done", { link: `/events/${ev.id}` });
      }
    } catch (err) {
      setError(err?.message || err?.data?.error || "Couldn't save. Please try again.");
      onState("open");
    }
  };

  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* nothing to do */ }
  };

  let body = null;
  if (proposal.kind === "create_lead") {
    const l = proposal.lead;
    body = (<>
      <Row label="Name" value={l.name} />
      <Row label="Phone" value={l.phone} />
      <Row label="Email" value={l.email} />
      <Row label="Event" value={l.event_type} />
      <Row label="Dates" value={datesText(l.event_dates?.length ? l.event_dates : [l.event_date, l.event_end_date])} />
      <Row label="Venue" value={l.venue} />
      <Row label="Budget" value={l.budget ? formatMoney(l.budget, currency) : ""} />
      <Row label="Notes" value={l.notes} />
    </>);
  } else if (proposal.kind === "record_payment") {
    const p = proposal.payment;
    const over = Number(p.pending) > 0 && Number(p.amount) > Number(p.pending);
    body = (<>
      <Row label="Amount" value={formatMoney(p.amount, currency)} />
      <Row label="From" value={p.client_name} />
      <Row label="Booking" value={p.event_title} />
      <Row label="Method" value={p.method} />
      <Row label="Date" value={formatDate(p.date)} />
      <Row label="Pending" value={formatMoney(p.pending || 0, currency)} />
      {over && <p className="text-[11px] text-warning mt-1">This is more than what's pending on this booking. Check before confirming.</p>}
    </>);
  } else if (proposal.kind === "create_event") {
    const e = proposal.event;
    body = (<>
      <Row label="Title" value={e.title} />
      <Row label="Client" value={`${proposal.client?.name || ""}${proposal.client?.id ? " (existing)" : " (new client)"}`} />
      <Row label="Dates" value={datesText(e.event_dates?.length ? e.event_dates : [e.start_date, e.end_date])} />
      <Row label="Venue" value={e.venue} />
      <Row label="Value" value={e.contract_value ? formatMoney(e.contract_value, currency) : ""} />
      <Row label="Notes" value={e.notes} />
    </>);
  } else {
    body = <p className="text-xs text-foreground whitespace-pre-wrap break-words leading-relaxed bg-muted/50 rounded-md p-2.5">{proposal.text}</p>;
  }

  return (
    <div className={cn("w-full max-w-[88%] rounded-xl border bg-card p-3 shadow-sm", state === "done" ? "border-success/40" : state === "cancelled" ? "border-border opacity-60" : "border-primary/30")}>
      <div className="flex items-center gap-2 mb-1.5">
        <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0"><Icon className="w-3.5 h-3.5" /></div>
        <span className="text-sm font-semibold text-foreground">{meta.title}</span>
        {state === "done" && <span className="ml-auto text-[11px] font-semibold text-success inline-flex items-center gap-1"><Check className="w-3 h-3" /> Saved</span>}
        {state === "cancelled" && <span className="ml-auto text-[11px] text-muted-foreground">Cancelled</span>}
      </div>
      <div>{body}</div>
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}

      {proposal.kind === "draft_reply" ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button type="button" onClick={() => copy(proposal.text)} className="h-8 px-3 rounded-full border border-border text-xs font-medium inline-flex items-center gap-1.5 hover:bg-muted">
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? "Copied" : "Copy"}
          </button>
          <button type="button" onClick={() => {
            const phone = String(proposal.to?.phone || "").replace(/\D/g, "");
            const to = phone.length === 10 ? `91${phone}` : phone;
            openWhatsApp(`https://wa.me/${to}?text=${encodeURIComponent(proposal.text)}`);
          }} className="h-8 px-3 rounded-full bg-success text-success-foreground text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90">
            <MessageCircle className="w-3.5 h-3.5" />{proposal.to?.phone ? `WhatsApp ${proposal.to.name || ""}`.trim() : "Open WhatsApp"}
          </button>
        </div>
      ) : state === "done" ? (
        result?.link && (
          <button type="button" onClick={() => onOpen?.(result.link)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            {meta.goLabel} <ArrowRight className="w-3 h-3" />
          </button>
        )
      ) : state !== "cancelled" && (
        <div className="mt-2.5 flex gap-2">
          <button type="button" onClick={confirm} disabled={busy} className="h-8 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-primary-hover disabled:opacity-60">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}Confirm
          </button>
          <button type="button" onClick={() => onState("cancelled")} disabled={busy} className="h-8 px-3 rounded-full border border-border text-xs font-medium inline-flex items-center gap-1.5 hover:bg-muted disabled:opacity-60">
            <X className="w-3.5 h-3.5" />Cancel
          </button>
        </div>
      )}
    </div>
  );
}
