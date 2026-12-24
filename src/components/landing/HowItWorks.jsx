import React from "react";
import { Users, CalendarCheck, BarChart3, Wallet, Layers, Globe, Wand2, Smartphone, ChevronRight } from "lucide-react";
import Reveal from "@/components/landing/Reveal";
import LandingSection, { SectionIntro, TONE } from "@/components/landing/LandingSection";
import DashboardPreview from "@/components/landing/previews/DashboardPreview";
import MobilePreview from "@/components/landing/previews/MobilePreview";

// One story (it used to be three sections saying "connected"): four steps, the chain they form, the app itself,
// and why it differs from generic tools.
const STEPS = [
  { step: "01", title: "Capture leads and clients", desc: "Log every enquiry, track follow-ups and turn the right leads into clients, with their full history.", icon: Users },
  { step: "02", title: "Plan and assign", desc: "Create events, assign your team and services, and see availability before anyone is double-booked.", icon: CalendarCheck },
  { step: "03", title: "Track and keep clients posted", desc: "Send quotations and invoices, follow progress, and let clients see everything in their portal.", icon: BarChart3 },
  { step: "04", title: "Deliver and get paid", desc: "Collect payments against milestones, track expenses and see the profit on every project.", icon: Wallet },
];

const CHAIN = ["Lead", "Client", "Event", "Team", "Services", "Quotation", "Invoice", "Payment", "Financials"];

// What sets Kramasha apart from generic CRMs and invoicing tools — kept to things the product really does.
const WHY = [
  { icon: Layers, title: "One app, not five", desc: "Leads, events, team, quotations, invoices and payments live together — no juggling a CRM, a spreadsheet and a billing tool." },
  { icon: Globe, title: "Built in India, works anywhere", desc: "Your own currency (₹, $, € or AED), GST only when you pick ₹ (INR), and milestone payments (advance, event-day, final) the way you actually get paid." },
  { icon: Wand2, title: "Speaks your industry", desc: "Photographers see Events, architects see Projects. Labels, roles and services adapt to your business." },
  { icon: Smartphone, title: "Your clients and crew included", desc: "Clients get a portal to review, sign and track; your team gets theirs. Works on your phone like an app." },
];

export default function HowItWorks() {
  const t = TONE.light;
  return (
    <LandingSection id="how-it-works" tone="light">
      <SectionIntro
        tone="light"
        label="How it works"
        title="From first enquiry to final payment, in one app"
        intro="Four steps, all connected: clients flow into events, events pull in your team and services, and every payment lands in your financials. No spreadsheets to keep in sync."
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STEPS.map((s, i) => (
          <Reveal key={s.step} delay={i * 80}>
            <div className={`h-full rounded-2xl border ${t.card} p-5 sm:p-6`}>
              <div className="w-12 h-12 rounded-xl bg-[#C8A95E]/10 flex items-center justify-center mb-5">
                <s.icon className="w-5 h-5 text-[#C8A95E]" strokeWidth={1.75} />
              </div>
              <div className="text-xs font-bold tracking-wider text-[#C8A95E] mb-2">{s.step}</div>
              <h3 className={`font-heading text-lg font-semibold ${t.strong} mb-2`}>{s.title}</h3>
              <p className={`text-sm ${t.text} leading-relaxed`}>{s.desc}</p>
            </div>
          </Reveal>
        ))}
      </div>

      {/* The chain those steps form, and the app it all lives in */}
      <Reveal delay={100} className="mt-14 flex flex-wrap items-center gap-2">
        {CHAIN.map((c, i) => (
          <React.Fragment key={c}>
            <span className={`text-xs font-semibold border rounded-full px-3 py-1.5 ${t.chip}`}>{c}</span>
            {i < CHAIN.length - 1 && <ChevronRight className="w-3.5 h-3.5 text-[#C8A95E]" />}
          </React.Fragment>
        ))}
      </Reveal>
      <Reveal delay={150} className="relative mt-8">
        <div className="absolute -inset-4 bg-[#C8A95E]/5 rounded-3xl blur-3xl" />
        <div className="relative flex items-center justify-center gap-6">
          <div className="flex-1 max-w-3xl"><DashboardPreview /></div>
          <div className="hidden lg:block shrink-0">
            <MobilePreview shot="/landing/portal-phone.webp" shotAlt="The Kramasha client portal on a phone" shotBg="#F8F6F2" />
          </div>
        </div>
      </Reveal>

      {/* Why Kramasha — how it differs from generic tools */}
      <Reveal className={`mt-20 pt-14 border-t ${t.rule}`}>
        <div className="max-w-2xl mb-10">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#C8A95E] mb-3">Why Kramasha</div>
          <h3 className={`font-heading text-2xl sm:text-3xl font-semibold tracking-tight ${t.heading} leading-tight`}>
            Not another generic CRM, but built around how service businesses work
          </h3>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WHY.map((w) => (
            <div key={w.title} className={`rounded-2xl border ${t.card} p-5`}>
              <w.icon className="w-5 h-5 text-[#C8A95E] mb-4" strokeWidth={1.75} />
              <h4 className={`font-heading text-base font-semibold ${t.strong} mb-1.5`}>{w.title}</h4>
              <p className={`text-sm ${t.text} leading-relaxed`}>{w.desc}</p>
            </div>
          ))}
        </div>
      </Reveal>
    </LandingSection>
  );
}
