import { useEffect, useRef, useState } from "react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import { LOST_REASONS } from "@/constants/leadConfig";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

// "Why was this lead lost?" inside the lead's own card (the list view), instead of a dialog. The card opens to show
// it, Save marks the lead Lost and the card closes back; Cancel leaves the status as it was.
// (The Board view keeps LostReasonDialog: its cards are too small for this.)
export default function LostReasonInline({ onCancel, onConfirm }) {
  const t = useT();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const boxRef = useRef(null);

  // Opened from the dropdown at the bottom of the card: bring it into view and put focus on the first reason.
  useEffect(() => {
    const t = setTimeout(() => {
      boxRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      boxRef.current?.querySelector("button")?.focus({ preventScroll: true });
    }, 320); // after the card has opened
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      ref={boxRef}
      role="group"
      aria-label={t("Why was this lead lost?")}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onCancel(); } }}
      className="mb-3 rounded-xl border border-destructive/20 bg-destructive/[0.03] p-3 space-y-3 scroll-mb-24"
    >
      <p className="text-sm font-medium text-foreground">{t("Why was this lead lost?")}</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Reason")}>
        {LOST_REASONS.map((r) => {
          const selected = reason === r.value;
          return (
            <button
              key={r.value}
              type="button"
              onClick={() => setReason(r.value)}
              aria-pressed={selected}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors",
                selected
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
              )}
            >
              {selected && <Check className="w-3 h-3" />}
              {t(r.label)}
            </button>
          );
        })}
      </div>
      <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Add a short note (optional)")} aria-label={t("Note")} />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" onClick={onCancel}>{t("Cancel")}</Button>
        <Button size="sm" variant="destructive" onClick={() => onConfirm(reason || "other", note.trim())}>{t("Mark as lost")}</Button>
      </div>
    </div>
  );
}
