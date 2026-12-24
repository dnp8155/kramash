import { useEffect, useRef, useState } from "react";

// Fades a section in as it scrolls into view. "instant" shows it at once (the first screen: its text is the page's
// largest paint, and a fade there only delays it; it's also visible in the pre-rendered HTML that way).
export default function Reveal({ children, className = "", delay = 0, instant = false }) {
  const [visible, setVisible] = useState(instant);
  const ref = useRef(null);

  useEffect(() => {
    if (instant) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => setVisible(true), delay);
          observer.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [delay, instant]);

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-out ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} ${className}`}
    >
      {children}
    </div>
  );
}