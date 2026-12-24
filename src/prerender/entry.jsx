// Build-time only (scripts/prerender.mjs): renders the public website pages to plain HTML, so search engines and
// AI assistants (Google, ChatGPT, Perplexity, Claude…) that read a page without running its JavaScript still see
// all its text. In the browser the app then draws the same page as usual.
import React from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "@/lib/AuthContext";
import { LandingContent } from "@/pages/Landing";
import About from "@/pages/About";
import FAQ from "@/pages/FAQ";
import Changelog from "@/pages/Changelog";
import Contact from "@/pages/Contact";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import TermsOfService from "@/pages/TermsOfService";
import RefundPolicy from "@/pages/RefundPolicy";
import PricingPage from "@/pages/PricingPage";
import PageNotFound from "@/lib/PageNotFound";
import { PrerenderData } from "@/prerender/PrerenderData";
import { faqContent, plainAnswer } from "@/constants/faqContent";

const noop = () => {};
const signedOut = { user: null, isAuthenticated: false, isLoadingAuth: false, authChecked: true, isLoadingPublicSettings: false, authError: null, appPublicSettings: null, logout: noop, navigateToLogin: noop, checkAppState: noop, refreshUser: noop };

export const PAGES = {
  "/": LandingContent,
  "/about": About,
  "/faq": FAQ,
  "/changelog": Changelog,
  "/contact": Contact,
  "/pricing": PricingPage,
  "/privacy": PrivacyPolicy,
  "/terms": TermsOfService,
  "/refund-policy": RefundPolicy,
  "/404": PageNotFound, // written to dist/404.html: Vercel answers unknown addresses with it (a real 404)
};

export function render(path, data = {}) {
  const Page = PAGES[path];
  return renderToString(
    <PrerenderData.Provider value={data}>
      <AuthContext.Provider value={signedOut}>
        <MemoryRouter initialEntries={[path]}>
          <Page />
        </MemoryRouter>
      </AuthContext.Provider>
    </PrerenderData.Provider>
  );
}

// Structured data written straight into a page's HTML (the app also adds it in the browser, but readers that don't
// run JavaScript only see what is in the file). Pages without extra data: null.
export function jsonLdFor(path) {
  const faq = (list) => ({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: list.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: plainAnswer(f.a) } })),
  });
  if (path === "/faq") return faq(faqContent);
  if (path === "/pricing") return faq(faqContent.filter((f) => f.category === "plans"));
  return null;
}
