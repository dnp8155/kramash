import { forwardRef } from "react";
// The app's own input (the same one every other field in these forms uses: card background, rounded, same focus ring).
import Input from "@/components/common/Input";
import { phoneCountry } from "@/lib/phoneCountry";
import { cn } from "@/lib/utils";

// The phone number's country flag, shown next to the field's title: "Phone 🇮🇳", "🇬🇧" for "+44…" and so on.
// Nothing while the field is empty; faded until the number is complete, so a missing digit is easy to spot.
// The country's name is on hover and for screen readers.
export function PhoneFlag({ value, className }) {
  const c = phoneCountry(value);
  if (!c) return null;
  return (
    <span
      className={cn("inline-block ml-1.5 -my-1 align-middle text-base leading-none transition-opacity", c.valid ? "opacity-100" : "opacity-45", className)}
      title={c.name}
      aria-label={`${c.name} number${c.valid ? "" : ", not complete yet"}`}
      role="img"
    >
      {c.flag}
    </span>
  );
}

// A phone field: the app's usual input set up for phone numbers (number keypad on phones). It must be the same
// component as the fields around it, or it looks different (see-through instead of the card colour).
const PhoneInput = forwardRef(function PhoneInput({ className, ...props }, ref) {
  return <Input ref={ref} type="tel" inputMode="tel" className={className} {...props} />;
});

export default PhoneInput;
