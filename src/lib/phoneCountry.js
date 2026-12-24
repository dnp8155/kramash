// Which country a phone number belongs to, from what's typed, so the field can show its flag.
// Numbers are kept as the app already stores them (validation.js sanitizePhoneInput): an Indian mobile as 10 digits,
// anything else as "+" and the country code. So: no "+" → India; "+44…" → United Kingdom, and so on.
import { sanitizePhoneInput, isValidPhone } from "@/lib/validation";

// Calling code → [ISO country, name]. The common ones for Kramasha's users; anything else shows a globe.
const CODES = {
  1: ["US", "USA / Canada"], 7: ["RU", "Russia"], 20: ["EG", "Egypt"], 27: ["ZA", "South Africa"],
  30: ["GR", "Greece"], 31: ["NL", "Netherlands"], 32: ["BE", "Belgium"], 33: ["FR", "France"], 34: ["ES", "Spain"],
  36: ["HU", "Hungary"], 39: ["IT", "Italy"], 40: ["RO", "Romania"], 41: ["CH", "Switzerland"], 43: ["AT", "Austria"],
  44: ["GB", "UK"], 45: ["DK", "Denmark"], 46: ["SE", "Sweden"], 47: ["NO", "Norway"], 48: ["PL", "Poland"],
  49: ["DE", "Germany"], 51: ["PE", "Peru"], 52: ["MX", "Mexico"], 54: ["AR", "Argentina"], 55: ["BR", "Brazil"],
  56: ["CL", "Chile"], 57: ["CO", "Colombia"], 60: ["MY", "Malaysia"], 61: ["AU", "Australia"], 62: ["ID", "Indonesia"],
  63: ["PH", "Philippines"], 64: ["NZ", "New Zealand"], 65: ["SG", "Singapore"], 66: ["TH", "Thailand"], 81: ["JP", "Japan"],
  82: ["KR", "South Korea"], 84: ["VN", "Vietnam"], 86: ["CN", "China"], 90: ["TR", "Turkey"], 91: ["IN", "India"],
  92: ["PK", "Pakistan"], 93: ["AF", "Afghanistan"], 94: ["LK", "Sri Lanka"], 95: ["MM", "Myanmar"], 98: ["IR", "Iran"],
  212: ["MA", "Morocco"], 213: ["DZ", "Algeria"], 216: ["TN", "Tunisia"], 233: ["GH", "Ghana"], 234: ["NG", "Nigeria"],
  254: ["KE", "Kenya"], 255: ["TZ", "Tanzania"], 256: ["UG", "Uganda"], 260: ["ZM", "Zambia"], 263: ["ZW", "Zimbabwe"],
  351: ["PT", "Portugal"], 353: ["IE", "Ireland"], 354: ["IS", "Iceland"], 358: ["FI", "Finland"], 380: ["UA", "Ukraine"],
  420: ["CZ", "Czechia"], 852: ["HK", "Hong Kong"], 853: ["MO", "Macau"], 855: ["KH", "Cambodia"], 880: ["BD", "Bangladesh"],
  886: ["TW", "Taiwan"], 960: ["MV", "Maldives"], 961: ["LB", "Lebanon"], 962: ["JO", "Jordan"], 964: ["IQ", "Iraq"],
  965: ["KW", "Kuwait"], 966: ["SA", "Saudi Arabia"], 968: ["OM", "Oman"], 971: ["AE", "UAE"], 972: ["IL", "Israel"],
  973: ["BH", "Bahrain"], 974: ["QA", "Qatar"], 975: ["BT", "Bhutan"], 977: ["NP", "Nepal"], 994: ["AZ", "Azerbaijan"],
  995: ["GE", "Georgia"], 998: ["UZ", "Uzbekistan"],
};

// "IN" → 🇮🇳 (two regional-indicator letters).
export function flagOf(iso) {
  return String(iso || "").toUpperCase().replace(/[A-Z]/g, (c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65));
}

// { iso, name, code, flag, valid } for what's typed so far, or null for an empty field.
export function phoneCountry(raw) {
  const s = sanitizePhoneInput(raw);
  if (!s || s === "+") return null;
  const valid = isValidPhone(s);
  if (!s.startsWith("+")) return { iso: "IN", name: "India", code: "91", flag: flagOf("IN"), valid };
  const digits = s.slice(1);
  // +7 is shared: numbers starting +7 6 or +7 7 are Kazakhstan, the rest Russia.
  if (digits[0] === "7" && /[67]/.test(digits[1] || "")) return { iso: "KZ", name: "Kazakhstan", code: "7", flag: flagOf("KZ"), valid };
  for (const len of [3, 2, 1]) {
    const hit = CODES[digits.slice(0, len)];
    if (hit && digits.length >= len) return { iso: hit[0], name: hit[1], code: digits.slice(0, len), flag: flagOf(hit[0]), valid };
  }
  return { iso: "", name: "Other country", code: "", flag: "🌐", valid };
}
