// AI assistant actions: turning a message ("received 20k from Mehta by UPI", a pasted WhatsApp enquiry, "add Shah
// wedding 14–15 Feb", "draft a reply to Rahul") into a PROPOSAL the person checks and confirms in the chat.
// The server never saves anything here: the app saves it, with its own checks, only after Confirm is tapped.
// No database or Deno code, so it can be tested (tests/assistantActions.test.js).

export type Ref = { ref: string; id: string };
export type EventRef = Ref & { title: string; client_id: string | null; client_name: string; dates: string[]; pending: number; status: string };
export type ClientRef = Ref & { name: string; phone: string; email: string };

// Messages that ask for something to be done, or look like a client's enquiry pasted in. Kept wide on purpose: a
// message caught here that isn't an action simply gets a normal answer.
const ACTION_WORDS = /\b(add|create|new lead|make (an? )?(lead|event|booking)|book(ed)?|record|log|enter|save|received|receive|got|paid|payment of|draft|reply|respond|write (a |the )?(reply|message|response)|answer (this|the|her|him|them))\b|(lead|event|booking) (banao|bana do|add karo|daalo)|add kar|jama kar|payment (aaya|mila|aayi|mili)|jawab (likh|do|bhej)|reply (likh|bana|kar)|ઉમેરો|જવાબ લખ|पेमेंट (आया|मिला)|जवाब लिख|जोड़/i;
const LOOKS_LIKE_ENQUIRY = /(\b(wedding|engagement|shoot|event|function|reception|haldi|mehndi|sangeet|birthday|pre[- ]?wedding|booking|enquiry|inquiry|quotation|quote|package|price|rates?|charges?|available|availability)\b)/i;
const HAS_PHONE_OR_DATE = /(\+?\d[\d\s-]{8,}\d)|(\b\d{1,2}(st|nd|rd|th)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b)|(\b\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?\b)/i;

// A question about the data or the app ("how do I add…", "who has paid?", "kitna mila?"), not a request to do something.
const QUESTION_START = /^\s*(how|what|which|who|whom|whose|when|where|why|is|are|was|were|do|does|did|can|could|should|will|would|has|have|kya|kaun|kitna|kitne|kab|kahan|kaise|કેટલા|કોણ|ક્યારે|કેવી|શું|क्या|कौन|कितना|कब|कैसे)\b/i;
// …unless it starts by asking for the job itself ("can you add…", "please record…").
const POLITE_REQUEST = /^\s*(please\s+)?(can|could|would|will)\s+you\s+(please\s+)?(add|create|record|log|save|enter|draft|write|reply|make|book)\b/i;

export function looksLikeAction(message: string): boolean {
  const m = String(message || "").trim();
  // A pasted enquiry: longer, about an event, with a phone number or a date in it (it may well contain questions).
  if (m.length >= 60 && LOOKS_LIKE_ENQUIRY.test(m) && HAS_PHONE_OR_DATE.test(m)) return true;
  if (POLITE_REQUEST.test(m)) return true;
  // Questions get the normal answer straight away (no extra step, and help questions stay fast).
  if (QUESTION_START.test(m) || /\?\s*$/.test(m)) return false;
  return ACTION_WORDS.test(m);
}

export const INTENTS = ["create_lead", "record_payment", "create_event", "draft_reply", "none"] as const;
export const METHODS = ["Cash", "UPI", "Bank Transfer", "Card", "Cheque", "Other"];

// What the model must return (Gemini structured output). Everything is optional except the intent.
export const PROPOSAL_SCHEMA = {
  type: "OBJECT",
  properties: {
    intent: { type: "STRING", enum: [...INTENTS] },
    name: { type: "STRING", description: "Person's name (lead or new client)" },
    phone: { type: "STRING" },
    email: { type: "STRING" },
    event_type: { type: "STRING", description: "e.g. Wedding, Pre-wedding, Birthday, Corporate" },
    title: { type: "STRING", description: "Event title for create_event" },
    dates: { type: "ARRAY", items: { type: "STRING" }, description: "Every event day as YYYY-MM-DD" },
    venue: { type: "STRING" },
    budget: { type: "NUMBER", description: "Client's budget or agreed price, plain number" },
    notes: { type: "STRING", description: "Other useful details from the message, short" },
    event_ref: { type: "STRING", description: "Ref like E3 from the EVENTS list" },
    client_ref: { type: "STRING", description: "Ref like C2 from the CLIENTS list" },
    amount: { type: "NUMBER" },
    method: { type: "STRING", enum: METHODS },
    payment_date: { type: "STRING", description: "YYYY-MM-DD" },
    reply_text: { type: "STRING", description: "For draft_reply: the message to send, ready to paste in WhatsApp" },
    question: { type: "STRING", description: "If something essential is missing or unclear: one short question to ask" },
  },
  required: ["intent"],
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const cleanText = (v: unknown, max: number) => String(v ?? "").replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
const validDate = (d: unknown) => {
  const s = String(d ?? "").slice(0, 10);
  if (!ISO.test(s)) return "";
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s ? s : "";
};
const phoneOf = (v: unknown) => {
  const digits = String(v ?? "").replace(/[^\d+]/g, "");
  const plain = digits.replace(/^\+?91(?=\d{10}$)/, "");
  return /^\d{10}$/.test(plain) ? plain : (digits.length >= 8 && digits.length <= 15 ? digits : "");
};
const emailOf = (v: unknown) => { const e = clean(v, 160).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e) ? e : ""; };
const amountOf = (v: unknown) => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n > 0 && n < 1e9 ? n : 0; };

