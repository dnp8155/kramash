import { CURRENCY_SYMBOLS } from "@/constants/financeConfig";

// ---- Workspace-configurable number format ----
// Synced from WorkspaceContext whenever the active workspace loads/changes.
// "indian" groups digits as 1,00,000 (lakh/crore style); "western" as 100,000.
let _numberFormat = "indian";
export function setNumberFormat(fmt) {
  _numberFormat = fmt === "western" ? "western" : "indian";
}
export function getNumberFormat() {
  return _numberFormat;
}
export function groupingLocale() {
  return _numberFormat === "western" ? "en-US" : "en-IN";
}
// A plain count with digit grouping in the business's format (25,000 / 1,00,000), e.g. Track quantities.
export function formatCount(n) {
  return (Number(n) || 0).toLocaleString(groupingLocale());
}

export function formatINR(amount) {
  return "₹" + Number(amount || 0).toLocaleString(groupingLocale());
}

// Currency-aware money formatting. Defaults to INR (₹) for backward compatibility.
export function formatMoney(amount, currency = "INR") {
  const symbol = CURRENCY_SYMBOLS[currency] || currency || "₹";
  return symbol + Number(amount || 0).toLocaleString(groupingLocale());
}

// Compact currency formatting for tight spaces like chart axes.
// INR uses Indian lakh/crore notation (₹1.2L, ₹3.4Cr); other currencies use k/M (₹45k, $2.3M).
export function formatMoneyCompact(amount, currency = "INR") {
  const symbol = CURRENCY_SYMBOLS[currency] || currency || "₹";
  const n = Number(amount || 0);
  const abs = Math.abs(n);
  const trim = (v) => v.toFixed(1).replace(/\.0$/, "");

  if (currency === "INR") {
    if (abs >= 1e7) return `${symbol}${trim(n / 1e7)}Cr`;
    if (abs >= 1e5) return `${symbol}${trim(n / 1e5)}L`;
    if (abs >= 1e3) return `${symbol}${trim(n / 1e3)}k`;
    return `${symbol}${n}`;
  }

  if (abs >= 1e9) return `${symbol}${trim(n / 1e9)}B`;
  if (abs >= 1e6) return `${symbol}${trim(n / 1e6)}M`;
  if (abs >= 1e3) return `${symbol}${trim(n / 1e3)}k`;
  return `${symbol}${n}`;
}
// Initials for avatar circles. Brackets and other punctuation are ignored, and a bracketed label is dropped,
// so "Abc (xyz)" -> "A" and "Ravi Kumar (Lead)" -> "RK" (never "A(").
export function getInitials(name, max = 2) {
  const raw = String(name || "").trim();
  if (!raw) return "?";
  const withoutLabel = raw.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
  const source = /[\p{L}\p{N}]/u.test(withoutLabel) ? withoutLabel : raw;
  const words = source.split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+/u, "")).filter(Boolean);
  const letters = words.slice(0, max).map((w) => Array.from(w)[0]).join("");
  return (letters || "?").toUpperCase();
}
