import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import AnimatedMoney from "@/components/common/AnimatedMoney";
import { formatMoney } from "@/utils/format";

const toneStyles = {
  success: "text-success",
  destructive: "text-destructive",
  warning: "text-warning",
  primary: "text-primary",
  default: "text-foreground"
};

const BASE_PX = 20; // the text-xl size; shrinks only when the amount would not fit on one line
const MIN_PX = 11;

// The amount always shows in full on a single line: it never truncates with "…". The icon sits beside the label
// (not beside the number), so the whole card width belongs to the amount; very long amounts shrink a little to fit.
export default function SummaryCard({ label, value, tone, currency = "INR", icon: Icon, className }) {
  const valueColor = toneStyles[tone] || toneStyles.default;
  const boxRef = useRef(null);
  const sizerRef = useRef(null);
  const [px, setPx] = useState(BASE_PX);
  const target = Number(value) || 0;
  const finalText = formatMoney(target, currency);

  // Measure the final text (not the counting-up one) so the size doesn't jump while the number animates.
  useLayoutEffect(() => {
    const fit = () => {
      const box = boxRef.current;
      const sizer = sizerRef.current;
      if (!box || !sizer) return;
      const avail = box.clientWidth;
      const need = sizer.scrollWidth; // width at BASE_PX
      if (!avail || !need) return;
      setPx(need <= avail ? BASE_PX : Math.max(MIN_PX, Math.floor((BASE_PX * avail) / need * 10) / 10));
    };
    fit();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(fit);
    ro.observe(boxRef.current);
    return () => ro.disconnect();
  }, [finalText]);

  return (
    <div className={cn("bg-card border border-border rounded-[15px] p-4", className)}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {Icon && (
          <Icon className={cn("w-3.5 h-3.5 shrink-0", valueColor)} />
        )}
        <span className="min-w-0 truncate">{label}</span>
      </div>
      <div ref={boxRef} className="relative mt-1.5 w-full">
        <div
          className={cn("font-bold tabular-nums whitespace-nowrap leading-7", valueColor)}
          style={{ fontSize: `${px}px` }}
        >
          <AnimatedMoney value={value} currency={currency} />
        </div>
        {/* Invisible, same font as the amount at full size, used only to measure how wide it needs to be. */}
        <span
          ref={sizerRef}
          aria-hidden="true"
          className="absolute left-0 top-0 invisible pointer-events-none whitespace-nowrap font-bold tabular-nums"
          style={{ fontSize: `${BASE_PX}px` }}
        >
          {finalText}
        </span>
      </div>
    </div>
  );
}
