import { noteIcon } from "@/constants/releaseNoteIcons";
import { cn } from "@/lib/utils";

// One release's notes (from constants/releaseNotes.js), shared by the in-app App Updates page and the public
// Changelog page, so a new release only needs its entry in releaseNotes.js and both pages show it the same way.
// tone "app" follows the app theme; tone "site" uses the public website's colours.
const TONES = {
  app: { bullet: "text-primary", plain: "text-foreground", badge: "bg-primary/10 text-primary", title: "font-semibold text-foreground leading-tight", desc: "text-xs text-muted-foreground mt-1" },
  site: { bullet: "text-[#C8A95E]", plain: "text-[#5A5650]", badge: "bg-[#C8A95E]/10 text-[#8A6D2B]", title: "font-medium text-[#1A1A1A]", desc: "text-sm text-[#5A5650] mt-0.5" },
};

export default function ReleaseNoteList({ notes = [], tone = "app", className }) {
  const c = TONES[tone] || TONES.app;
  return (
    <ul className={cn("space-y-3", className)}>
      {notes.map((note, i) => {
        if (typeof note === "string") {
          return (
            <li key={i} className={cn("flex gap-2 text-sm", c.plain)}>
              <span className={cn("mt-0.5 shrink-0", c.bullet)}>•</span>
              <span>{note}</span>
            </li>
          );
        }
        const Icon = noteIcon(note.icon);
        return (
          <li key={i} className="flex gap-3">
            <span className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", c.badge)}>
              <Icon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className={cn("text-sm", c.title)}>{note.title}</p>
              {note.description && <p className={cn("leading-relaxed", c.desc)}>{note.description}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
