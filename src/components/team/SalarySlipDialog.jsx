import { useState } from "react";
import { CalendarDays, Eye, Share2, Download, Loader2 } from "lucide-react";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter,
} from "@/components/ui/AppDialog";
import Button from "@/components/common/Button";
import ChipPicker from "@/components/common/ChipPicker";
import PdfPreviewModal from "@/components/common/PdfPreviewModal";
import { buildSalarySlip, slipPeriod } from "@/lib/salarySlip";
import { formatDate, todayISO } from "@/lib/dates";
import { openDatePicker } from "@/lib/openDatePicker";
import { formatMoney } from "@/utils/format";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { getFyStartMonth } from "@/lib/dates";
import { useToast } from "@/components/ui/use-toast";

// Salary slip for one team member (Team → member page). Pick a period, see the totals, then preview, download or
// share the PDF. The PDF code loads only when a slip is made.

// Native date inputs can render blank on phones, so the date is drawn as text with the real input on top (as in
// DateRangeChips).
function DateBox({ label, value, min, onChange }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-muted-foreground mb-1">{label}</span>
      <div className="relative h-10 rounded-lg focus-within:ring-2 focus-within:ring-ring">
        <div className="absolute inset-0 flex items-center gap-2 px-3 bg-card border border-border rounded-lg text-sm pointer-events-none">
          <CalendarDays className="w-4 h-4 text-muted-foreground shrink-0" />
          <span className="text-foreground">{value ? formatDate(value) : "—"}</span>
        </div>
        <input type="date" value={value} min={min} onChange={(e) => e.target.value && onChange(e.target.value)} onClick={openDatePicker} aria-label={label} className="date-overlay" />
      </div>
    </label>
  );
}

export default function SalarySlipDialog({ open, onOpenChange, member, person, transactions, eventsById, workspace, currency = "INR" }) {
  const t = useT();
  const { toast } = useToast();
  const today = todayISO();
  const [kind, setKind] = useState("this_month");
  const [custom, setCustom] = useState(() => slipPeriod("this_month", today));
  const [pdf, setPdf] = useState({ open: false, url: "", filename: "", loading: false });
  const [busy, setBusy] = useState("");

  const period = kind === "custom" ? custom : slipPeriod(kind, today, getFyStartMonth());
  const slip = buildSalarySlip({ person, transactions, eventsById, from: period.from, to: period.to, today });
  const failed = () => toast({ title: t("Couldn't make the salary slip"), description: t("Please try again."), variant: "destructive" });
  const download = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const make = async (output) => {
    const { generateSalarySlipPdf } = await import("@/lib/salarySlipPdf");
    return generateSalarySlipPdf({ slip, member, workspace, currency, output });
  };
  const preview = async () => {
    setPdf({ open: true, url: "", filename: "", loading: true });
    try {
      const { url, filename } = await make("bloburl");
      setPdf({ open: true, url, filename, loading: false });
    } catch {
      setPdf({ open: false, url: "", filename: "", loading: false });
      failed();
    }
  };
  // Share sheet where the phone has one (WhatsApp, email…); otherwise the file downloads.
  const share = async () => {
    setBusy("share");
    try {
      const { blob, filename } = await make("blob");
      const file = new File([blob], filename, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        // Closing the share sheet is fine; any other refusal (e.g. iPhone after the PDF took a moment) downloads it.
        try { await navigator.share({ files: [file], title: filename }); } catch (e) { if (e?.name !== "AbortError") download(blob, filename); }
      } else {
        download(blob, filename);
      }
    } catch {
      failed();
    } finally { setBusy(""); }
  };

  const options = [
    { value: "this_month", label: t("This month") },
    { value: "last_month", label: t("Last month") },
    { value: "this_fy", label: t("This financial year") },
    { value: "custom", label: t("Custom") },
  ];
  const canShare = typeof navigator !== "undefined" && !!navigator.share;

  return (
    <>
      <AppDialog open={open} onOpenChange={onOpenChange}>
        <AppDialogContent className="sm:max-w-lg">
          <AppDialogHeader>
            <AppDialogTitle>{t("Salary slip")}</AppDialogTitle>
            <AppDialogDescription>{t("Work done and payments made for")} {member?.name}, {t("as a PDF to share or keep.")}</AppDialogDescription>
          </AppDialogHeader>
          <AppDialogBody className="space-y-4">
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">{t("Period")}</div>
              <ChipPicker options={options} value={kind} onChange={(v) => v && setKind(v)} />
            </div>
            {kind === "custom" ? (
              <div className="grid grid-cols-2 gap-3">
                <DateBox label={t("From")} value={custom.from} onChange={(v) => setCustom((c) => ({ from: v, to: c.to < v ? v : c.to }))} />
                <DateBox label={t("To")} value={custom.to} min={custom.from} onChange={(v) => setCustom((c) => ({ ...c, to: v < c.from ? c.from : v }))} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{formatDate(period.from)} – {formatDate(period.to)}</p>
            )}

            <div className="rounded-xl border border-border bg-muted/30 divide-y divide-border">
              <Row label={`${t("Work")} (${slip.work.length})`} value={formatMoney(slip.earned, currency)} />
              <Row label={`${t("Payments")} (${slip.payments.length})`} value={formatMoney(slip.paid, currency)} valueClass="text-success" />
              {slip.advance > 0 ? (
                <Row strong label={`${t("Paid in advance as of")} ${formatDate(slip.asOf)}`} value={formatMoney(slip.advance, currency)} valueClass="text-[#2563eb]" />
              ) : (
                <Row strong label={`${t("Balance due as of")} ${formatDate(slip.asOf)}`} value={formatMoney(slip.balanceDue, currency)} valueClass={slip.balanceDue > 0 ? "text-warning" : "text-success"} />
              )}
            </div>
            {slip.empty && <p className="text-xs text-muted-foreground">{t("No work or payments in this period. The slip will still show the balance.")}</p>}
          </AppDialogBody>
          <AppDialogFooter>
            <Button variant="outline" onClick={share} disabled={!!busy}>
              {busy === "share" ? <Loader2 className="w-4 h-4 animate-spin" /> : canShare ? <Share2 className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              {canShare ? t("Share") : t("Download")}
            </Button>
            <Button onClick={preview} disabled={!!busy}><Eye className="w-4 h-4" /> {t("Preview PDF")}</Button>
          </AppDialogFooter>
        </AppDialogContent>
      </AppDialog>
      <PdfPreviewModal
        url={pdf.url}
        filename={pdf.filename}
        open={pdf.open}
        loading={pdf.loading}
        onClose={() => setPdf((x) => { if (x.url) setTimeout(() => URL.revokeObjectURL(x.url), 1000); return { ...x, open: false, url: "" }; })}
      />
    </>
  );
}

function Row({ label, value, strong = false, valueClass }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <span className={cn("text-sm", strong ? "font-semibold text-foreground" : "text-muted-foreground")}>{label}</span>
      <span className={cn("text-sm font-semibold tabular-nums whitespace-nowrap", valueClass)}>{value}</span>
    </div>
  );
}
