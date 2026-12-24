import React, { useRef, useState } from "react";
import { Send, Loader2, CheckCircle2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import Select from "@/components/common/Select";
import { PhoneFlag } from "@/components/common/PhoneInput";

// Contact page form: anyone can write to the Kramasha team without opening their email app. Goes to
// submitContactMessage (saved for Admin → Support tickets → Website messages). The hidden "hp_field" field and
// how long the form was open are there only to keep bots out.
const TOPICS = [
  ["general", "A question"],
  ["account", "My account"],
  ["billing", "Plans & payments"],
  ["bug", "Something isn't working"],
  ["idea", "An idea"],
  ["data", "My data (export / delete)"],
  ["partnership", "Partnership"],
];

const field = "w-full rounded-xl border border-[#E8E3DB] bg-white px-3.5 py-2.5 text-sm text-[#1A1A1A] placeholder:text-[#A8A29A] focus:outline-none focus:ring-2 focus:ring-[#C8A95E]/40 focus:border-[#C8A95E]";
const label = "block text-xs font-medium text-[#5A5650] mb-1.5";

export default function ContactForm() {
  const openedAt = useRef(Date.now());
  const [form, setForm] = useState({ name: "", email: "", phone: "", topic: "general", message: "", hp_field: "" });
  const [state, setState] = useState("idle"); // idle | sending | sent
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setState("sending");
    try {
      const res = await base44.functions.invoke("submitContactMessage", { ...form, filled_ms: Date.now() - openedAt.current });
      if (res?.data?.error) throw new Error(res.data.error);
      setState("sent");
    } catch (err) {
      setError(err?.data?.error || err?.message || "Couldn't send your message. Please try again.");
      setState("idle");
    }
  };

  if (state === "sent") {
    return (
      <div className="rounded-2xl border border-[#E8E3DB] bg-white p-6 text-center" role="status">
        <CheckCircle2 className="w-8 h-8 text-[#4C9A6A] mx-auto mb-2" />
        <h3 className="font-heading font-semibold text-[#1A1A1A]">Message sent</h3>
        <p className="text-sm text-[#5A5650] mt-1">Thank you. We'll reply to {form.email} within 1–2 business days.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-[#E8E3DB] bg-white p-5 sm:p-6 space-y-4" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="cf-name" className={label}>Your name *</label>
          <input id="cf-name" className={field} value={form.name} onChange={set("name")} required maxLength={80} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="cf-email" className={label}>Email *</label>
          <input id="cf-email" type="email" className={field} value={form.email} onChange={set("email")} required maxLength={160} autoComplete="email" inputMode="email" />
        </div>
        <div>
          {/* The country tag sits beside the label, not inside it, so the field's spoken name stays "Phone (optional)". */}
          <div className="flex items-center">
            <label htmlFor="cf-phone" className={label}>Phone <span className="text-[#A8A29A]">(optional)</span></label>
            <PhoneFlag value={form.phone} className="mb-1.5" />
          </div>
          <input id="cf-phone" type="tel" className={field} value={form.phone} onChange={set("phone")} maxLength={24} autoComplete="tel" inputMode="tel" />
        </div>
        <div>
          <label htmlFor="cf-topic" className={label}>About</label>
          {/* The same dropdown the app uses (with its chevron), styled to match the other fields here. */}
          <Select id="cf-topic" value={form.topic} onChange={set("topic")}
            className="w-full h-auto rounded-xl [color-scheme:light] !border-[#E8E3DB] !bg-white py-2.5 pl-3.5 pr-9 text-base sm:text-sm !text-[#1A1A1A] focus:ring-[#C8A95E]/40 focus:!border-[#C8A95E]">
            {TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </div>
      </div>
      <div>
        <label htmlFor="cf-message" className={label}>Message *</label>
        <textarea id="cf-message" rows={5} className={field} value={form.message} onChange={set("message")} required maxLength={4000}
          placeholder="Tell us what you need. If it's about your account, include your business (workspace) name." />
      </div>
      {/* Hidden from people (and screen readers); bots fill it in. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        {/* A meaningless name and label so browser autofill never fills it in for a real person. */}
        <label htmlFor="cf-hp-field">Leave this empty</label>
        <input id="cf-hp-field" name="kx_hp_field" tabIndex={-1} autoComplete="new-password" value={form.hp_field} onChange={set("hp_field")} />
      </div>
      {error && <p className="text-sm text-[#B4372F]" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#8A8580]">We reply by email within 1–2 business days.</p>
        <button type="submit" disabled={state === "sending"} className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] text-white px-5 py-2.5 text-sm font-medium hover:bg-black disabled:opacity-60">
          {state === "sending" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {state === "sending" ? "Sending…" : "Send message"}
        </button>
      </div>
    </form>
  );
}
