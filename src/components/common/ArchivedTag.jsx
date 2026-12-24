import { cn } from "@/lib/utils";
import { useT } from "@/hooks/useT";

// Small grey "Archived" pill: next to an archived client's name wherever their old work still shows.
export default function ArchivedTag({ className }) {
  const t = useT();
  return (
    <span className={cn("inline-flex items-center shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border", className)}>
      {t("Archived")}
    </span>
  );
}
