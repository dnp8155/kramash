import React from "react";
import { Camera, PartyPopper, Building2, Home, User, Building, Briefcase, Layers, Check, X, Package, Users, FileText, ExternalLink, ReceiptIndianRupee as Receipt, Wallet, ClipboardList } from "lucide-react";
import Reveal from "@/components/landing/Reveal";
import LandingSection, { SectionIntro, TONE } from "@/components/landing/LandingSection";
import QuotationPreview from "@/components/landing/previews/QuotationPreview";

// Industries and "Built for creative businesses" used to be two sections; now one. Bento layout (4 columns on
// desktop, 2 on smaller screens). `span` holds literal Tailwind classes so they are kept at build time; `feature`
// tiles get the larger treatment.
const INDUSTRIES = [
  { icon: Camera, name: "Photography", desc: "Weddings, pre-weddings, corporate shoots and album deliveries.", span: "col-span-2 lg:row-span-2", feature: true },
  { icon: PartyPopper, name: "Event management", desc: "Multi-day events, vendor coordination and crew job sheets.", span: "col-span-2", feature: true },
  { icon: Building2, name: "Architecture", desc: "Project sites, site visits and phased project billing.", span: "" },
  { icon: Home, name: "Interior design", desc: "Design projects, site measurements and milestone billing.", span: "" },
  { icon: User, name: "Freelancers", desc: "Solo professionals managing clients, projects and payments.", span: "" },
  { icon: Building, name: "Studios", desc: "Creative studios with teams, services and multiple projects.", span: "" },
  { icon: Briefcase, name: "Creative agencies", desc: "Agencies managing clients, deliverables and project finances.", span: "col-span-2", feature: true },
  { icon: Layers, name: "Other service businesses", desc: "Any service business — configure your own roles and workflows.", span: "col-span-2 lg:col-span-4", wide: true },
];

const CREATIVE = [
  { icon: Package, label: "Packages" },
  { icon: Users, label: "Team" },
  { icon: Briefcase, label: "Services" },
  { icon: Camera, label: "Add-ons" },
  { icon: FileText, label: "Quotation" },
  { icon: ExternalLink, label: "Client portal" },
  { icon: Receipt, label: "Invoice" },
  { icon: Wallet, label: "Payments" },
  { icon: ClipboardList, label: "Job sheet" },
];

export default function Industries() {
  const t = TONE.dark;
  return (
    <LandingSection id="industries" tone="dark">
      <SectionIntro
        tone="dark"
        label="Industries"
        title="Made for your kind of business"
        intro="Kramasha adapts its words to yours — photographers see Events, architects see Projects. For anything else, set up your own roles and services."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {INDUSTRIES.map((ind, i) => (
          <Reveal key={ind.name} delay={i * 40} className={ind.span}>
            <div
              className={`group relative overflow-hidden rounded-2xl border border-[#2A2A2A] h-full ${
                ind.feature ? "bg-gradient-to-br from-[#161616] to-[#1F1A10] p-6 sm:p-8" : "bg-[#141414] p-4 sm:p-6"
              } ${ind.wide ? "flex flex-row items-center gap-4 sm:gap-6 p-5 sm:p-6" : "flex flex-col"}`}
            >
              {/* Oversized faded icon in the corner of the big tiles */}
              {ind.feature && (
                <ind.icon className="absolute -right-4 -bottom-4 w-28 h-28 sm:w-36 sm:h-36 text-[#C8A95E]/10 group-hover:text-[#C8A95E]/20 transition-colors duration-300 pointer-events-none" strokeWidth={1.25} />
              )}
              <div className={`relative rounded-xl bg-[#C8A95E]/10 flex items-center justify-center text-[#C8A95E] group-hover:scale-110 transition-transform duration-300 shrink-0 ${
                ind.feature ? "w-12 h-12 sm:w-14 sm:h-14 mb-5 sm:mb-8" : ind.wide ? "w-12 h-12" : "w-10 h-10 sm:w-12 sm:h-12 mb-4 sm:mb-5"
              }`}>
                <ind.icon className={ind.feature ? "w-6 h-6 sm:w-7 sm:h-7" : "w-5 h-5 sm:w-6 sm:h-6"} strokeWidth={1.75} />
              </div>
              <div className="relative">
                <h3 className={`font-heading font-semibold ${t.strong} mb-1.5 sm:mb-2 ${ind.feature ? "text-lg sm:text-xl" : "text-sm sm:text-base"}`}>{ind.name}</h3>
                <p className={`${t.text} leading-relaxed ${ind.feature ? "text-sm sm:text-base max-w-xs" : "text-xs sm:text-sm"}`}>{ind.desc}</p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>

      {/* For creative businesses: packages to job sheet, and what clients do (and don't) see */}
      <div className={`mt-20 pt-14 border-t ${t.rule} grid lg:grid-cols-2 gap-12 lg:gap-16 items-center`}>
        <Reveal>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#C8A95E] mb-3">For creative businesses</div>
          <h3 className={`font-heading text-2xl sm:text-3xl font-semibold tracking-tight ${t.heading} mb-4 leading-tight`}>
            Packages, add-ons and quotations that never show your costs
          </h3>
          <p className={`${t.text} text-base leading-relaxed mb-6`}>
            Packages, add-ons, team scheduling, client-facing quotations, e-sign, invoices and job sheets — all connected, whether you run a photography studio, an event company, a design practice or an agency.
          </p>
          <div className="flex flex-wrap gap-2 mb-6">
            {CREATIVE.map((f) => (
              <span key={f.label} className={`inline-flex items-center gap-1.5 text-xs font-medium border rounded-full px-3 py-1.5 ${t.chip}`}>
                <f.icon className="w-3 h-3 text-[#C8A95E]" />
                {f.label}
              </span>
            ))}
          </div>
          <div className={`rounded-xl border ${t.card} p-5`}>
            <div className="text-xs font-semibold text-[#C8A95E] mb-3">Client-facing documents show:</div>
            <div className="space-y-2 mb-4">
              {["Wedding Photography Package — ₹50,000", "Drone Coverage Add-on — ₹5,000"].map((x) => (
                <div key={x} className={`flex items-center gap-2 text-xs ${t.strong}`}>
                  <Check className="w-3.5 h-3.5 text-[#3FC85E] shrink-0" strokeWidth={2.5} />
                  {x}
                </div>
              ))}
            </div>
            <div className={`text-xs font-semibold ${t.text} mb-2`}>They do not show:</div>
            <div className="space-y-1.5">
              {["Internal rates", "Freelancer cost", "Internal margin", "Team payments"].map((x) => (
                <div key={x} className={`flex items-center gap-2 text-xs ${t.text}`}>
                  <X className="w-3.5 h-3.5 text-[#E84A3F] shrink-0" strokeWidth={2.5} />
                  {x}
                </div>
              ))}
            </div>
          </div>
        </Reveal>
        <Reveal delay={100} className="relative">
          <div className="absolute -inset-4 bg-[#C8A95E]/5 rounded-3xl blur-3xl" />
          <div className="relative"><QuotationPreview /></div>
        </Reveal>
      </div>
    </LandingSection>
  );
}
