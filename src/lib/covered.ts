// "Have we already written about this?" Checks a topic against the live blog, the link index and this tool's own articles.
import { db } from "./db";
import { WP } from "./wordpress";
import { tokens } from "./similarity";
import { relatedLinks } from "./linker";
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
