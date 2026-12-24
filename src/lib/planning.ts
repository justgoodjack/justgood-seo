// Planning helpers: group topics that are the same idea, and spread posts across the blog's columns.
import { db } from "./db";
import { embedMany, generate, parseJson } from "./gemini";
import { MIN_PRIORITY } from "./priority";
import type { Keyword, Site } from "./types";

export const DEFAULT_COLUMNS = ["Travel", "Health", "Tech", "Advice"];

export const cosine = (a: number[], b: number[]) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return d / (Math.sqrt(x * y) || 1); };

/**
 * Pure. Walk items in order (best first). Keep an item unless it is within `threshold` of one already kept
 * or of a `blockers` vector (what the blog already has). Returns kept indexes and, for each dropped one, what it repeats.
 */
export function groupBySimilarity(vectors: number[][], blockers: number[][], threshold = 0.82): { kept: number[]; dropped: { index: number; of: number | "existing" }[] } {
  const kept: number[] = []; const dropped: { index: number; of: number | "existing" }[] = [];
  for (let i = 0; i < vectors.length; i++) {
    if (blockers.some((b) => cosine(vectors[i], b) >= threshold)) { dropped.push({ index: i, of: "existing" }); continue; }
    const hit = kept.find((k) => cosine(vectors[i], vectors[k]) >= threshold);
    if (hit !== undefined) dropped.push({ index: i, of: hit }); else kept.push(i);
  }
  return { kept, dropped };
}

/** Texts for what is already planned or written: article titles and scheduled/finished topics. */
async function existingTexts(site: Site): Promise<string[]> {
  const arts = ((await db().from("articles").select("title,meta_desc").eq("site_id", site.id).not("status", "in", "(rejected,failed)").limit(200)).data ?? []) as { title: string; meta_desc: string | null }[];
  const kws = ((await db().from("keywords").select("phrase").eq("site_id", site.id).in("status", ["drafted", "published"]).limit(300)).data ?? []) as { phrase: string }[];
  return [...arts.map((a) => a.title).filter(Boolean), ...kws.map((k) => k.phrase)];
}

/** Keep one topic per idea, and none that repeat what the blog already has. If embeddings are unavailable, returns the pool unchanged. */
export async function oneTopicPerIdea(site: Site, pool: Keyword[], also: string[] = []): Promise<{ pool: Keyword[]; dropped: { kw: Keyword; of: string }[] }> {
  if (pool.length < 2) return { pool, dropped: [] };
  try {
    const capped = pool.slice(0, 250);
    const have = [...(await existingTexts(site)), ...also];
    const vecs = await embedMany([...capped.map((k) => k.phrase), ...have]);
    const topicVecs = vecs.slice(0, capped.length), blockVecs = vecs.slice(capped.length);
    const { kept, dropped } = groupBySimilarity(topicVecs, blockVecs);
    return {
      pool: [...kept.map((i) => capped[i]), ...pool.slice(250)],
      dropped: dropped.map((d) => ({ kw: capped[d.index], of: d.of === "existing" ? "something already on your blog" : capped[d.of].phrase })),
    };
  } catch { return { pool, dropped: [] }; }
}

/** Persist the grouping: topics that repeat another idea are skipped, so the Topics list is clean too. */
export async function mergeSameIdeaTopics(site: Site) {
  const pool = ((await db().from("keywords").select("*").eq("site_id", site.id).eq("status", "new").gte("priority", MIN_PRIORITY).order("priority", { ascending: false }).order("trend_score", { ascending: false }).limit(250)).data ?? []) as Keyword[];
  const { dropped } = await oneTopicPerIdea(site, pool);
  if (dropped.length) await db().from("keywords").update({ status: "skipped" }).in("id", dropped.map((d) => d.kw.id));
  return { checked: pool.length, merged: dropped.length, examples: dropped.slice(0, 5).map((d) => `${d.kw.phrase} (same idea as: ${d.of})`) };
}

// ---- columns ----
export const columnNames = (site: Site) => (site.columns?.length ? site.columns.map((c) => c.name) : DEFAULT_COLUMNS);
export function columnLookup(site: Site): (cluster: string | null) => string | null {
  const m = new Map<string, string>(columnNames(site).map((n) => [n.toLowerCase(), n])); // a cluster may already be a column name
  for (const c of site.columns ?? []) for (const cl of c.clusters) m.set(cl.toLowerCase(), c.name);
  return (cluster) => (cluster ? m.get(cluster.toLowerCase()) ?? null : null);
}

/** Sort every topic cluster into one of the blog's columns (one cheap AI call). Saves the mapping on the site. */
export async function sortClustersIntoColumns(site: Site): Promise<{ columns: { name: string; clusters: string[] }[]; unsorted: number }> {
  const rows = ((await db().from("keywords").select("cluster").eq("site_id", site.id).in("status", ["new", "scheduled", "drafted", "published"]).not("cluster", "is", null).limit(2000)).data ?? []) as { cluster: string }[];
  const clusters = [...new Set(rows.map((r) => r.cluster))];
  const names = columnNames(site);
  const mapping: Record<string, string> = {};
  for (let i = 0; i < clusters.length; i += 60) {
    const part = clusters.slice(i, i + 60);
    const prompt = `A blog about: ${site.niche || site.name}. Its columns are: ${names.join(", ")}.
Put each topic cluster into exactly one column (the best fit; if none fit, use "Advice" if it is a column, otherwise the closest one). Return JSON only: {"cluster name": "Column name", ...}
Clusters:\n${part.map((c) => `- ${c}`).join("\n")}`;
    try { Object.assign(mapping, parseJson<Record<string, string>>((await generate({ prompt, json: true, temperature: 0.1 })).text)); } catch { /* leave unsorted */ }
  }
  const columns = names.map((n) => ({ name: n, clusters: clusters.filter((c) => mapping[c]?.toLowerCase() === n.toLowerCase()) }));
  await db().from("sites").update({ columns }).eq("id", site.id);
  return { columns, unsorted: clusters.filter((c) => !names.some((n) => mapping[c]?.toLowerCase() === n.toLowerCase())).length };
}
