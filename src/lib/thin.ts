// Thin content finder: published posts that are too short to count as real articles.
import { db, must } from "./db";
import { WP } from "./wordpress";
import type { Site } from "./types";

export const THIN_WORDS = 800;

export async function findThinPosts(site: Site, queue = false) {
  const posts = await new WP(site).listWithWordCounts();
  const thin = posts.filter((p) => p.words < THIN_WORDS).sort((a, b) => a.words - b.words);
  let queued = 0;
  if (queue && thin.length) {
    const open = (must(await db().from("articles").select("wp_post_id").eq("site_id", site.id).eq("kind", "refresh").in("status", ["queued", "pending_review", "approved"])) as { wp_post_id: number }[]).map((a) => a.wp_post_id);
    for (const p of thin) {
      if (open.includes(p.id)) continue;
      must(await db().from("articles").insert({ site_id: site.id, kind: "refresh", title: p.title, wp_post_id: p.id, status: "queued", notes: `Thin post (${p.words} words). Rewrite as a full article.` }).select("id"));
      queued++;
    }
  }
  return { total: posts.length, thin: thin.length, thinShare: posts.length ? Math.round((thin.length / posts.length) * 100) : 0, queued, posts: thin.slice(0, 25).map((p) => ({ title: p.title, words: p.words, link: p.link })) };
}
