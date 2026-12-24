import { useRef } from "react";
import { ChevronDown, Check } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";

// A lead's tag (status, source, priority) that is also its own little menu: it looks exactly like the tag, with a small
// chevron, and tapping it lists the other choices in their own tag colours.
// options: [{ value, label, bg, text, icon }] — `text` is the tag's text colour class.
export default function TagMenu({ value, options, onChange, ariaLabel, className }) {
  const t = useT();
  const current = options.find((o) => o.value === value) || options[0];
  const CurIcon = current?.icon;
  // Opened by touch or mouse: don't put a focus ring back on the tag when the menu closes (keyboard users still get it).
  const byPointer = useRef(false);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onPointerDown={() => { byPointer.current = true; }}
          onKeyDown={() => { byPointer.current = false; }}
          aria-label={`${ariaLabel}: ${t(current?.label || "")}`}
          className={cn(
            // The tag stays its usual size; the invisible area around it makes it easy to tap on a phone.
            "relative inline-flex items-center gap-1 pl-2 pr-1.5 py-0.5 rounded-full text-xs font-medium transition-[filter] hover:brightness-95",
            "after:absolute after:-inset-x-0.5 after:-inset-y-2 after:content-['']",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            current?.bg, current?.text, className
          )}
        >
          {CurIcon && <CurIcon className="w-3 h-3" />}
          {t(current?.label || "")}
          <ChevronDown className="w-3 h-3 opacity-70" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[11rem] rounded-xl p-1.5" onCloseAutoFocus={(e) => { if (byPointer.current) e.preventDefault(); }}>
        {options.map((o) => {
          const Icon = o.icon;
          const selected = o.value === value;
          return (
            <DropdownMenuItem
              key={o.value}
              onSelect={() => { if (!selected) onChange(o.value); }}
              className="min-h-10 rounded-lg gap-2.5 cursor-pointer"
            >
              <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium", o.bg, o.text)}>
                {Icon && <Icon className="w-3 h-3" />}
                {t(o.label)}
              </span>
              {selected && <Check className="ml-auto w-4 h-4 text-primary" aria-hidden="true" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
