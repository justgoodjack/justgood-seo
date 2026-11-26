import { WP } from "./wordpress";
import { generate, parseJson } from "./gemini";
import type { Site } from "./types";

export interface CatInfo { id: number; name: string; slug: string; parent: number; description: string; count: number; path: string; examples: string[] }
export interface Suggestion { id: number; name: string; reason: string }

const cache = new Map<string, { at: number; cats: CatInfo[] }>();
const TTL = 10 * 60 * 1000;

/** The blog's categories with a readable path ("Parent > Child") and a few example posts for each. */
export async function loadCategories(site: Pick<Site, "id" | "wp_url" | "wp_user" | "wp_app_pass_enc" | "seo_plugin">, opts: { examples?: boolean; fresh?: boolean } = {}): Promise<CatInfo[]> {
  const key = `${site.id}:${opts.examples ? "x" : "n"}`;
  const hit = cache.get(key);
  if (hit && !opts.fresh && Date.now() - hit.at < TTL) return hit.cats;
  const wp = new WP(site);
  const raw = await wp.listCategories();
  const byId = new Map(raw.map((c) => [c.id, c]));
  const pathOf = (c: { name: string; parent: number }): string => {
    const parts = [c.name]; let p = byId.get(c.parent); let guard = 0;
    while (p && guard++ < 5) { parts.unshift(p.name); p = byId.get(p.parent); }
    return parts.join(" > ");
  };
  const cats: CatInfo[] = [];
  for (const c of raw) {
    const examples = opts.examples && c.count > 0 && c.slug !== "uncategorized" ? await wp.sampleTitles(c.id, 3) : [];
    cats.push({ ...c, path: pathOf(c), examples });
  }
  cats.sort((a, b) => a.path.localeCompare(b.path));
  cache.set(key, { at: Date.now(), cats });
  return cats;
}

export interface ArticleInfo { title: string; keyword?: string; cluster?: string | null; metaDesc?: string; opening?: string }

/**
 * Pick the single best category for an article. Returns null when there is nothing to choose from
 * or the AI cannot decide. Never returns an id that is not a real category on the blog.
 */
export async function suggestCategory(
  site: Pick<Site, "id" | "wp_url" | "wp_user" | "wp_app_pass_enc" | "seo_plugin" | "niche">,
  art: ArticleInfo,
  deps: { ask?: typeof generate; cats?: CatInfo[] } = {},
): Promise<Suggestion | null> {
  const all = deps.cats ?? (await loadCategories(site, { examples: true }));
  const cand = all.filter((c) => c.slug !== "uncategorized");
  if (cand.length === 0) return null;
  if (cand.length === 1) return { id: cand[0].id, name: cand[0].path, reason: "The only category on this blog" };

  const list = cand.map((c) => `- id ${c.id}: ${c.path}${c.description ? `. ${c.description}` : ""}${c.examples.length ? `. Recent posts: ${c.examples.map((e) => `"${e}"`).join(", ")}` : ""}`).join("\n");
  const prompt = `This blog only shows a post on the site if it is in the right category, so choose carefully.
Blog niche: ${site.niche || "general"}

Categories:
${list}

Article:
- Title: ${art.title}
${art.keyword ? `- Target keyword: ${art.keyword}\n` : ""}${art.cluster ? `- Topic cluster: ${art.cluster}\n` : ""}${art.metaDesc ? `- Summary: ${art.metaDesc}\n` : ""}${art.opening ? `- Opening: ${art.opening.slice(0, 500)}\n` : ""}
Choose the ONE category that best fits. Use only an id from the list. Prefer the most specific category that clearly fits, and use the recent posts as a guide to what belongs where.
Return JSON only: {"category_id": <number>, "reason": "<one short sentence>"}`;

  try {
    const r = await (deps.ask ?? generate)({ prompt, json: true, temperature: 0.1 });
    const out = parseJson<{ category_id?: number | string; reason?: string }>(r.text);
    const id = Number(out.category_id);
    const hit = cand.find((c) => c.id === id);
    return hit ? { id: hit.id, name: hit.path, reason: String(out.reason ?? "").slice(0, 200) } : null;
  } catch {
    return null;
  }
}
