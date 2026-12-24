import React from "react";
import { Check, X } from "lucide-react";
import Reveal from "@/components/landing/Reveal";
import LandingSection, { SectionIntro } from "@/components/landing/LandingSection";

// Kramasha next to the usual mix of chats, spreadsheets and a notebook. Short lines only: a table on wide
// screens, one small card per row on phones.
const ROWS = [
  { what: "Bookings and dates", before: "Spread across chats and a calendar", after: "One calendar, with who's free" },
  { what: "Quotations", before: "Typed out and added up by hand", after: "Built from your services, PDF in a tap" },
  { what: "Client approval", before: "Screenshots and follow-up calls", after: "A private link the client approves" },
  { what: "Team payments", before: "A notebook that's easy to miss", after: "Rate, paid and remaining for each person" },
  { what: "Payment reminders", before: "You have to remember", after: "Sent on time, automatically" },
  { what: "Leads", before: "Lost in old messages", after: "Status and follow-ups in one list" },
];

export default function Comparison() {
  return (
    <LandingSection id="compare" tone="dark">
      <SectionIntro
        tone="dark"
        center
        label="Why Kramasha"
        title="The usual way vs Kramasha"
        intro="Chats, spreadsheets and a notebook work, until the busy season."
      />

      <Reveal delay={100}>
        {/* Wide screens: a three-column table */}
        <div className="hidden md:block max-w-4xl mx-auto rounded-2xl border border-[#2A2A2A] bg-[#141414] overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#2A2A2A]">
                <th scope="col" className="px-6 py-4 font-medium text-[#888] w-[26%]"><span className="sr-only">What</span></th>
                <th scope="col" className="px-6 py-4 font-semibold text-[#888]">The usual way</th>
                <th scope="col" className="px-6 py-4 font-semibold text-[#C8A95E] bg-[#C8A95E]/[0.06]">Kramasha</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r, i) => (
                <tr key={r.what} className={i < ROWS.length - 1 ? "border-b border-[#1F1F1F]" : ""}>
                  <th scope="row" className="px-6 py-4 font-semibold text-white">{r.what}</th>
                  <td className="px-6 py-4 text-[#888]">
                    <span className="flex items-start gap-2"><X className="w-4 h-4 mt-0.5 shrink-0 text-[#666]" aria-hidden />{r.before}</span>
                  </td>
                  <td className="px-6 py-4 text-white bg-[#C8A95E]/[0.06]">
                    <span className="flex items-start gap-2"><Check className="w-4 h-4 mt-0.5 shrink-0 text-[#C8A95E]" aria-hidden />{r.after}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Phones: one card per row */}
        <ul className="md:hidden space-y-3">
          {ROWS.map((r) => (
            <li key={r.what} className="rounded-xl border border-[#2A2A2A] bg-[#141414] p-4">
              <div className="text-sm font-semibold text-white mb-2.5">{r.what}</div>
              <div className="flex items-start gap-2 text-[13px] text-[#888]">
                <X className="w-4 h-4 mt-px shrink-0 text-[#666]" aria-hidden />
                <span><span className="sr-only">The usual way: </span>{r.before}</span>
              </div>
              <div className="flex items-start gap-2 text-[13px] text-white mt-1.5">
                <Check className="w-4 h-4 mt-px shrink-0 text-[#C8A95E]" aria-hidden />
                <span><span className="sr-only">Kramasha: </span>{r.after}</span>
              </div>
            </li>
          ))}
        </ul>
      </Reveal>
    </LandingSection>
  );
}
