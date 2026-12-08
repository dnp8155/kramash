// Builds /llms.txt at build time (scripts/prerender.mjs): a short plain-text guide to Kramasha for AI assistants
// (format: https://llmstxt.org). Everything comes from the same content the website shows (FAQ, plans), so it stays
// true as those change.
import { faqContent, plainAnswer } from "@/constants/faqContent";

const CYCLE = { MONTHLY: "per month", SIX_MONTHS: "per 6 months", ANNUAL: "per year" };
const money = (n, cur) => (cur === "INR" || !cur ? `₹${Number(n).toLocaleString("en-IN")}` : `${cur} ${n}`);

export function buildLlmsTxt({ site, planData = [] }) {
  const abs = (s) => s.replace(/\]\((\/[^)]*)\)/g, (_, p) => `](${site}${p})`);
  const lines = [];
  lines.push("# Kramasha");
  lines.push("");
  lines.push("> Kramasha is a business management app for photographers, event managers and other service businesses (architects, interior designers, salons, consultants, caterers and more). Bookings, clients, team, leads, quotations, invoices, payments and finances in one place, on the web and as an installable app for phone and desktop. Made in India; works in any currency.");
  lines.push("");
  lines.push("Main features: quotations clients accept and e-sign online; events/projects with multi-day schedules; payment milestones and reminders; team availability calendar and team payouts; client portal with dates, quotes, invoices, payments and reviews; GST invoices; financial reports by financial year; leads with follow-ups; automatic email and WhatsApp messages; an AI assistant inside the app.");
  lines.push("");

  const paid = planData.filter((d) => d.pricings?.some((p) => Number(p.price) > 0));
  if (planData.length) {
    lines.push("## Pricing");
    lines.push("");
    lines.push("- Free plan: start free, no card needed.");
    for (const { plan, pricings } of paid) {
      const parts = pricings.filter((p) => Number(p.price) > 0).map((p) => `${money(p.price, p.currency)} ${CYCLE[p.billing_cycle] || ""}`.trim());
      if (parts.length) lines.push(`- ${plan.name}: ${parts.join(", ")}.`);
    }
    lines.push(`- Details: ${site}/pricing`);
    lines.push("");
  }

  lines.push("## Pages");
  lines.push("");
  lines.push(`- [Home](${site}/): what Kramasha does and who it is for`);
  lines.push(`- [Pricing](${site}/pricing): plans and prices`);
  lines.push(`- [FAQ](${site}/faq): answers to common questions`);
  lines.push(`- [About](${site}/about): the story and the team`);
  lines.push(`- [Contact](${site}/contact): contact form and email (contact@kramasha.com)`);
  lines.push(`- [Privacy Policy](${site}/privacy), [Terms](${site}/terms), [Refund Policy](${site}/refund-policy)`);
  lines.push(`- [Sign up free](${site}/register)`);
  lines.push("");

  lines.push("## Frequently asked questions");
  lines.push("");
  for (const f of faqContent) {
    lines.push(`### ${f.q}`);
    lines.push("");
    lines.push(abs(plainAnswer(f.a).replace(/\]\(#[^)]*\)/g, "]")));
    lines.push("");
  }
  return lines.join("\n");
}
