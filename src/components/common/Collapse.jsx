import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useSettledOpen } from "@/hooks/useSettledOpen";

// A section that opens and closes with a smooth height change. It is always built closed first and opened a moment
// later, so the very first open animates just like every later one (building it already open skips the animation).
// The content keeps its full width the whole time, so text never reflows while it moves. Reduced motion: no animation.
export default function Collapse({ open, children, className }) {
  // Pre-rendered at build time (scripts/prerender.mjs sets the flag): closed sections are still written into the HTML (just collapsed), so
  // search engines and AI assistants can read every FAQ answer.
  const [mounted, setMounted] = useState(open || globalThis.__KRAMASHA_PRERENDER__ === true);
  const [expanded, setExpanded] = useState(open);

  useEffect(() => {
    if (!open) { setExpanded(false); return undefined; }
    setMounted(true);
    // Two frames: one to paint the closed state, one to start opening it.
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setExpanded(true)); });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [open]);

  // Clips only while closed or moving, so a dropdown inside an open section isn't cut off.
  const settled = useSettledOpen(expanded);

  if (!mounted) return null;
  return (
    <div
      className={cn("grid transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none", expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]", className)}
      aria-hidden={!expanded}
      inert={expanded ? undefined : ""}
    >
      {/* min-w-0: a grid item is otherwise at least as wide as its longest unbreakable line, so a long one-line value
          (e.g. a full address shown with "…") pushed the whole card wider than the screen. */}
      <div className={cn("min-h-0 min-w-0", !settled && "overflow-hidden")}>{children}</div>
    </div>
  );
}
