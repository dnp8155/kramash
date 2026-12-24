import { Children, createContext, forwardRef, useContext, useEffect, useMemo, useRef } from "react";
import { motion } from "framer-motion";
import { EASE, useReducedMotion } from "@/lib/motionVariants";

// A list that moves smoothly when it changes, like filtering a list on iOS: when a search or filter narrows it,
// rows that no longer match are gone at once, the rows that stay glide into their new places, and rows that come
// back fade in. Nothing animates when the page first opens (the list is just there). Long lists and reduced
// motion skip it, so scrolling and typing stay instant. The element types never change, so crossing the limit
// never remounts a row.
//
// There is deliberately no exit animation: a leaving row that waits to fade can get stuck on top of the new rows
// (framer keeps every leaving row until all of them finish), so rows leave immediately instead.
//
// <AnimatedList className="grid gap-3">{items.map((x) => <AnimatedListItem key={x.id}>…</AnimatedListItem>)}</AnimatedList>
// Table rows: <AnimatedList as="tbody"> with <AnimatedListItem as="tr"> (new rows fade; tables don't glide).

const MAX_ANIMATED = 40;
const ListMotion = createContext(null);

const ITEM_IN = { opacity: 0, scale: 0.98, filter: "blur(4px)" };
// "none" once settled, so a still row isn't its own layer (cheaper on phones, no stacking surprises).
const ITEM_SHOWN = { opacity: 1, scale: 1, filter: "blur(0px)", transitionEnd: { filter: "none" } };
const ROW_IN = { opacity: 0 };
const ROW_SHOWN = { opacity: 1 };

export function AnimatedList({ as = "div", count, children, className, ...props }) {
  const reduce = useReducedMotion();
  const n = count ?? Children.count(children);
  const on = !reduce && n <= MAX_ANIMATED;
  const isTable = as === "tbody";
  // Rows that exist when the list first shows don't animate in; only rows that appear later do.
  const ready = useRef(false);
  useEffect(() => { ready.current = true; }, []);
  // Rows only re-measure their position when the set of rows changes, not on every re-render.
  const dep = (Children.map(children, (c) => c?.key) || []).join("|");
  const value = useMemo(() => ({ on, mode: isTable ? "row" : "item", dep, ready }), [on, isTable, dep]);
  const Tag = as;
  return (
    <ListMotion.Provider value={value}>
      <Tag className={className} {...props}>{children}</Tag>
    </ListMotion.Provider>
  );
}

export const AnimatedListItem = forwardRef(function AnimatedListItem({ as = "div", children, className, ...props }, ref) {
  const ctx = useContext(ListMotion);
  // Same element type always (motion), so a list crossing the limit keeps what's inside each row.
  const MotionTag = motion[as] || motion.div;
  // Whether this row appeared after the list was already showing (read once, when the row mounts).
  const appearedLater = useRef(null);
  if (appearedLater.current === null) appearedLater.current = !!ctx?.ready?.current;
  const on = !!ctx?.on;
  const isRow = ctx?.mode === "row";
  return (
    <MotionTag
      ref={ref}
      layout={on && !isRow ? "position" : false}
      layoutDependency={ctx?.dep}
      initial={on && appearedLater.current ? (isRow ? ROW_IN : ITEM_IN) : false}
      animate={isRow ? ROW_SHOWN : ITEM_SHOWN}
      transition={{ duration: 0.24, ease: EASE, layout: { duration: 0.3, ease: EASE } }}
      className={className}
      {...props}
    >
      {children}
    </MotionTag>
  );
});

export default AnimatedList;
