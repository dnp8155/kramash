// Email check for sign-in and sign-up: is the address typed correctly? Only clear typing mistakes are flagged
// (a missing "@", a space, no ".com"/".in" style ending, two dots in a row…), so no real address is ever refused.
// The 6-digit code we email on sign-up is the proof that the address works.
import { sanitizeEmailInput } from "@/lib/validation";

// something @ something . ending — the domain made of proper parts (no empty part, so no "gmail..com" or "@.com").
// The part before "@" is left alone: unusual names there are real, and the email provider is the judge of them.
const LOOKS_RIGHT = /^[^\s@]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.(?:[a-z]{2,}|xn--[a-z0-9-]+)$/i;

export function emailTypo(raw) {
  const email = sanitizeEmailInput(raw);
  if (!email) return "Please enter your email address.";
  if (!LOOKS_RIGHT.test(email)) {
    return "This email address has a typo. Please check it.";
  }
  return "";
}