// Checks and tidies what the model returned. Refs are swapped for real ids from the lists the server built (the model
// never sees an id, so it can't invent one). Returns { proposal } or { question } (ask the person) or null (no action).
export function sanitizeProposal(raw: any, ctx: { events: EventRef[]; clients: ClientRef[]; today: string }): { proposal?: any; question?: string } | null {
  const intent = String(raw?.intent || "none");
  // Not an action: answered normally (a question from the model here would cut off a real "how do I add…" answer).
  if (!INTENTS.includes(intent as any) || intent === "none") return null;
  const ev = ctx.events.find((e) => e.ref === String(raw?.event_ref || "").toUpperCase()) || null;
  const cl = ctx.clients.find((c) => c.ref === String(raw?.client_ref || "").toUpperCase()) || null;
  const dates = [...new Set((Array.isArray(raw?.dates) ? raw.dates : []).map(validDate).filter(Boolean))].sort().slice(0, 60) as string[];

  if (intent === "record_payment") {
    const amount = amountOf(raw?.amount);
    if (!ev) return { question: clean(raw?.question, 300) || "Which booking is this payment for? Tell me the client or event name." };
    if (!amount) return { question: clean(raw?.question, 300) || "How much was received?" };
    // Same rule as Record Payment: a client payment needs the booking's client.
    if (!ev.client_id) return { question: `"${ev.title}" has no client yet. Add the client to this booking first, then tell me again.` };
    const method = METHODS.includes(raw?.method) ? raw.method : "Other";
    const date = validDate(raw?.payment_date) && validDate(raw?.payment_date) <= ctx.today ? validDate(raw?.payment_date) : ctx.today;
    return { proposal: { kind: "record_payment", payment: {
      event_id: ev.id, event_title: ev.title, client_id: ev.client_id, client_name: ev.client_name,
      amount, method, date, notes: clean(raw?.notes, 300), pending: ev.pending,
    } } };
  }

  if (intent === "create_lead") {
    const name = clean(raw?.name, 80) || cl?.name || "";
    if (!name) return { question: clean(raw?.question, 300) || "What's the client's name for this lead?" };
    return { proposal: { kind: "create_lead", lead: {
      name, phone: phoneOf(raw?.phone) || cl?.phone || "", email: emailOf(raw?.email) || cl?.email || "",
      event_type: clean(raw?.event_type, 60), event_dates: dates, event_date: dates[0] || null, event_end_date: dates[dates.length - 1] || null,
      venue: clean(raw?.venue, 160), budget: amountOf(raw?.budget), notes: cleanText(raw?.notes, 1000),
    } } };
  }

  if (intent === "create_event") {
    const clientName = cl?.name || clean(raw?.name, 80);
    if (!clientName) return { question: clean(raw?.question, 300) || "Who is the client for this booking?" };
    if (!dates.length) return { question: clean(raw?.question, 300) || "On which date (or dates) is it?" };
    const eventType = clean(raw?.event_type, 60);
    return { proposal: { kind: "create_event", event: {
      title: clean(raw?.title, 120) || (eventType ? `${eventType} — ${clientName}` : clientName),
      event_type: eventType, start_date: dates[0], end_date: dates[dates.length - 1], event_dates: dates,
      venue: clean(raw?.venue, 160), contract_value: amountOf(raw?.budget), notes: cleanText(raw?.notes, 1000),
    }, client: cl ? { id: cl.id, name: cl.name, phone: cl.phone, email: cl.email }
      : { id: null, name: clientName, phone: phoneOf(raw?.phone), email: emailOf(raw?.email) } } };
  }

  // draft_reply
  const text = cleanText(raw?.reply_text, 2000);
  if (!text) return raw?.question ? { question: clean(raw.question, 300) } : null;
  const to = cl ? { name: cl.name, phone: cl.phone } : (ev?.client_name ? { name: ev.client_name, phone: ctx.clients.find((c) => c.id === ev.client_id)?.phone || "" } : (raw?.name || raw?.phone ? { name: clean(raw?.name, 80), phone: phoneOf(raw?.phone) } : null));
  return { proposal: { kind: "draft_reply", text, to } };
}

// The short line shown above the card.
export function proposalLine(p: any, lang: string): string {
  const L: Record<string, Record<string, string>> = {
    create_lead: { en: "Here's the lead I'll add. Check the details, then tap Confirm.", hi: "यह लीड जोड़ूँगा। विवरण देखें, फिर Confirm दबाएँ।", gu: "આ લીડ ઉમેરીશ. વિગતો જુઓ, પછી Confirm દબાવો." },
    record_payment: { en: "Here's the payment I'll record. Check it, then tap Confirm.", hi: "यह भुगतान दर्ज करूँगा। जाँचें, फिर Confirm दबाएँ।", gu: "આ ચુકવણી નોંધીશ. તપાસો, પછી Confirm દબાવો." },
    create_event: { en: "Here's the booking I'll add. Check the details, then tap Confirm.", hi: "यह बुकिंग जोड़ूँगा। विवरण देखें, फिर Confirm दबाएँ।", gu: "આ બુકિંગ ઉમેરીશ. વિગતો જુઓ, પછી Confirm દબાવો." },
    draft_reply: { en: "Here's a reply you can send:", hi: "यह जवाब भेज सकते हैं:", gu: "આ જવાબ મોકલી શકો છો:" },
  };
  const row = L[p?.kind] || L.draft_reply;
  return row[lang] || row.en;
}
