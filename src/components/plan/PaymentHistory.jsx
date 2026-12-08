import { useEffect, useState } from "react";
import { ReceiptIndianRupee } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import PaymentReceiptDialog, { CYCLE_LABELS as CYCLES, receiptMoney as money, receiptDay as dayOf } from "@/components/plan/PaymentReceiptDialog";

const STATUS = {
  SUCCESS: { label: "Paid", cls: "bg-success/10 text-success" },
  FAILED: { label: "Failed", cls: "bg-destructive/10 text-destructive" },
  CREATED: { label: "Not completed", cls: "bg-muted text-muted-foreground" },
  REFUNDED: { label: "Refunded", cls: "bg-[#2563eb]/10 text-[#2563eb]" },
};

// workspace: the paying business, printed as "Billed to" on the receipt PDF.
export default function PaymentHistory({ workspaceId, workspace, refreshKey }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  // Subscriptions by id, so the receipt can say which period the payment paid for.
  const [subs, setSubs] = useState({});

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    base44.entities.SubscriptionPayment.filter({ workspace_id: workspaceId })
      .then((list) => {
        if (cancelled) return;
        const sorted = (list || []).slice().sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
        // An order that was opened and never paid is noise, so only attempts that reached a result are listed.
        setRows(sorted.filter((p) => p.status !== "CREATED"));
      })
      .catch(() => { if (!cancelled) setRows([]); });
    base44.entities.WorkspaceSubscription.filter({ workspace_id: workspaceId })
      .then((list) => { if (!cancelled) setSubs(Object.fromEntries((list || []).map((x) => [x.id, x]))); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [workspaceId, refreshKey]);

  if (!rows || rows.length === 0) return null;

  return (
    <div className="bg-card border border-border rounded-[15px] p-5">
      <h3 className="text-sm font-semibold mb-3">Payment history</h3>
      <div className="divide-y divide-border">
        {rows.map((p) => {
          const st = STATUS[p.status] || STATUS.CREATED;
          return (
            <div key={p.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <div className="text-sm font-medium text-foreground">Pro · {CYCLES[p.billing_cycle_snapshot] || p.billing_cycle_snapshot || "—"}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{formatDate(dayOf(p))}</div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div className="text-sm font-semibold tabular-nums text-foreground">{money(p.amount, p.currency)}</div>
                  <span className={cn("inline-block mt-0.5 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded", st.cls)}>{st.label}</span>
                </div>
                {p.status === "SUCCESS" && (
                  <button type="button" onClick={() => setOpen(p)} className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" aria-label="View receipt" title="Receipt">
                    <ReceiptIndianRupee className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <PaymentReceiptDialog payment={open} subscription={open ? subs[open.subscription_id] : null} workspace={workspace} onClose={() => setOpen(null)} />
    </div>
  );
}
