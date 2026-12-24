import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { EASE, useReducedMotion } from "@/lib/motionVariants";

// A row of quick filters (All · Upcoming · …), each with a count. On phones the row scrolls sideways;
// the dark pill slides to the picked chip. items: [{ value, label, count }].
export default function FilterChips({ items, value, onChange, layoutId, className, label }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      layoutScroll
      role="group"
      aria-label={label}
      className={cn("flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-0.5", className)}
    >
      {items.map((it) => {
        const on = it.value === value;
        return (
          <button
            key={it.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(it.value)}
            className={cn(
              "relative shrink-0 h-9 px-3.5 rounded-full border text-[13px] font-medium whitespace-nowrap transition-colors",
              on ? "border-transparent text-background" : "border-border text-foreground bg-card hover:bg-muted"
            )}
          >
            {on && (
              <motion.span
                layoutId={reduce ? undefined : layoutId}
                transition={{ duration: 0.25, ease: EASE }}
                className="absolute inset-0 rounded-full bg-foreground"
                aria-hidden
              />
            )}
            <span className="relative">
              {it.label}
              {it.count != null && <span className={cn("ml-1.5 tabular-nums text-xs", on ? "opacity-70" : "text-muted-foreground")}>{it.count}</span>}
            </span>
          </button>
        );
      })}
    </motion.div>
  );
}
