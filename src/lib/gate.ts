// Hard approval gate. Pure functions (no network, no DOM) so the server can enforce it
// when an article is approved and again right before it is published.
// Critical issues block approval and publishing. Polish issues are shown but do not block.
import { checkSeo, HARD_CHECKS, plain } from "./seoCheck";
import { getTake } from "./take";
import { editorialIssues } from "./editorial";

export interface GateIssue { id: string; label: string; detail: string }
export interface GateResult { ok: boolean; critical: GateIssue[]; polish: GateIssue[] }
export interface GateInput { title: string; slug: string; metaDesc: string; html: string; seoTitle?: string | null }
export interface GateOptions { keyword?: string; domain?: string; facts?: string[] }

/** Machine and prompt leftovers: ===EOF===, ===BODY===, TODO, lorem ipsum, [INSERT ...], {{ }}, IMG: placeholders, "as an AI". */
const MARKER = /={3,}[A-Z0-9_ ]{2,24}={3,}|\bTODO\b|lorem ipsum|\[(?:INSERT|PLACEHOLDER|TBD|YOUR)[^\]]*\]|\{\{[^}]*\}\}|<!--\s*IMG:|\bas an ai (?:language )?model\b|\bPLACEHOLDER\b/i;

export function scanMarkers(text: string): string[] {
  const out: string[] = [];
  const re = new RegExp(MARKER.source, "gi");
  for (const m of text.matchAll(re)) out.push(m[0].slice(0, 40));
  return out;
}

/** Em dashes anywhere, and en dashes used as punctuation (spaced), not number ranges like 5-10. */
export function scanDashes(text: string): number {
  return (text.match(/\u2014/g) ?? []).length + (text.match(/\s\u2013\s/g) ?? []).length;
}

const CREDIT = /\((?:image|photo) by|\bpixabay\b|\bpexels\b|\bunsplash\b|\bwikimedia\b|\bphoto by\b|\badobe stock\b/i;

/** Every image needs a real sentence of alt text: present, 15+ characters, no credit, not just the title. */
export function altProblems(html: string, title: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const alt = (m[0].match(/\balt=["']([^"']*)["']/i) ?? [])[1];
    if (alt === undefined || alt.trim() === "") out.push("an image has no alt text");
    else if (alt.trim().length < 15) out.push(`alt text too short: "${alt.trim()}"`);
    else if (CREDIT.test(alt)) out.push(`alt text contains a credit: "${alt.slice(0, 50)}"`);
    else if (title && alt.trim().toLowerCase() === title.trim().toLowerCase()) out.push("alt text is just the title");
  }
  return out;
}

export function runGate(a: GateInput, o: GateOptions = {}): GateResult {
  const critical: GateIssue[] = [];
  const polish: GateIssue[] = [];
  const fields: [string, string][] = [["body", a.html], ["title", a.title], ["description", a.metaDesc], ["search title", a.seoTitle ?? ""]];

  for (const [name, text] of fields) {
    const hits = scanMarkers(text);
    if (hits.length) critical.push({ id: "markers", label: "Leftover machine or placeholder text", detail: `In the ${name}: ${hits.slice(0, 3).join(", ")}` });
    const dashes = scanDashes(text);
    if (dashes) critical.push({ id: "dashes", label: "Em or en dashes", detail: `${dashes} in the ${name}. Use commas or full stops.` });
  }

  const alts = altProblems(a.html, a.title);
  if (alts.length) critical.push({ id: "alt", label: "Image alt text", detail: alts.slice(0, 3).join("; ") });

  const qa = checkSeo({ keyword: o.keyword || a.title, title: a.title, slug: a.slug, metaDesc: a.metaDesc, html: a.html, domain: o.domain, facts: o.facts ?? [] });
  for (const c of qa.checks) {
    if (c.ok) continue;
    if (HARD_CHECKS.has(c.id)) critical.push({ id: c.id, label: c.label, detail: c.detail });
    else if (c.weight >= 2) polish.push({ id: c.id, label: c.label, detail: c.detail });
  }
  if (/^\s*discover\b/i.test(a.metaDesc)) polish.push({ id: "meta-discover", label: "Description starts with 'Discover'", detail: "Write a plain, specific description." });
  if (plain(a.html).split(/\s+/).length < 500) polish.push({ id: "thin", label: "Under 500 words", detail: "Thin pages are the pattern that gets sites rejected." });

  for (const e of editorialIssues({ title: a.title, html: a.html }, { keyword: o.keyword, domain: o.domain })) (e.critical ? critical : polish).push({ id: e.id, label: e.label, detail: e.detail });

  const take = getTake(a.html);
  if (take.length < 40 && !critical.some((c) => c.id === "take")) critical.push({ id: "take", label: "Your real take", detail: "No take attached." });
  return { ok: critical.length === 0, critical, polish };
}

export const gateSummary = (g: GateResult) => g.critical.map((c) => `${c.label} (${c.detail})`).join("; ");
