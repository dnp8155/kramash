import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Reveal from "@/components/landing/Reveal";
import { FOUNDER_PHOTO, FOUNDER_NAME } from "@/constants/founder";

// Round founder photo; falls back to his initials if the image can't load.
export function FounderPhoto({ size = "w-24 h-24", text = "text-2xl" }) {
  const [failed, setFailed] = useState(false);
  if (!FOUNDER_PHOTO || failed) {
    return <div aria-hidden="true" className={`${size} shrink-0 rounded-full border-2 border-[#C8A95E] bg-[#FBF8F1] flex items-center justify-center font-heading ${text} font-semibold text-[#8A6D2B]`}>KS</div>;
  }
  return (
    <img src={FOUNDER_PHOTO} alt={`${FOUNDER_NAME}, founder of Kramasha`} width="96" height="96" loading="lazy" decoding="async"
      onError={() => setFailed(true)} className={`${size} shrink-0 rounded-full object-cover border-2 border-[#C8A95E] bg-[#FBF8F1]`} />
  );
}

// A short "who made this" note on the home page. It ends where the About page's story picks up.
export default function FounderStory() {
  return (
    <section className="py-16 sm:py-20 bg-[#F5F3EF]">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <Reveal>
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-8 rounded-[1.75rem] border border-[#E8E2D6] bg-white px-6 py-8 sm:px-10 sm:py-10 text-center sm:text-left">
            <div className="flex flex-col items-center gap-2 shrink-0">
              <FounderPhoto />
              <div className="text-center">
                <div className="text-sm font-semibold text-[#1A1A1A]">{FOUNDER_NAME}</div>
                <div className="text-xs text-[#8A8580]">Founder · Photographer</div>
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#8A6D2B] mb-2">Meet the founder</p>
              <h2 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A1A1A] leading-tight">
                Built by a photographer who needed it first.
              </h2>
              <p className="mt-3 text-[#5C5853] leading-relaxed">
                Hi, I'm {FOUNDER_NAME}. Between shoots, I was losing hours to quotations, invoices and chasing payments, so I built a small app called KSP Tools to run my own studio.
              </p>
              <p className="mt-2 text-[#5C5853] leading-relaxed">
                Then friends in the field asked, "Can you make this for us too?" That's how Kramasha began.
              </p>
              <Link to="/about#our-story" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1A1A1A] underline underline-offset-2 hover:text-[#8A6D2B] transition-colors">
                Read the full story <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
