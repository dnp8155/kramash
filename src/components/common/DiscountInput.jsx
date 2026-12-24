import { useEffect, useState } from "react";
import Input from "@/components/common/Input";
import { cn } from "@/lib/utils";

// A discount box that is EMPTY (grey "0" placeholder) until something is typed, so typing never gives "05".
// Only numbers above zero count: blank, 0 and anything negative mean "no discount" (sent as 0).
export default function DiscountInput({ value, onChange, disabled, className }) {
  const toText = (v) => (Number(v) > 0 ? String(v) : "");
  const [text, setText] = useState(() => toText(value));

  // Follow changes made elsewhere (a loaded quotation, a package), without fighting what is being typed.
  useEffect(() => {
    const n = Number(text);
    const typed = Number.isFinite(n) && n > 0 ? n : 0;
    if ((Number(value) > 0 ? Number(value) : 0) !== typed) setText(toText(value));
  }, [value]);

  return (
    <Input
      type="number"
      inputMode="decimal"
      min="0"
      step="any"
      placeholder="0"
      value={text}
      disabled={disabled}
      className={cn("placeholder:text-muted-foreground/45", className)}
      onKeyDown={(e) => { if (["-", "+", "e", "E"].includes(e.key)) e.preventDefault(); }}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const n = Number(raw);
        onChange(Number.isFinite(n) && n > 0 ? n : 0);
      }}
    />
  );
}
