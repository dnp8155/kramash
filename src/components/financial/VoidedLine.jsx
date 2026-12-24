import { Eye, EyeOff } from "lucide-react";
import { useT } from "@/hooks/useT";

// Under the payments list: "3 voided payments hidden · Show" / "Showing 3 voided payments · Hide".
// Voided entries are hidden by default; this quiet line keeps the filters above free of an extra switch.
export default function VoidedLine({ count, shown, onToggle }) {
  const t = useT();
  if (!count) return null;
  const text = shown
    ? (count === 1 ? t("Showing 1 voided payment") : `${t("Showing")} ${count} ${t("voided payments")}`)
    : (count === 1 ? t("1 voided payment hidden") : `${count} ${t("voided payments hidden")}`);
  const Icon = shown ? Eye : EyeOff;
  return (
    <div className="flex items-center justify-center gap-1.5 -mt-2 text-xs text-muted-foreground">
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{text}</span>
      <span aria-hidden="true">·</span>
      <button type="button" onClick={onToggle} aria-pressed={shown} className="font-medium text-primary hover:underline underline-offset-2 py-2 px-1">
        {shown ? t("Hide") : t("Show")}
      </button>
    </div>
  );
}
