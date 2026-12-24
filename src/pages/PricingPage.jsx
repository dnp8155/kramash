import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/common/Logo";
import useBackOrHome from "@/hooks/useBackOrHome";
import Pricing from "@/components/landing/Pricing";
import CTA from "@/components/landing/CTA";
import LandingFooter from "@/components/landing/LandingFooter";
import FaqAnswer from "@/components/landing/FaqAnswer";
import { faqContent, plainAnswer } from "@/constants/faqContent";
import useSEO from "@/hooks/useSEO";

// /pricing: the same plans as the home page's pricing section, on a page of its own (easy to link to and to find),
// with the pricing questions answered underneath.
const PRICING_FAQS = faqContent.filter((f) => f.category === "plans");

export default function PricingPage() {
  const goBack = useBackOrHome();
  useSEO({
    title: "Pricing — Kramasha",
    description: "Kramasha plans and prices: start free, upgrade to Pro monthly, every 6 months or yearly. No card needed to start.",
    path: "/pricing",
    breadcrumbs: [{ name: "Home", url: "/" }, { name: "Pricing", url: "/pricing" }],
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: PRICING_FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: plainAnswer(f.a) } })),
    },
  });

  return (
    <div className="min-h-screen bg-[#F5F3EF]">
      {/* Same Back / Home bar as the About, FAQ and Contact pages. */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10 flex items-center justify-between">
        <button onClick={goBack} className="inline-flex items-center gap-2 text-sm text-[#8A8580] hover:text-[#1A1A1A] transition-colors">
          <span className="w-8 h-8 rounded-full border border-[#E8E3DB] bg-[#FAF8F4] flex items-center justify-center">
            <ArrowLeft className="w-3.5 h-3.5" />
          </span>
          Back
        </button>
        <Link to="/" aria-label="Kramasha home" className="inline-flex items-center gap-2 text-sm text-[#8A8580] hover:text-[#1A1A1A] transition-colors">
          Home
          <Logo size={36} className="rounded-xl" />
        </Link>
      </div>
      <header className="pt-8 sm:pt-10 pb-2 text-center px-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#8A6D2B] mb-3">Pricing</div>
        <h1 className="font-heading text-3xl sm:text-5xl font-semibold tracking-tight text-[#1A1A1A] leading-tight">
          Start free. Upgrade when you grow.
        </h1>
        <p className="mt-4 text-[#5A5550] max-w-xl mx-auto">No card needed to start. Pro unlocks unlimited bookings, your team, client portals and automatic reminders.</p>
      </header>
      <Pricing />
      <section aria-labelledby="pricing-faq" className="mx-auto max-w-3xl px-4 sm:px-6 py-16">
        <h2 id="pricing-faq" className="font-heading text-2xl sm:text-3xl font-semibold text-[#1A1A1A] mb-6">Pricing questions</h2>
        <div className="divide-y divide-[#E5DFD3] border-y border-[#E5DFD3]">
          {PRICING_FAQS.map((f) => (
            <div key={f.slug || f.q} className="py-5">
              <h3 className="font-semibold text-[#1A1A1A]">{f.q}</h3>
              <div className="mt-2 text-sm text-[#5A5550] leading-relaxed"><FaqAnswer text={f.a} /></div>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-[#5A5550]">More answers on the <Link to="/faq" className="text-[#8A6D2B] underline underline-offset-2">FAQ page</Link>.</p>
      </section>
      <CTA />
      <LandingFooter />
    </div>
  );
}
