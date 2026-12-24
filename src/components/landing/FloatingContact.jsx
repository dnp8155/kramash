import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";

// Round "Contact" button (icon only on phones) in the bottom-right corner of the home page, in the app's blue. One tap opens the Contact
// page. It appears once the visitor scrolls past the top, sits just above the floating section bar on phones, and
// steps aside at the footer (which has its own contact links).
export default function FloatingContact() {
  const [shown, setShown] = useState(false);
  const [atFooter, setAtFooter] = useState(false);

  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > 300);
    // First check after the first paint (reading the scroll position straight after mounting forces an early layout).
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(onScroll); });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); };
  }, []);

  useEffect(() => {
    const footer = document.getElementById("site-footer");
    if (!footer || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setAtFooter(e.isIntersecting));
    io.observe(footer);
    return () => io.disconnect();
  }, []);

  const visible = shown && !atFooter;
  return (
    <Link to="/contact" aria-label="Contact us" tabIndex={visible ? 0 : -1}
      className={`fixed right-4 sm:right-6 z-50 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-[calc(1.25rem+env(safe-area-inset-bottom))] h-12 w-12 sm:w-auto sm:pl-4 sm:pr-5 inline-flex items-center justify-center gap-2 rounded-full bg-[#2D4899] text-white text-sm font-semibold shadow-lg shadow-[#2D4899]/30 hover:bg-[#243b7d] transition-all duration-300 ease-out ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3 pointer-events-none"}`}>
      <MessageCircle className="w-5 h-5" />
      {/* Phones: just the icon. Wider screens: icon and word. */}
      <span className="hidden sm:inline">Contact</span>
    </Link>
  );
}
