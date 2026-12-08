import React, { useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { FounderPhoto } from "@/components/landing/FounderStory";
import { FOUNDER_NAME } from "@/constants/founder";
import { ArrowLeft, Info } from "lucide-react";
import BeatingHeart from "@/components/common/BeatingHeart";
import ScrambleCycle from "@/components/common/ScrambleCycle";
import { aboutContent, aboutStory } from "@/lib/legalContent";
import useSEO from "@/hooks/useSEO";
import Logo from "@/components/common/Logo";

const MD = {
  h1: ({ children }) => <h2 className="text-xl font-heading font-bold text-[#1A1A1A] mt-10 mb-3 first:mt-0">{children}</h2>,
  h2: ({ children }) => <h3 className="text-lg font-heading font-semibold text-[#1A1A1A] mt-8 mb-2">{children}</h3>,
  h3: ({ children }) => <h4 className="text-base font-heading font-semibold text-[#1A1A1A] mt-6 mb-2">{children}</h4>,
  p: ({ children }) => <p className="text-sm leading-relaxed text-[#5A5650] mb-4">{children}</p>,
  ul: ({ children }) => <ul className="text-sm leading-relaxed text-[#5A5650] mb-4 ml-5 list-disc space-y-1.5">{children}</ul>,
  ol: ({ children }) => <ol className="text-sm leading-relaxed text-[#5A5650] mb-4 ml-5 list-decimal space-y-1.5">{children}</ol>,
  li: ({ children }) => <li className="pl-1">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-[#1A1A1A]">{children}</strong>,
  em: ({ children }) => <em className="italic text-[#5A5650]">{children}</em>,
  hr: () => <hr className="border-[#E8E3DB] my-6" />,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-[#C8A95E] bg-[#FAF8F4] rounded-r-lg pl-4 pr-4 py-3 my-4 text-sm italic text-[#5A5650]">
      {children}
    </blockquote>
  ),
  a: ({ children, href }) => <a href={href} className="font-medium text-[#1A1A1A] underline decoration-[#C8A95E] decoration-2 underline-offset-[3px] hover:decoration-[#1A1A1A] transition-colors">{children}</a>,
};

// Story as a plain timeline: a thin line, a small dot per step, no card.
function StoryTimeline() {
  return (
    <div id="our-story" className="mb-4 scroll-mt-20">
      <div className="flex items-center gap-3 mb-3">
        <FounderPhoto size="w-14 h-14" text="text-base" />
        <div>
          <div className="text-sm font-semibold text-[#1A1A1A]">{FOUNDER_NAME}</div>
          <div className="text-xs text-[#8A8580]">Founder · Photographer</div>
        </div>
      </div>
      <ReactMarkdown components={MD}>{aboutStory.intro}</ReactMarkdown>
      <ol className="relative ml-1.5 mb-6 border-l border-[#C8A95E]/60 space-y-5">
        {aboutStory.steps.map((st) => (
          <li key={st.when} className="relative pl-5">
            <span aria-hidden="true" className="absolute -left-[4.5px] top-[7px] h-2 w-2 rounded-full bg-[#C8A95E]" />
            <div className="text-xs font-semibold text-[#8A6D2B] mb-0.5">{st.when}</div>
            <ReactMarkdown components={{ ...MD, p: ({ children }) => <p className="text-sm leading-relaxed text-[#5A5650]">{children}</p> }}>{st.text}</ReactMarkdown>
          </li>
        ))}
      </ol>
      <ReactMarkdown components={MD}>{aboutStory.outro.join("\n\n")}</ReactMarkdown>
    </div>
  );
}

export default function About() {
  const [beforeStory, afterStory] = aboutContent.split("<!--STORY-->");
  const navigate = useNavigate();
  const { hash } = useLocation();

  // Coming from the home page's "Read the full story" link: jump to the story.
  useEffect(() => {
    if (hash !== "#our-story") return;
    const t = setTimeout(() => document.getElementById("our-story")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    return () => clearTimeout(t);
  }, [hash]);

  useSEO({
    title: "About Kramasha — Creative Business Management Platform for India",
    description: "Learn about Kramasha, the all-in-one business management platform built for photographers, event managers, studios and creative businesses in India. Manage clients, projects, teams, quotations, invoices and finances from one dashboard.",
    keywords: "about Kramasha, creative business management platform India, photography business software India, event management software Gujarat, studio management platform, photographer CRM, business management app for photographers, wedding photography software India",
    path: "/about",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      name: "About Kramasha",
      description: "Kramasha is a creative business management platform built for photographers, event managers, studios and creative businesses in India.",
      url: "https://www.kramasha.com/about",
      publisher: { "@type": "Organization", name: "Kramasha", url: "https://www.kramasha.com" },
    },
    breadcrumbs: [
      { name: "Home", url: "/" },
      { name: "About", url: "/about" },
    ],
  });
  return (
    <div className="min-h-screen bg-[#F5F3EF]">
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => navigate(-1)} className="inline-flex items-center gap-2 text-sm text-[#8A8580] hover:text-[#1A1A1A] transition-colors">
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

        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-[#1A1A1A]/5 text-[#1A1A1A] flex items-center justify-center">
            <Info className="w-5 h-5" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#1A1A1A]">About Us</h1>
        </div>
        <p className="text-sm text-[#8A8580] mb-8">
          Kramasha: a simple home for studios, event teams and small creative businesses
        </p>

        <article className="prose-legal">
          <ReactMarkdown components={MD}>{beforeStory}</ReactMarkdown>
          <StoryTimeline />
          <ReactMarkdown components={MD}>{afterStory}</ReactMarkdown>
        </article>

        <p className="mt-10 pt-6 border-t border-[#E8E3DB] flex items-center justify-center gap-[0.3em] whitespace-nowrap text-xs text-[#8A8580]">
          Made with <BeatingHeart /> in
          <ScrambleCycle words={["India", "Gujarat", "Vadodara"]} />
        </p>
      </main>
    </div>
  );
}