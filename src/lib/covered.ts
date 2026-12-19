// "Have we already written about this?" Checks a topic against the live blog, the link index and this tool's own articles.
import { db } from "./db";
import { WP } from "./wordpress";
import { tokens } from "./similarity";
import { relatedLinks } from "./linker";
import { embed } from "./gemini";
import type { Site } from "./types";

export interface Covered { title: string; source: "live site" | "this tool"; keywordId?: string | null }

/** Pure: does a topic phrase say the same thing as an existing post title? Strict enough that "cheap flights" does not swallow every flight post. */
export function matchesTitle(phrase: string, title: string): boolean {
  const a = tokens(phrase), b = tokens(title);
  if (!a.size || !b.size) return false;
  let inter = 0; for (const t of a) if (b.has(t)) inter++;
  const jaccard = inter / (a.size + b.size - inter);
  return jaccard >= 0.5 || (a.size >= 3 && inter / a.size >= 0.85);
}

export async function loadCovered(site: Site): Promise<Covered[]> {
  const out: Covered[] = [];
  try { for (const p of await new WP(site).listPublished(3)) out.push({ title: p.title, source: "live site" }); } catch { /* site unreachable: use what we have */ }
  const idx = ((await db().from("internal_link_index").select("title").eq("site_id", site.id)).data ?? []) as { title: string }[];
  for (const r of idx) out.push({ title: r.title, source: "live site" });
  const arts = ((await db().from("articles").select("title,keyword_id,status").eq("site_id", site.id).not("status", "in", "(rejected,failed)")).data ?? []) as { title: string; keyword_id: string | null }[];
  for (const r of arts) if (r.title) out.push({ title: r.title, source: "this tool", keywordId: r.keyword_id });
  return out;
}

export function findCovered(phrase: string, list: Covered[], ownKeywordId?: string): Covered | null {
  return list.find((c) => c.keywordId !== ownKeywordId && matchesTitle(phrase, c.title)) ?? null;
}

/** Slower, meaning-based check (catches different wording). Only used right before writing. */
export async function semanticCovered(site: Site, phrase: string): Promise<string | null> {
  const hits = await relatedLinks(site.id, phrase, 1, null, { min: 0.85 }).catch(() => []);
  return hits[0]?.title ?? null;
}

/** Mark not-yet-written topics that the blog already covers as skipped. */
export async function markCoveredTopics(site: Site): Promise<{ checked: number; marked: number; examples: string[] }> {
  const list = await loadCovered(site);
  const kws = ((await db().from("keywords").select("id,phrase,status").eq("site_id", site.id).in("status", ["new", "scheduled"])).data ?? []) as { id: string; phrase: string; status: string }[];
  const hit = kws.map((k) => ({ k, c: findCovered(k.phrase, list, k.id) })).filter((x) => x.c);
  if (hit.length) await db().from("keywords").update({ status: "skipped", scheduled_date: null }).in("id", hit.map((x) => x.k.id));
  return { checked: kws.length, marked: hit.length, examples: hit.slice(0, 5).map((x) => `${x.k.phrase} (already: ${x.c!.title})`) };
}

export class DuplicateError extends Error { constructor(public existing: string, public score: number) { super(`DUPLICATE: too close to "${existing}"`); } }

const vecCache = new Map<string, number[]>();
async function vec(t: string) { const k = t.slice(0, 400); if (!vecCache.has(k)) vecCache.set(k, await embed(k)); return vecCache.get(k)!; }
const cos = (a: number[], b: number[]) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return d / (Math.sqrt(x * y) || 1); };

interface ArtRow { id: string; title: string; meta_desc: string | null; keyword_id: string | null }
/** Articles this tool has written (drafts included) that a new piece could repeat: same cluster first, plus the most recent ones. */
export async function neighbours(site: Site, cluster: string | null | undefined): Promise<ArtRow[]> {
  const arts = ((await db().from("articles").select("id,title,meta_desc,keyword_id,created_at").eq("site_id", site.id).not("status", "in", "(rejected,failed)").order("created_at", { ascending: false }).limit(150)).data ?? []) as ArtRow[];
  if (!cluster) return arts.slice(0, 25);
  const ks = ((await db().from("keywords").select("id").eq("site_id", site.id).eq("cluster", cluster)).data ?? []) as { id: string }[];
  const same = new Set(ks.map((k) => k.id));
  const pick = arts.filter((a) => a.keyword_id && same.has(a.keyword_id));
  const rest = arts.filter((a) => !pick.includes(a)).slice(0, 15);
  return [...pick, ...rest].slice(0, 40);
}

/** Meaning-based check against every draft and post this tool has written. Returns the closest repeat, if any. */
export async function similarExisting(site: Site, text: string, cluster: string | null | undefined, threshold = 0.8): Promise<{ title: string; score: number } | null> {
  try {
    const mine = await vec(text);
    let best: { title: string; score: number } | null = null;
    for (const a of await neighbours(site, cluster)) {
      const score = cos(mine, await vec(`${a.title}. ${a.meta_desc ?? ""}`));
      if (score >= threshold && (!best || score > best.score)) best = { title: a.title, score };
    }
    return best;
  } catch { return null; } // embeddings unavailable: do not block writing
}

/** A short "already on this blog" list the writer must not repeat. */
export async function alreadyWritten(site: Site, cluster: string | null | undefined): Promise<string> {
  const rows = await neighbours(site, cluster).catch(() => [] as ArtRow[]);
  return rows.length ? `ALREADY ON THIS BLOG (never repeat, rewrite or closely paraphrase any of these; if your topic overlaps, take a clearly different angle, audience or format):\n${rows.slice(0, 30).map((r) => `- ${r.title}`).join("\n")}\n` : "";
}

/** Find drafts and posts that say the same thing (for the cleanup report). Groups of 2 or more. */
export async function duplicateGroups(site: Site, threshold = 0.8): Promise<{ title: string; id: string; status: string }[][]> {
  const arts = ((await db().from("articles").select("id,title,meta_desc,status,created_at").eq("site_id", site.id).not("status", "in", "(rejected,failed)").order("created_at", { ascending: true }).limit(120)).data ?? []) as unknown as (ArtRow & { status: string })[];
  const vs = [] as number[][]; for (const a of arts) vs.push(await vec(`${a.title}. ${a.meta_desc ?? ""}`));
  const seen = new Set<number>(); const groups: { title: string; id: string; status: string }[][] = [];
  for (let i = 0; i < arts.length; i++) {
    if (seen.has(i)) continue;
    const g = [i]; for (let j = i + 1; j < arts.length; j++) if (!seen.has(j) && cos(vs[i], vs[j]) >= threshold) g.push(j);
    if (g.length > 1) { g.forEach((k) => seen.add(k)); groups.push(g.map((k) => ({ title: arts[k].title, id: arts[k].id, status: arts[k].status }))); }
  }
  return groups;
}
