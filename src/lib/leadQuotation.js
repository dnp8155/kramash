// "Create quotation" from a lead: what the quotation editor fills in. Everything stays editable there.
import { datesInRange } from "@/lib/quotationCalc";

const digits = (s) => String(s || "").replace(/\D/g, "").slice(-10);

// Title from the client's name and the event type, e.g. "Riya Shah – Wedding" (just the name without a type).
export function leadQuotationTitle(lead) {
  const name = String(lead?.name || "").trim();
  const type = String(lead?.event_type || "").trim();
  return [name, type].filter(Boolean).join(" – ");
}

// The lead's days: its own list if it has one, else start..end (or just the start).
export function leadQuotationDates(lead) {
  const list = (Array.isArray(lead?.event_dates) ? lead.event_dates : []).filter(Boolean).map((d) => String(d).slice(0, 10)).sort();
  const start = list[0] || (lead?.event_date ? String(lead.event_date).slice(0, 10) : "");
  const end = list[list.length - 1] || (lead?.event_end_date ? String(lead.event_end_date).slice(0, 10) : "") || start;
  if (!start) return null;
  const range = datesInRange(start, end < start ? start : end);
  const excluded = list.length ? range.filter((d) => !list.includes(d)) : [];
  return { start, end: end < start ? start : end, excluded };
}

// The saved client for this lead: the one it was converted to, else one with the same phone number.
export function matchLeadClient(lead, clients = []) {
  if (lead?.converted_client_id && clients.some((c) => c.id === lead.converted_client_id)) return lead.converted_client_id;
  const p = digits(lead?.phone);
  if (p.length >= 7) {
    const hit = clients.find((c) => digits(c.phone) === p);
    if (hit) return hit.id;
  }
  return "";
}

// What the Leads page passes to /quotation/new (router state, never the URL).
export function leadQuotationState(lead) {
  return {
    fromLead: {
      id: lead.id,
      name: lead.name || "",
      phone: lead.phone || "",
      event_type: lead.event_type || "",
      event_date: lead.event_date || "",
      event_end_date: lead.event_end_date || "",
      event_dates: lead.event_dates || [],
      converted_client_id: lead.converted_client_id || "",
      description: lead.description || "",
    },
  };
}
