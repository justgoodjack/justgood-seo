// Editorial defects a human reviewer notices at once and a score never shows.
// Every rule here comes from a real defect found on the live site on 2026-12-23. Pure functions.
import { needsCare } from "./care";

export interface EditorialIssue { id: string; label: string; detail: string; critical: boolean }

const text = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&#8217;|&rsquo;/g, "'").replace(/&#822[01];|&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#\d+;|&\w+;/g, " ").replace(/\s+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();
const noScript = (h: string) => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
/** The article without its FAQ, "Keep reading" and "Sources" sections. */
const core = (h: string) => h.replace(/<h2[^>]*>(?:(?!<\/h2>)[\s\S])*(?:frequently asked|keep reading|sources)[\s\S]*?<\/h2>[\s\S]*?(?=<h2|$)/gi, "");

/** The most times an exact search phrase may appear before it reads as stuffed. */
export const phraseLimit = (words: number) => Math.max(4, Math.round(words / 300));
export function phraseCount(html: string, phrase: string): number {
  const p = phrase.trim().toLowerCase();
  if (p.split(/\s+/).length < 2) return 0; // single words repeat naturally
  return text(noScript(html)).toLowerCase().split(p).length - 1;
}

export function editorialIssues(a: { title: string; html: string }, o: { keyword?: string; domain?: string } = {}): EditorialIssue[] {
  const out: EditorialIssue[] = [];
  const add = (id: string, label: string, detail: string, critical = true) => out.push({ id, label, detail, critical });
  const html = noScript(a.html), main = core(html), words = text(html).split(/\s+/).length;

  // 1. Keyword stuffing: Google lists it as spam.
  if (o.keyword) {
    const n = phraseCount(html, o.keyword), max = phraseLimit(words);
    if (n > max) add("stuffing", "Search phrase repeated too often", `"${o.keyword}" appears ${n} times. Keep it to ${max} or fewer and say it the way a person would.`);
  }

  // 2. "17 Things" must contain 17 things. Counts list items and H3s, which is generous.
  const promise = text(a.title).match(/^(?:the\s+)?(\d{1,2})\s+(?!minutes?\b|hours?\b|days?\b|weeks?\b|months?\b|years?\b|percent\b)[a-z]/i);
  if (promise) {
    const items = (main.match(/<li[\s>]/gi) ?? []).length + (main.match(/<h3[\s>]/gi) ?? []).length;
    if (Number(promise[1]) >= 3 && items < Number(promise[1])) add("count", "Title promises more than the article has", `The title says ${promise[1]}. The article lists about ${items}.`);
  }

  // 3. Paragraphs that stop mid-sentence.
  for (const m of main.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const t = text(m[1]);
    if (t.split(" ").length > 8 && /([,;(]|\b(and|or|but|the|a|of|to|with))$/i.test(t)) { add("cutoff", "A paragraph stops mid-sentence", `"...${t.slice(-70)}"`); break; }
  }

  // 4. "Our guide to X" with no link: a leftover from a post that was removed.
  for (const m of main.matchAll(/<(p|li)[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const hit = m[2].split(/(?<=[.!?])\s+/).find((s) => /\bour (?:[\w-]+ ){0,4}(guide|breakdown|plan|article|post|checklist|walkthrough)\b/i.test(text(s)) && !/<a\s/i.test(s));
    if (hit) { add("ghost-link", "Points to one of your own articles without a link", `"${text(hit).slice(0, 110)}"`); break; }
  }

  // 5. A home page is not a source: the reader cannot check the claim.
  const bare: string[] = [];
  let external = 0;
  for (const m of html.matchAll(/<a\s[^>]*href=["'](https?:\/\/[^"']+)["']/gi)) {
    let u: URL; try { u = new URL(m[1]); } catch { continue; }
    if (o.domain && u.hostname.endsWith(o.domain.replace(/^www\./, ""))) continue;
    external++;
    if (u.pathname === "/" && !u.search) bare.push(u.hostname.replace(/^www\./, ""));
  }
  if (bare.length) add("bare-source", "Links to a home page instead of the actual source", `${[...new Set(bare)].join(", ")}. Link the exact page that supports the claim, or cut the claim.`);
  if (external === 0) add("no-source", "No outside sources", "Health and money stories need at least one. For a personal story it is fine, but say so on your About page.", needsCare(`${a.title} ${o.keyword ?? ""}`));

  // 6. Printed doubts about its own research.
  const doubt = text(html).match(/[^.!?]*\b(?:I|we) have(?: not|n't) (?:checked|verified|confirmed|read)\b[^.!?]*[.!?]/i);
  if (doubt) add("unchecked", "Says its own facts were not checked", `"${doubt[0].trim().slice(0, 130)}". Check it or cut it.`);

  // 7. Overclaims, mostly in health copy.
  const over = text(html).match(/\b(completely safe|completely offload\w*|exact same (?:\w+ )?support|directly prevents|proven pain|gold[- ]standard|causes immediate|delivers optimal|scientifically proven)\b/i);
  if (over) add("overclaim", "Claim is stronger than the evidence", `"${over[0]}". Soften it or quote the source.`);

  // 8. Machine tics: shown, not blocking.
  for (const t of ["nervous system", "rather than", "stimulus", "genuine"]) {
    const n = text(html).toLowerCase().split(t).length - 1;
    if (n >= 6) add(`tic-${t.replace(/\s/g, "-")}`, "Repeated stock wording", `"${t}" appears ${n} times.`, false);
  }
  return out;
}
