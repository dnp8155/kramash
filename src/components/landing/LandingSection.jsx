import React from "react";
import Reveal from "@/components/landing/Reveal";
import LandingBackdrop from "@/components/landing/LandingBackdrop";

// One look for every landing section, so the page reads like chapters: the same small gold label, one heading style
// (sentence case, no full stop), the same spacing, and two tones that alternate down the page.
export const TONE = {
  light: {
    section: "bg-[#F5F3EF]",
    heading: "text-[#1A1A1A]",
    text: "text-[#8A8580]",
    strong: "text-[#1A1A1A]",
    card: "border-[#E8E3DB] bg-white",
    chip: "text-[#1A1A1A] bg-white border-[#E8E3DB]",
    rule: "border-[#E8E3DB]",
  },
  dark: {
    section: "bg-[#0A0A0A]",
    heading: "text-white",
    text: "text-[#888]",
    strong: "text-white",
    card: "border-[#2A2A2A] bg-[#141414]",
    chip: "text-white bg-[#141414] border-[#2A2A2A]",
    rule: "border-[#1F1F1F]",
  },
};

export function SectionIntro({ tone = "light", label, title, intro, center = false, className = "mb-12 sm:mb-14", children }) {
  const t = TONE[tone];
  return (
    <Reveal className={`max-w-2xl ${center ? "mx-auto text-center" : ""} ${className}`}>
      {label && <div className="text-xs font-semibold uppercase tracking-wider text-[#C8A95E] mb-4">{label}</div>}
      <h2 className={`font-heading text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight ${t.heading} mb-4 leading-tight text-balance`}>{title}</h2>
      {intro && <p className={`${t.text} text-base sm:text-lg leading-relaxed`}>{intro}</p>}
      {children}
    </Reveal>
  );
}

export default function LandingSection({ id, tone = "light", className = "", backdrop = true, children }) {
  return (
    <section id={id} className={`relative overflow-hidden py-20 sm:py-28 scroll-mt-4 ${TONE[tone].section} ${className}`}>
      {backdrop && <LandingBackdrop tone={tone} />}
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">{children}</div>
    </section>
  );
}
