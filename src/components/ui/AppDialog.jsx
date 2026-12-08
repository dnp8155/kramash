"use client";
import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const AppDialog = DialogPrimitive.Root;
const AppDialogTrigger = DialogPrimitive.Trigger;

// Swipe-to-dismiss for the phone bottom sheet. The sheet follows the finger from its handle or
// header, the backdrop fades with it, and on release it either slides away (closing through the
// normal Close path, so any unsaved-changes guard still runs) or springs back. Desktop and
// reduced-motion users are untouched.
const SPRING = "transform 320ms cubic-bezier(0.32, 0.72, 0, 1)";
const isPhoneSheet = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(max-width: 639px)").matches &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useSheetSwipe(contentRef, overlayRef, closeRef) {
  const drag = React.useRef(null);

  const setOverlay = (opacity, transition) => {
    const o = overlayRef.current;
    if (!o) return;
    o.style.transition = transition || "none";
    o.style.opacity = opacity;
  };

  const springBack = () => {
    const el = contentRef.current;
    if (!el) return;
    el.style.animation = "";
    el.style.transition = SPRING;
    el.style.transform = "";
    setOverlay("", "opacity 320ms ease");
    setTimeout(() => {
      if (!contentRef.current) return;
      el.style.transition = "";
      el.style.willChange = "";
      if (overlayRef.current) overlayRef.current.style.transition = "";
    }, 340);
  };

  const onPointerDown = (e) => {
    if (!isPhoneSheet() || e.button > 0) return;
    const grip = e.target.closest?.("[data-sheet-grip]");
    if (!grip || e.target.closest("button, a, input, select, textarea, [contenteditable]")) return;
    const el = contentRef.current;
    if (!el) return;
    drag.current = { id: e.pointerId, startY: e.clientY, dy: 0, lastY: e.clientY, lastT: e.timeStamp, v: 0, h: el.offsetHeight };
    el.setPointerCapture?.(e.pointerId);
    el.style.willChange = "transform";
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const el = contentRef.current;
    d.dy = Math.max(0, e.clientY - d.startY);
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.v = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    el.style.animation = "none";
    el.style.transition = "none";
    el.style.transform = `translateY(${d.dy}px)`;
    setOverlay(String(Math.max(0, 1 - d.dy / d.h)));
  };

  const finish = (e, cancelled) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const el = contentRef.current;
    el?.releasePointerCapture?.(e.pointerId);
    if (!el) return;
    const dismiss = !cancelled && (d.dy > Math.min(140, d.h * 0.3) || (d.v > 0.5 && d.dy > 30));
    if (!dismiss) {
      if (d.dy > 0) springBack(); else el.style.willChange = "";
      return;
    }
    el.style.transition = "transform 220ms cubic-bezier(0.32, 0.72, 0, 1)";
    el.style.transform = "translateY(100%)";
    setOverlay("0", "opacity 220ms ease");
    setTimeout(() => {
      if (!contentRef.current) return;
      // Skip Radix's own exit animation (we're already off-screen), then close via the usual path.
      el.style.animation = "none";
      closeRef.current?.click();
      // A guard (e.g. "discard changes?") may keep the sheet open — bring it back.
      setTimeout(() => { if (contentRef.current && contentRef.current.dataset.state === "open") springBack(); }, 120);
    }, 230);
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (e) => finish(e, false),
    onPointerCancel: (e) => finish(e, true),
  };
}

const OPEN_TAP_GUARD_MS = 500;

