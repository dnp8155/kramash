import React from "react";
import { Instagram, Quote } from "lucide-react";
import { TESTIMONIALS } from "@/constants/socialProof";

// What users say, in their own words. Hidden until there are real testimonials in constants/socialProof.js.
// `compact`: fewer cards (used near Pricing).
export default function Testimonials({ compact = false }) {
  const list = compact ? TESTIMONIALS.slice(0, 3) : TESTIMONIALS.slice(0, 5);
  if (!list.length) return null;
  return (
    <section aria-labelledby={compact ? "testimonials-short" : "testimonials"} className="py-16 sm:py-20 bg-[#F5F3EF]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="text-center mb-10">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#8A6D2B] mb-3">From our users</div>
          <h2 id={compact ? "testimonials-short" : "testimonials"} className="font-heading text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1A1A]">
            Businesses that run on Kramasha
          </h2>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((t) => (
            <figure key={`${t.name}-${t.business}`} className="rounded-2xl border border-[#E8E3DB] bg-white p-6 flex flex-col">
              <Quote className="w-6 h-6 text-[#C8A95E] mb-3" aria-hidden="true" />
              <blockquote className="text-[15px] leading-relaxed text-[#1A1A1A] flex-1">“{t.quote}”</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                {t.photo
                  ? <img src={t.photo} alt="" width={44} height={44} loading="lazy" className="w-11 h-11 rounded-full object-cover" />
                  : <span aria-hidden="true" className="w-11 h-11 rounded-full bg-[#1A1A1A] text-white flex items-center justify-center font-semibold">{t.name.charAt(0)}</span>}
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[#1A1A1A]">{t.name}</span>
                  <span className="block text-xs text-[#8A8580]">{[t.business, t.city].filter(Boolean).join(", ")}</span>
                  {t.instagram && (
                    <a href={`https://instagram.com/${t.instagram}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-[#8A6D2B] hover:underline">
                      <Instagram className="w-3 h-3" aria-hidden="true" />@{t.instagram}
                    </a>
                  )}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
