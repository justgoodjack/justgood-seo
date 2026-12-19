// Honest first person. The writer may only claim experience the author really has (the author facts).
const STOPW = new Set("that this with from have they them were what when your about into over than then also just been will would could should their there which while where because after before other these those some such more most very much many only like even still".split(" "));
const words = (s: string) => (s.toLowerCase().match(/[a-z0-9']{4,}/g) ?? []).filter((w) => !STOPW.has(w));

const FIRST = /\b(I|I've|I'd|I'm|I'll|my|me|mine|myself|we|our|we've)\b/;
const PAST = /\b(learned|tested|tried|spent|bought|struggled|downsized|decided|found|discovered|noticed|realized|realised|switched|started|stopped|quit|walked away|moved|worked|lived|watched|met|talked|asked|told|ran|lifted|slept|hurt|injured|pushed|powered|tucked|sat|evaluated|used to|have (tested|used|evaluated|tried|been|spent|worked|lived))\b|\b(years ago|for years|over the years|a few years|last (year|month|week)|in my (early|late|mid) (twenties|thirties|forties)|firsthand|first-hand|the hard way)\b/i;
const HABIT = /\bI (rely|keep|use|prefer|swear|always|never|find|do)\b|\bmy (workspace|setup|routine|workflow|desk)\b/i;

const sentencesOf = (inner: string) => inner.split(/(?<=[.!?])\s+(?=[A-Z<"“'])/);
const plainText = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&#8217;|&rsquo;|&#8242;/g, "'").replace(/&#8243;|&quot;/g, '"').replace(/\s+/g, " ").trim();

/** Is this sentence a claim of personal experience? */
export function isExperienceClaim(sentence: string): boolean {
  const t = plainText(sentence);
  if (!t || /\?$/.test(t)) return false;
  if (!FIRST.test(t)) return false;
  return PAST.test(t) || HABIT.test(t);
}

/** True when at least 3 meaningful words of the sentence appear in one author fact. */
export function supportedByFacts(sentence: string, facts: string[]): boolean {
  const w = new Set(words(sentence));
  return facts.some((f) => words(f).filter((x) => w.has(x)).length >= 3);
}

/** Delete sentences that claim experience the author facts do not back. Returns the cleaned html and what was removed. */
export function stripUnsupportedExperience(html: string, facts: string[]): { html: string; removed: string[] } {
  const removed: string[] = [];
  // Never touch <script> blocks (FAQ schema JSON lives there), only visible paragraphs.
  const out = html.split(/(<script[\s\S]*?<\/script>)/gi).map((seg) => (/^<script/i.test(seg) ? seg : stripSegment(seg, facts, removed))).join("");
  return { html: out, removed };
}

function stripSegment(html: string, facts: string[], removed: string[]): string {
  const out = html.replace(/<p([^>]*)>([\s\S]*?)<\/p>/gi, (full, attrs: string, inner: string) => {
    if (/class="[^"]*jg-/i.test(attrs)) return full;
    const parts = sentencesOf(inner);
    const keep = parts.filter((s) => {
      if (isExperienceClaim(s) && !supportedByFacts(s, facts)) { removed.push(plainText(s)); return false; }
      return true;
    });
    if (keep.length === parts.length) return full;
    return keep.length ? `<p${attrs}>${keep.join(" ")}</p>` : "";
  });
  return out;
}

/** Pick the 1 or 2 author facts that fit this article, so the same life story is not retold in every post. */
export function pickFacts(facts: string[], keyword: string, seed = keyword, max = 2): string[] {
  if (!facts.length) return [];
  const kw = new Set(words(keyword));
  const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const scored = facts.map((f, i) => ({ f, score: words(f).filter((x) => kw.has(x)).length * 10 + (hash(seed + i) % 7) }));
  return scored.sort((a, b) => b.score - a.score).slice(0, max).map((x) => x.f);
}