const AppDialogContent = React.forwardRef(({ className, children, maxWidth = "max-w-lg", hideClose = false, onClickCapture: _onClickCapture, ...props }, ref) => {
  const contentRef = React.useRef(null);
  const overlayRef = React.useRef(null);
  const closeRef = React.useRef(null);
  const swipe = useSheetSwipe(contentRef, overlayRef, closeRef);
  // When the sheet opens. Taps inside it are ignored for a moment after that: on phones the sheet slides up from the
  // bottom, and a quick double tap (or a touch the phone counts twice) on the button that opened it could otherwise
  // land on the sheet's own button that appears under the finger — e.g. "Log out others" in Preferences → Session got
  // confirmed that way (2026-11-25). Long enough to cover a double tap, short enough that no one notices.
  const openedAt = React.useRef(0);
  const setRefs = React.useCallback((node) => {
    if (node && contentRef.current !== node) openedAt.current = Date.now();
    contentRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }, [ref]);
  return (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay ref={overlayRef} className="fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center pointer-events-none sm:p-4">
      <DialogPrimitive.Content
        ref={setRefs}
        {...swipe}
        onClickCapture={(e) => {
          if (Date.now() - openedAt.current < OPEN_TAP_GUARD_MS) { e.preventDefault(); e.stopPropagation(); return; }
          _onClickCapture?.(e);
        }}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onFocusCapture={(e) => {
          const target = e.target;
          if (
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target instanceof HTMLSelectElement ||
            target.isContentEditable
          ) {
            setTimeout(() => {
              target.scrollIntoView({ block: "center", behavior: "smooth" });
            }, 300);
          }
        }}
        className={cn(
          "pointer-events-auto relative flex flex-col bg-background border shadow-xl w-full overflow-hidden outline-none focus:outline-none focus-visible:outline-none",
          "rounded-t-2xl sheet-max safe-area-bottom",
          "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom duration-300 [animation-timing-function:cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:[animation-timing-function:cubic-bezier(0.4,0,0.7,0.6)]",
          "sm:rounded-[15px]",
          "sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:zoom-in-95 sm:data-[state=closed]:zoom-out-95 sm:[transition-duration:250ms] sm:[animation-duration:250ms]",
          maxWidth,
          className
        )}
        {...props}
      >
        <div data-sheet-grip className="sm:hidden relative mx-auto mt-3 h-1.5 w-12 rounded-full bg-foreground/30 shrink-0 touch-none before:absolute before:-inset-x-12 before:-inset-y-3 before:content-['']" />
        {children}
        <DialogPrimitive.Close ref={closeRef} aria-hidden="true" tabIndex={-1} className="hidden" />
        {!hideClose && (
          <DialogPrimitive.Close className="absolute right-3 top-3 z-10 w-9 h-9 flex items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring disabled:pointer-events-none">
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </div>
  </DialogPrimitive.Portal>
  );
});
AppDialogContent.displayName = "AppDialogContent";

const AppDialogHeader = React.forwardRef(({ className, ...props }, ref) => (
  // data-dialog-header lets the body below slide its content under the title once scrolled (see AppDialogBody).
  <div ref={ref} data-sheet-grip data-dialog-header className={cn("relative z-[5] flex flex-col gap-1 px-5 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-4 shrink-0 max-sm:touch-none border-b border-transparent transition-[background-color,border-color] duration-200 data-[scrolled=true]:bg-background/90 data-[scrolled=true]:backdrop-blur-md data-[scrolled=true]:border-b-border/70", className)} {...props} />
));
AppDialogHeader.displayName = "AppDialogHeader";

const AppDialogTitle = React.forwardRef(({ className, ...props }, ref) => (
  <DialogPrimitive.Title ref={ref} className={cn("text-base font-semibold leading-tight tracking-tight pr-12 break-anywhere", className)} {...props} />
));
AppDialogTitle.displayName = "AppDialogTitle";

const AppDialogDescription = React.forwardRef(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn("text-sm text-muted-foreground pr-12 break-anywhere", className)} {...props} />
));
AppDialogDescription.displayName = "AppDialogDescription";

// Native-style edges, like iOS sheets: no dividers at rest. Once the content is scrolled it slides under the title,
// which turns 90% opaque with a blur and gets a faint line; a faint line also shows above the footer while there's
// more below. Borders are always there but transparent, so nothing shifts when they appear.
// The slide-under happens when the header sits right above the body (or above the <form> wrapping it) and the body
// scrolls itself; otherwise the body draws the top line itself.
const findHeader = (el) => {
  // The header right above the body, or above the <form> that wraps the body.
  let prev = el.previousElementSibling;
  if (!prev && el.parentElement?.tagName === "FORM") prev = el.parentElement.previousElementSibling;
  return prev && prev.hasAttribute("data-dialog-header") ? prev : null;
};

