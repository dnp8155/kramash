// Shortens a long word in the middle so both ends stay readable where space is tight:
// "Engagements" → "Enga…ents" (instead of "Engagem…" cut at the end). Words that fit are returned as they are.
export function midEllipsis(word, max = 9) {
  // Whole visible letters (so an emoji or a Hindi/Gujarati letter with its vowel sign is never split).
  const text = String(word ?? "");
  const chars = typeof Intl !== "undefined" && Intl.Segmenter
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (x) => x.segment)
    : Array.from(text);
  if (chars.length <= max) return chars.join("");
  const keep = Math.max(2, max - 1);
  const head = Math.ceil(keep / 2);
  return `${chars.slice(0, head).join("")}…${chars.slice(chars.length - (keep - head)).join("")}`;
}
