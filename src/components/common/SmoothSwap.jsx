import { AnimatePresence, motion } from "framer-motion";
import AnimatedHeight from "@/components/common/AnimatedHeight";
import { EASE, useReducedMotion } from "@/lib/motionVariants";

// Swaps one view for another smoothly, like turning something on in a native app: the old view softly fades and
// blurs out, the new one fades in, and the box grows or shrinks to fit instead of jumping. `id` names the view
// that is showing (for example on ? "on" : "off"); change it to swap. Nothing animates when it first appears.
// Reduced motion: an instant swap.
export default function SmoothSwap({ id, children, className }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    // The outer box keeps the page's own spacing (space-y etc.); the inner one has the room for the PRO tag.
    <div className={className}>
    <AnimatedHeight room={10}>
      <div className="relative">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={id}
            initial={{ opacity: 0, filter: "blur(4px)", y: 4 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0, transitionEnd: { filter: "none" } }}
            exit={{ opacity: 0, filter: "blur(4px)", y: -4, pointerEvents: "none" }}
            transition={{ duration: 0.26, ease: EASE }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </div>
    </AnimatedHeight>
    </div>
  );
}

// The small version, for a label or a button inside a row (for example "Portal off" → "Portal on", or the
// "Enable" button turning into the copy buttons): the old one fades and blurs out, then the new one fades in,
// in place. Reduced motion: an instant swap.
export function FadeSwap({ id, children, className, as = "span" }) {
  const reduce = useReducedMotion();
  const Tag = as;
  if (reduce) return <Tag className={className}>{children}</Tag>;
  const MotionTag = motion[as] || motion.span;
  return (
    <AnimatePresence initial={false} mode="wait">
      <MotionTag
        key={id}
        className={className}
        initial={{ opacity: 0, filter: "blur(3px)", scale: 0.97 }}
        animate={{ opacity: 1, filter: "blur(0px)", scale: 1, transitionEnd: { filter: "none" } }}
        exit={{ opacity: 0, filter: "blur(3px)", scale: 0.97, pointerEvents: "none" }}
        transition={{ duration: 0.16, ease: EASE }}
      >
        {children}
      </MotionTag>
    </AnimatePresence>
  );
}