const AppDialogBody = React.forwardRef(({ className, onScroll, style, ...props }, ref) => {
  const innerRef = React.useRef(null);
  const headerRef = React.useRef(null);
  const [edges, setEdges] = React.useState({ top: false, bottom: false });
  // Header height and the body's own top padding (from its classes), used to slide content under the title.
  const [under, setUnder] = React.useState(null);
  const measure = React.useCallback(() => {
    const el = innerRef.current;
    if (!el) return;
    const top = el.scrollTop > 1;
    const bottom = el.scrollHeight - el.clientHeight - el.scrollTop > 1;
    if (headerRef.current) headerRef.current.dataset.scrolled = top ? "true" : "false";
    setEdges((e) => (e.top === top && e.bottom === bottom ? e : { top, bottom }));
  }, []);
  const setRefs = React.useCallback((node) => {
    innerRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }, [ref]);
  React.useEffect(() => {
    const el = innerRef.current;
    if (!el) return undefined;
    // Re-reads which header sits above, its height and the body's class padding. Only bodies that scroll themselves
    // slide under the title; bodies like the PDF previews (overflow-hidden with an absolute viewer inside) keep the
    // plain layout.
    const layout = () => {
      const header = findHeader(el);
      if (headerRef.current && headerRef.current !== header) delete headerRef.current.dataset.scrolled;
      headerRef.current = header;
      const oy = getComputedStyle(el).overflowY;
      if (!header || (oy !== "auto" && oy !== "scroll")) { setUnder(null); measure(); return; }
      const inline = el.style.paddingTop;
      el.style.paddingTop = "";
      const pad = parseFloat(getComputedStyle(el).paddingTop) || 0;
      el.style.paddingTop = inline;
      const h = header.offsetHeight;
      setUnder((u) => (u && u.h === h && u.pad === pad ? u : { h, pad }));
      measure();
    };
    layout();
    const mq = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(min-width: 640px)") : null;
    mq?.addEventListener?.("change", layout);
    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(layout);
      ro.observe(el);
      if (headerRef.current) ro.observe(headerRef.current);
    }
    // Content that grows later (lists loading, sections expanding) or a header that mounts after the body.
    let mo = null;
    if (typeof MutationObserver !== "undefined") {
      mo = new MutationObserver(() => {
        const before = headerRef.current;
        layout();
        if (ro && headerRef.current && headerRef.current !== before) ro.observe(headerRef.current);
      });
      mo.observe(el, { childList: true, subtree: true });
      const parent = el.parentElement?.tagName === "FORM" ? el.parentElement.parentElement : el.parentElement;
      if (parent) mo.observe(parent, { childList: true });
    }
    return () => {
      mq?.removeEventListener?.("change", layout);
      ro?.disconnect();
      mo?.disconnect();
      if (headerRef.current) delete headerRef.current.dataset.scrolled;
    };
  }, [measure]);
  const slide = under && under.h > 0;
  return (
    <div
      ref={setRefs}
      onScroll={(e) => { measure(); onScroll?.(e); }}
      className={cn(
        "flex-1 overflow-y-auto scrollbar-thin px-5 py-4 sm:px-6 sm:py-5 border-y border-transparent transition-colors duration-200",
        edges.top && !slide && "border-t-border/70",
        edges.bottom && "border-b-border/70",
        className
      )}
      style={slide ? { ...style, marginTop: -under.h, paddingTop: under.h + under.pad, scrollPaddingTop: under.h } : style}
      {...props}
    />
  );
});
AppDialogBody.displayName = "AppDialogBody";

const AppDialogFooter = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-4 sm:px-6 shrink-0 [&>button]:w-full sm:[&>button]:w-auto", className)} {...props} />
));
AppDialogFooter.displayName = "AppDialogFooter";

export {
  AppDialog,
  AppDialogTrigger,
  AppDialogContent,
  AppDialogHeader,
  AppDialogTitle,
  AppDialogDescription,
  AppDialogBody,
  AppDialogFooter,
};