import { useState } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { emailTypo } from "@/lib/emailCheck";
import { sanitizeEmailInput } from "@/lib/validation";

// The line under the email field on the login and sign-up pages: after leaving the field, a typo is pointed out;
// a correctly typed address gets a small green tick. `touched` is set once the field is left or the form is sent.
export default function EmailHint({ email, touched }) {
  const clean = sanitizeEmailInput(email);
  if (!clean) return null;
  const typo = emailTypo(clean);
  if (typo && touched) {
    return <p className="flex items-center gap-1.5 text-xs text-red-600" role="alert"><AlertCircle className="w-3.5 h-3.5 shrink-0" />{typo}</p>;
  }
  if (!typo) return <p className="flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="w-3.5 h-3.5 shrink-0" />Looks good</p>;
  return null;
}

// Small helper for pages: remembers whether the email field has been left once.
export function useTouched() {
  const [touched, setTouched] = useState(false);
  return [touched, () => setTouched(true)];
}
