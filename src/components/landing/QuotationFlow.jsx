import React from "react";
import { FileText, Eye, PenTool, CalendarCheck, ReceiptIndianRupee as Receipt, Wallet, BarChart3, ArrowRight, ArrowDown } from "lucide-react";
import Reveal from "@/components/landing/Reveal";
import LandingSection, { SectionIntro, TONE } from "@/components/landing/LandingSection";

const FLOW = [
  { icon: FileText, label: "Quotation", desc: "Create & send" },
  { icon: Eye, label: "Client reviews", desc: "Online portal" },
  { icon: PenTool, label: "E-Sign", desc: "Digital acceptance" },
  { icon: CalendarCheck, label: "Event created", desc: "Auto-synced" },
  { icon: Receipt, label: "Milestone invoice", desc: "Generated" },
  { icon: Wallet, label: "Payment received", desc: "Tracked" },
  { icon: BarChart3, label: "Financials updated", desc: "Real-time" },
];

export default function QuotationFlow() {
  const t = TONE.dark;
  return (
    <LandingSection tone="dark">
      <SectionIntro
        tone="dark"
        label="Quotation to payment"
        title="From quotation to payment, without the spreadsheet chaos"
        intro="Every step connected. Every payment tracked. Your financials update on their own."
      />

      <Reveal delay={100}>
        <div className="flex flex-col lg:flex-row items-stretch gap-1.5 lg:gap-3">
          {FLOW.map((step, i) => (
            <React.Fragment key={i}>
              {/* Phone: compact rows (icon, then the words). Desktop: a row of cards. */}
              <div className={`flex-1 rounded-xl border ${t.card} p-3 lg:p-4 min-w-0 flex lg:flex-col items-center gap-3 lg:gap-0 text-left lg:text-center`}>
                <div className="w-10 h-10 lg:w-11 lg:h-11 rounded-xl bg-[#C8A95E]/10 flex items-center justify-center shrink-0 lg:mx-auto lg:mb-3">
                  <step.icon className="w-5 h-5 text-[#C8A95E]" strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <div className={`text-sm lg:text-xs font-semibold ${t.strong}`}>{step.label}</div>
                  <div className={`text-xs lg:text-[10px] ${t.text} mt-0.5`}>{step.desc}</div>
                </div>
              </div>
              {i < FLOW.length - 1 && (
                <div className="flex items-center justify-center">
                  <ArrowRight className="hidden lg:block w-5 h-5 text-[#C8A95E] shrink-0" />
                  <ArrowDown className="lg:hidden w-4 h-4 text-[#C8A95E] shrink-0" />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </Reveal>
    </LandingSection>
  );
}
