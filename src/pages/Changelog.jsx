import { Link } from "react-router-dom";
import { ArrowLeft, History, Sparkles, Flag, BadgeCheck } from "lucide-react";
import Logo from "@/components/common/Logo";
import useSEO from "@/hooks/useSEO";
import usePageTitle from "@/hooks/usePageTitle";
import useBackOrHome from "@/hooks/useBackOrHome";
import { RELEASE_NOTES } from "@/constants/releaseNotes";

// Public changelog: every release from constants/releaseNotes.js (the same notes the app's What's New and App Updates
// show, so it never needs editing by hand), as one simple timeline, newest first.
const fmtDate = (d) => {
  const dt = new Date(`${d}T00:00:00`);
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};
// Just the headline of each update (its first note is the main thing it brought); the full notes are in the app.
const headline = (r, isFirst) => {
  if (isFirst) return "Kramasha launched";
  const n = r.notes[0];
  return (typeof n === "string" ? n : n?.title || "").replace(/\.$/, "");
};
const monthOf = (d) => {
  const dt = new Date(`${d}T00:00:00`);
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
};

export default function Changelog() {
  const goBack = useBackOrHome();
  const latest = RELEASE_NOTES[0];
  const first = RELEASE_NOTES[RELEASE_NOTES.length - 1];

  useSEO({
    title: "Changelog - Kramasha",
    description: `Every Kramasha update since ${monthOf(first.date)}: ${RELEASE_NOTES.length} releases of new features and improvements. Latest: version ${latest.version}.`,
    keywords: "Kramasha changelog, Kramasha updates, Kramasha release notes, what's new in Kramasha",
    path: "/changelog",
    breadcrumbs: [
      { name: "Home", url: "/" },
      { name: "Changelog", url: "/changelog" },
    ],
  });
  usePageTitle("Changelog");

  return (
    <div className="min-h-screen bg-[#F5F3EF]">
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="flex items-center justify-between mb-6">
          <button onClick={goBack} className="inline-flex items-center gap-2 text-sm text-[#8A8580] hover:text-[#1A1A1A] transition-colors">
            <span className="w-8 h-8 rounded-full border border-[#E8E3DB] bg-[#FAF8F4] flex items-center justify-center">
              <ArrowLeft className="w-3.5 h-3.5" />
            </span>
            Back
          </button>
          <Link to="/" aria-label="Kramasha home" className="inline-flex items-center gap-2 text-sm text-[#8A8580] hover:text-[#1A1A1A] transition-colors">
            Home
            <Logo size={36} className="rounded-xl" />
          </Link>
        </div>

        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-[#1A1A1A]/5 text-[#1A1A1A] flex items-center justify-center">
            <History className="w-5 h-5" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#1A1A1A]">Changelog</h1>
        </div>
        <p className="text-sm text-[#8A8580] mb-5">Every update to Kramasha, newest first.</p>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-10">
          {[
            { value: RELEASE_NOTES.length, label: "Updates", icon: Sparkles },
            { value: monthOf(first.date).replace(/^(\w{3})\w*/, "$1"), label: "First release", icon: Flag },
            { value: `v${latest.version}`, label: "Latest", icon: BadgeCheck },
          ].map(({ value, label, icon: Icon }) => (
            <div key={label} className="rounded-[15px] border border-[#E8E3DB] bg-[#FAF8F4] p-3 sm:p-4">
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-[#8A8580]">
                <Icon className="w-3.5 h-3.5 shrink-0 text-[#8A6D2B]" />
                <span className="truncate">{label}</span>
              </div>
              <div className="mt-1.5 font-heading text-base sm:text-xl font-bold text-[#1A1A1A] tabular-nums whitespace-nowrap">{value}</div>
            </div>
          ))}
        </div>

        {/* One plain timeline, like the About page's story: a thin line, a dot per update, the date and its headline.
            The full notes, with descriptions, are in the app (App Updates). */}
        <ol className="relative ml-1.5 border-l border-[#C8A95E]/60 space-y-5">
          {RELEASE_NOTES.map((r) => (
            <li key={r.version} id={`v${r.version}`} className="relative pl-5 scroll-mt-6">
              <span aria-hidden="true" className="absolute -left-[4.5px] top-[7px] h-2 w-2 rounded-full bg-[#C8A95E]" />
              <div className="flex items-center gap-2 text-xs font-semibold text-[#8A6D2B] mb-0.5">
                <time dateTime={r.date}>{fmtDate(r.date)}</time>
                <span className="text-[#B5AFA6] font-medium">· v{r.version}</span>
                {r === latest && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#C8A95E]/15 text-[#8A6D2B]">Latest</span>}
              </div>
              <p className="text-sm leading-relaxed text-[#1A1A1A]">{headline(r, r === first)}</p>
            </li>
          ))}
        </ol>

        <p className="mt-10 pt-6 border-t border-[#E8E3DB] text-center text-sm text-[#8A8580]">
          Want the full details of each update? Sign in and open{" "}
          <Link to="/app-updates" className="font-medium text-[#1A1A1A] underline decoration-[#C8A95E] decoration-2 underline-offset-[3px] hover:decoration-[#1A1A1A]">App Updates</Link>{" "}
          in Kramasha.
        </p>
      </main>
    </div>
  );
}
