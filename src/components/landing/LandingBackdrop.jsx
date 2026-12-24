import React from "react";

// Calm motion behind the top of a landing section: a slowly drifting dot grid that fades out downward, a few gold
// dots breathing out of step, and one soft glow (styles: .landing-* in index.css). Decorative only.
const DOTS = [
  { top: "14%", left: "8%", delay: "0s" },
  { top: "32%", left: "22%", delay: "2.2s" },
  { top: "10%", left: "64%", delay: "1.1s" },
  { top: "38%", left: "86%", delay: "3.4s" },
  { top: "22%", left: "46%", delay: "4.6s" },
];

export default function LandingBackdrop({ tone = "light", height = "h-[520px]", dots = true }) {
  const dark = tone === "dark";
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 ${height} overflow-hidden`}>
      <div className="absolute inset-0 landing-dots-mask">
        <div
          className="landing-dots"
          style={{ backgroundImage: `radial-gradient(${dark ? "rgba(255,255,255,0.10)" : "rgba(26,26,26,0.09)"} 1px, transparent 1px)` }}
        />
      </div>
      <div className="landing-glow w-[34rem] h-[20rem] -top-32 left-1/2 -ml-[17rem]" style={{ background: dark ? "rgba(200,169,94,0.10)" : "rgba(200,169,94,0.14)" }} />
      {dots && DOTS.map((d, i) => (
        <span key={i} className="landing-dot hidden sm:block" style={{ top: d.top, left: d.left, animationDelay: d.delay, opacity: dark ? 0.7 : 0.55 }} />
      ))}
    </div>
  );
}
