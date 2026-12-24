import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { formatDate } from "@/lib/dates";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter,
} from "@/components/ui/AppDialog";
import Button from "@/components/common/Button";
import PdfPreviewModal from "@/components/common/PdfPreviewModal";
import { generateSubscriptionReceiptPdf, receiptNumber } from "@/lib/subscriptionReceiptPdf";
import { useToast } from "@/components/ui/use-toast";

// One Pro payment receipt: the details first, then "Download PDF". The same window for the business (Your Plan →
// Payment history) and for admins (Admin → Workspace → subscriptions), so both always see the same receipt.
export const CYCLE_LABELS = { MONTHLY: "Monthly", SIX_MONTHS: "6 Months", ANNUAL: "Yearly" };

export const receiptMoney = (amount, currency) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR", maximumFractionDigits: 2 }).format(Number(amount) || 0);

// The day of payment in this device's time zone (same as on the receipt PDF).
export const receiptDay = (p) => {
  const iso = p?.verified_at || p?.created_at || "";
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// payment: the subscription_payments row (null = closed). subscription: the period it paid for. workspace: "Billed to".
export default function PaymentReceiptDialog({ payment, subscription, workspace, onClose }) {
  const { toast } = useToast();
  const [pdf, setPdf] = useState({ open: false, url: "", filename: "", loading: false });
  const cycle = payment?.billing_cycle_snapshot || subscription?.billing_cycle_snapshot;

  const downloadPdf = async () => {
    setPdf({ open: true, url: "", filename: "", loading: true });
    try {
      const out = await generateSubscriptionReceiptPdf({ payment: { billing_cycle_snapshot: cycle, ...payment }, subscription, workspace });
      setPdf({ open: true, ...out, loading: false });
    } catch (e) {
      setPdf({ open: false, url: "", filename: "", loading: false });
      toast({ title: "Couldn't make the PDF", description: e?.message, variant: "destructive" });
    }
  };

  const rows = payment ? [
    ["Receipt no.", receiptNumber(payment)],
    ["Date", formatDate(receiptDay(payment))],
    ...(workspace?.name ? [["Billed to", workspace.name]] : []),
    ["Plan", `Pro · ${CYCLE_LABELS[cycle] || cycle || "—"}`],
    ...(subscription?.expires_at ? [["Valid", subscription.started_at
      ? `${formatDate(String(subscription.started_at).slice(0, 10))} to ${formatDate(String(subscription.expires_at).slice(0, 10))}`
      : `Until ${formatDate(String(subscription.expires_at).slice(0, 10))}`]] : []),
    ["Amount paid", receiptMoney(payment.amount, payment.currency)],
    ["Payment ID", payment.gateway_payment_id || "—"],
    ["Order ID", payment.gateway_order_id || "—"],
  ] : [];

  return (
    <>
      <AppDialog open={!!payment} onOpenChange={(o) => !o && onClose?.()}>
        <AppDialogContent maxWidth="max-w-md">
          <AppDialogHeader>
            <AppDialogTitle>Payment receipt</AppDialogTitle>
            <AppDialogDescription>Kramasha Pro subscription</AppDialogDescription>
          </AppDialogHeader>
          {payment && (
            <AppDialogBody>
              <div className="rounded-xl border border-border divide-y divide-border">
                {rows.map(([k, v]) => (
                  <div key={k} className="flex items-start justify-between gap-4 px-4 py-2.5">
                    <span className="text-sm text-muted-foreground shrink-0">{k}</span>
                    <span className="text-sm font-medium text-foreground text-right break-all">{v}</span>
                  </div>
                ))}
              </div>
            </AppDialogBody>
          )}
          <AppDialogFooter>
            <Button onClick={downloadPdf} disabled={pdf.loading}>{pdf.loading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Download className="w-4 h-4 mr-1.5" />} Download PDF</Button>
            <Button variant="outline" onClick={() => onClose?.()}>Close</Button>
          </AppDialogFooter>
        </AppDialogContent>
      </AppDialog>
      <PdfPreviewModal url={pdf.url} filename={pdf.filename} open={pdf.open} loading={pdf.loading} onClose={() => setPdf((x) => { if (x.url) setTimeout(() => URL.revokeObjectURL(x.url), 1000); return { ...x, open: false, url: "" }; })} />
    </>
  );
}
