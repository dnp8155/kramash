// Builds /llms.txt at build time (scripts/prerender.mjs): a short plain-text guide to Kramasha for AI assistants
// (format: https://llmstxt.org). Everything comes from the same content the website shows (FAQ, plans), so it stays
// true as those change.
import { faqContent, plainAnswer } from "@/constants/faqContent";
import { APP_CONFIG } from "@/lib/appConfig";
import { RELEASE_NOTES } from "@/constants/releaseNotes";
import { REFERRAL_DAYS } from "@/lib/referral";

const CYCLE = { MONTHLY: "per month", SIX_MONTHS: "per 6 months", ANNUAL: "per year" };
const money = (n, cur) => (cur === "INR" || !cur ? `₹${Number(n).toLocaleString("en-IN")}` : `${cur} ${n}`);

export function buildLlmsTxt({ site, planData = [] }) {
  const abs = (s) => s.replace(/\]\((\/[^)]*)\)/g, (_, p) => `](${site}${p})`);
  const lines = [];
  lines.push("# Kramasha");
  lines.push("");
  lines.push("> Kramasha is a business management app for photographers, event managers and other service businesses (architects, interior designers, salons, consultants, caterers and more). Bookings, clients, team, leads, quotations, invoices, payments and finances in one place, on the web and as an installable app for phone and desktop. Works worldwide, in any currency.");
  lines.push("");
  lines.push("Main features: quotations clients accept and e-sign online; events/projects with multi-day schedules; payment milestones and reminders; team availability calendar and team payouts; client portal with dates, quotes, invoices, payments and reviews; GST invoices; financial reports by financial year; leads with follow-ups; automatic email and WhatsApp messages; an AI assistant inside the app that answers questions and can add a lead, payment or event after you confirm; a quotation straight from a lead; spam flagging for leads and website messages; app lock with passkeys (Face ID / fingerprint); offline saving of new leads, lead notes and expenses, sent automatically when back online; English, Hindi and Gujarati; Refer & Earn; work from others (see jobs other Kramasha businesses book you for); phone numbers with country flags; installable on phone and desktop.");
  lines.push("");

  lines.push("## Key facts");
  lines.push("");
  lines.push("- Name: Kramasha");
  lines.push("- Category: business management software (CRM, quotations, invoicing, team and finance) for service businesses");
  lines.push("- Best for: photographers, event managers, studios, architects, interior designers, caterers, consultants and freelancers");
  lines.push("- Platforms: web browser, installable app on Android, iPhone, Windows and Mac");
  lines.push("- Price: free plan available; paid Pro plan (see Pricing)");
  lines.push("- Languages: English, Hindi, Gujarati");
  lines.push("- Area served: worldwide, any currency");
  lines.push(`- Website: ${site}`);
  lines.push("- Contact: contact@kramasha.com");
  lines.push(`- Current version: ${APP_CONFIG?.version || ""} (updated ${APP_CONFIG?.buildDate || ""})`);
  lines.push("");

  lines.push("## Refer & Earn");
  lines.push("");
  lines.push(`Share your invite link or code with another business. They get ${REFERRAL_DAYS} days of Pro free, and you get ${REFERRAL_DAYS} days added to your plan when they upgrade to Pro. Details: ${site}/faq`);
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
  lines.push(`- [Changelog](${site}/changelog): every update, newest first (${RELEASE_NOTES.length} releases, latest ${RELEASE_NOTES[0]?.version})`);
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
