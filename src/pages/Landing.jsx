import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import OfferBar from "@/components/landing/OfferBar";
import LandingNav from "@/components/landing/LandingNav";
import LandingBottomNav from "@/components/landing/LandingBottomNav";
import Hero from "@/components/landing/Hero";
import FeatureGroups from "@/components/landing/FeatureGroups";
import HowItWorks from "@/components/landing/HowItWorks";
import QuotationFlow from "@/components/landing/QuotationFlow";
import ClientPortalShowcase from "@/components/landing/ClientPortalShowcase";
import FinancialsShowcase from "@/components/landing/FinancialsShowcase";
import TeamShowcase from "@/components/landing/TeamShowcase";
import Industries from "@/components/landing/Industries";
import InstallSection from "@/components/landing/InstallSection";
import Pricing from "@/components/landing/Pricing";
import Testimonials from "@/components/landing/Testimonials";
import Comparison from "@/components/landing/Comparison";
import FAQ from "@/components/landing/FAQ";
import FounderStory from "@/components/landing/FounderStory";
import FloatingContact from "@/components/landing/FloatingContact";
import CTA from "@/components/landing/CTA";
import LandingFooter from "@/components/landing/LandingFooter";
import useSEO from "@/hooks/useSEO";
import AppLoadingScreen from "@/components/common/AppLoadingScreen";
import { getLandingPageKeywords } from "@/constants/seoKeywords";
import { SESSION_EXPIRED_KEY } from "@/lib/sessionKeeper";

export default function Landing() {
  const navigate = useNavigate();
  const { isAuthenticated, authChecked, isLoadingAuth } = useAuth();

  useSEO({
    title: "Kramasha - Bookings, Team, Quotations & Payments in One App",
    description: "Kramasha is an all-in-one platform for photographers, event managers & creative businesses. Manage leads, projects, invoices, and teams in one place.",
    keywords: getLandingPageKeywords(),
    path: "/",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "Kramasha — Photography, Event & Creative Business Management Software",
      description: "All-in-one business management platform for photographers, event managers, studios and creative businesses, in your own currency.",
      url: "https://www.kramasha.com",
      isPartOf: { "@type": "WebSite", name: "Kramasha", url: "https://www.kramasha.com" },
      about: {
        "@type": "SoftwareApplication",
        name: "Kramasha",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web, iOS, Android",
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      },
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: "https://www.kramasha.com/kramasha_logo_512x512.png"
      },
    },
    breadcrumbs: [{ name: "Home", url: "/" }],
  });

  useEffect(() => {
    if (authChecked && isAuthenticated) {
      navigate("/events", { replace: true });
    }
  }, [authChecked, isAuthenticated, navigate]);

  // Signed out while using the installed app (it opens on "/"), or the login just expired in this tab: show the
  // sign-in page, not the marketing home page. A normal visitor in a browser still sees the landing page.
  useEffect(() => {
    if (!authChecked || isAuthenticated) return;
    let installed = false;
    try { installed = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; } catch { /* ignore */ }
    let expired = false;
    try { expired = !!sessionStorage.getItem(SESSION_EXPIRED_KEY); } catch { /* ignore */ }
    if (installed || expired) navigate("/login", { replace: true });
  }, [authChecked, isAuthenticated, navigate]);

  // Still checking the session, or signed in and about to be redirected to the app: keep showing the
  // same loading screen as the rest of the login flow. Rendering the landing page here — even for the one
  // frame before the redirect effect runs — shows up as a flash between login and the workspace.
  if (!authChecked || isLoadingAuth || isAuthenticated) {
    return <AppLoadingScreen />;
  }

  return <LandingContent />;
}

// The page itself (also pre-rendered to plain HTML at build time for search engines and AI assistants).
export function LandingContent() {
  return (
    <div className="min-h-screen bg-[#F5F3EF]">
      <OfferBar />
      <LandingNav />
      {/* Chapters, light and dark in turn, same order as the bottom bar (Features, Guide, Install, Pricing, FAQ). */}
      <Hero />
      <Testimonials />
      <FeatureGroups />
      <HowItWorks />
      <QuotationFlow />
      <ClientPortalShowcase />
      <TeamShowcase />
      <FinancialsShowcase />
      <Industries />
      <InstallSection />
      <Comparison />
      <Pricing />
      <FAQ />
      <FounderStory />
      <CTA />
      <LandingFooter />
      <LandingBottomNav />
      <FloatingContact />
    </div>
  );
}