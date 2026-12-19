// SEO title, slug and meta-description rules. Pure functions.
const STOP = new Set(["a", "an", "the", "and", "or", "of", "to", "for", "in", "on", "at", "with", "by", "is", "are", "how", "what", "your", "you"]);
const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

/** Characters left for the title once the suffix is added (Google shows about 60). */
export const seoTitleBudget = (suffix: string, max = 60) => Math.max(30, max - suffix.length);

/** Is this title/slug just the raw keyword with no editorial work? */
export function isRawKeyword(text: string, keyword: string): boolean {
  const a = clean(text), b = clean(keyword);
  return !!a && !!b && a === b;
}

/** Trim a title to the budget at a word boundary, dropping dangling joiners. */
export function fitSeoTitle(title: string, suffix = "", max = 60): string {
  const budget = seoTitleBudget(suffix, max);
  let t = title.trim().replace(/\s+/g, " ");
  if (t.length > budget) {
    t = t.slice(0, budget + 1).replace(/\s+\S*$/, "").replace(/[,;:\-\s]+$/, "");
    t = t.replace(/\s+(and|or|of|to|for|in|on|at|with|by|the|a|an)$/i, "");
  }
  return t + suffix;
}

/** 3 to 5 meaningful words taken from the title (falls back to the keyword). Never the raw keyword unless unavoidable. */
export function slugFromTitle(title: string, keyword = ""): string {
  const pick = (s: string) => clean(s).split(" ").filter((w) => w && !STOP.has(w));
  let words = pick(title);
  if (words.length < 3) words = [...words, ...pick(keyword).filter((w) => !words.includes(w))];
  return words.slice(0, 5).join("-").slice(0, 60).replace(/-+$/, "");
}

/** Meta description: 130 to 155 characters, ending cleanly. Returns the fixed text and whether it needed a change. */
export function fitMeta(meta: string, keyword: string): { text: string; changed: boolean } {
  let m = meta.trim().replace(/\s+/g, " ");
  const orig = m;
  if (m.length > 155) {
    m = m.slice(0, 156).replace(/\s+\S*$/, "").replace(/[,;:\-\s]+$/, "");
    if (!/[.!?]$/.test(m)) m += ".";
    if (m.length > 155) m = m.slice(0, 154).replace(/\s+\S*$/, "") + ".";
  }
  if (keyword && !clean(m).includes(clean(keyword)) && m.length + keyword.length + 3 <= 155) m = `${m.replace(/[.]$/, "")} (${keyword}).`;
  return { text: m, changed: m !== orig };
}
