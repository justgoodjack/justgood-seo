import { db, must, logJob } from "./db";
import { runGate, gateSummary } from "./gate";
import { mergeProvenance } from "./provenance";
import { getTake } from "./take";
import { todayUTC } from "./config";
import { composeArticle } from "./compose";
import { research, type Opener } from "./sources";
import { answered, progress, type Photo } from "./material";
import { loadMaterial, MIGRATION, saveFacts } from "./interview";
import { fallbackReason, writerName } from "./ai";
import { cleanDays, nextSlot } from "./queue";
import { needsCare } from "./care";
import { findStockPhoto, generateImage } from "./media";
import { withSchema } from "./writer";
import { indexPost, relatedLinks } from "./linker";
import { strip, WP } from "./wordpress";
import { loadCategories, suggestCategory } from "./categories";
import { fitSeoTitle } from "./titles";
import { valueNote, VALUE_MIN } from "./value";
import { readShape } from "./shapes";
import { alreadyWritten, similarExisting, DuplicateError } from "./covered";
import { generate } from "./gemini";
import type { Article, Keyword, Site } from "./types";

async function loadSite(id: string): Promise<Site> {
  return must(await db().from("sites").select("*").eq("id", id).single()) as Site;
}

/** Turn a topic into a text-free visual scene description for the image model (never pass titles to it). */
export async function visualPrompt(site: Site, topic: string): Promise<string> {
  try {
    const r = await generate({
      prompt: `Write ONE sentence (max 40 words) describing a photograph that would illustrate a blog article about "${topic}" for a ${site.niche || "general"} blog. Style: ${site.image_style}. Describe only visible subjects, setting, light and mood. The scene must contain NO writing of any kind: no signs, placards, posters, books, screens, labels. Do not mention the article title. Output only the sentence.`,
      temperature: 0.6,
    });
    return r.text.trim().replace(/^["']|["']$/g, "");
  } catch {
    return `${site.niche || "editorial"} concept photograph, ${site.image_style}`;
  }
}

/** Gemini turns a topic into concrete, photographable stock-search queries (stock sites match words, not meaning). */
export async function stockQueries(site: Site, topic: string, context = ""): Promise<string[]> {
  try {
    const r = await generate({
      json: true,
      temperature: 0.4,
      prompt: `Blog niche: ${site.niche || "general"}. Article topic: "${topic}".${context ? `\nArticle opening: ${context.slice(0, 500)}` : ""}
Give 3 stock photo search queries (1 to 3 words each) for a hero photo that clearly illustrates what this article is actually about. Rules: use concrete, visible subjects (people doing something, places, objects), never abstract concepts. Avoid ambiguous words that match unrelated photos (for example "social" returns phones and social media icons). Order from most specific to most general. Return a JSON array of 3 strings only.`,
    });
    const q = (JSON.parse(r.text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim()) as string[]).filter((x) => typeof x === "string" && x.trim());
    return q.slice(0, 3);
  } catch {
    return [];
  }
}

/** Featured image: Cloudflare AI first, Pexels stock photo as fallback. Uploaded to the WP media library. */
export async function attachImage(site: Site, title: string, imagePrompt: string, slug: string, stockQuery?: string, mode: "auto" | "ai" | "stock" = "auto", exclude: string[] = [], context = ""): Promise<{ id: number; url: string; source: string; stockId?: string } | null> {
  const wp = new WP(site);
  if (mode !== "stock") try {
    const ai = await generateImage(imagePrompt || (await visualPrompt(site, title)));
    if (ai) {
      const up = await wp.uploadMedia(ai, `${slug}.png`, "image/png", title);
      return { ...up, source: "ai" };
    }
  } catch { /* fall through to stock */ }
  if (mode !== "ai") try {
    const manual = mode === "stock" && stockQuery && stockQuery !== title;
    const queries = manual ? [stockQuery!] : [...(await stockQueries(site, stockQuery ?? title, context)), site.niche];
    const stock = await findStockPhoto(queries, exclude);
    if (stock) {
      const up = await wp.uploadMedia(stock.bytes, `${slug}.jpg`, "image/jpeg", title);
      return { ...up, source: "stock", stockId: stock.stockId };
    }
  } catch { /* no image */ }
  return null;
}

/** Remember an article's category. Never throws: the column may not exist until migration 0003 is run. */
export async function saveCategory(articleId: string, id: number | null, name: string | null): Promise<boolean> {
  const { error } = await db().from("articles").update({ category_id: id, category_name: name }).eq("id", articleId);
  return !error;
}

/** Put the author's own photos into the text, each with its caption as the description. */
export function placePhotos(html: string, photos: Photo[]): string {
  let out = html;
  photos.slice(0, 4).forEach((p, i) => {
    const alt = (p.caption || "Photo from my own trip or workspace").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    const fig = `\n<figure class="wp-block-image"><img src="${p.url}" alt="${alt}" loading="lazy" />${p.caption ? `<figcaption>${alt}</figcaption>` : ""}</figure>\n`;
    const heads = [...out.matchAll(/<h2[^>]*>(?!Sources)[\s\S]*?<\/h2>\s*<p[\s\S]*?<\/p>/gi)];
    const at = heads[Math.min(i, heads.length - 1)];
    out = at ? out.slice(0, at.index! + at[0].length) + fig + out.slice(at.index! + at[0].length) : out + fig;
  });
  return out;
}

export interface WriteDeps { open?: Opener; image?: typeof attachImage }

/** Interview, then checked facts, then the article. Used for new topics and for rewrites of live posts. */
export async function writeFromMaterial(site: Site, job: { kw?: Keyword; refresh?: Article }, deps: WriteDeps = {}): Promise<string> {
  const { kw, refresh } = job;
  const kind = kw ? "topic" as const : "rewrite" as const, id = (kw ?? refresh)!.id;
  let m = await loadMaterial(kind, id, site.id);
  if (!progress(m).ready) throw new Error("Not enough answers yet. Finish the interview first.");
  const current = refresh?.wp_post_id ? await new WP(site).getPostRaw(refresh.wp_post_id) : null;
  const topic = kw?.phrase ?? strip(current!.title.raw);

  // Research is saved as soon as it is done, so a run that hits the time limit continues where it stopped.
  if (!m.facts?.length) {
    m = { ...m, facts: await research(topic, answered(m).map((x) => x.a.slice(0, 200)).join(" | ").slice(0, 900), site.domain, deps.open) };
    if (needsCare(topic) && (m.facts ?? []).length < 2) throw new Error(`Not enough trustworthy sources could be confirmed for a health or money topic (${topic}). Your answers are safe. It is tried again on the next run.`);
    await saveFacts(kind, id, site.id, m);
  }
  const links = await relatedLinks(site.id, topic, 3, refresh?.wp_post_id ?? null, { min: site.min_link_similarity ?? 0.6, excludes: site.link_excludes }).catch(() => []);
  const recent = ((await db().from("articles").select("html_body").eq("site_id", site.id).neq("html_body", "").order("created_at", { ascending: false }).limit(4)).data ?? []) as { html_body: string }[];
  const draft = await composeArticle({
    site, topic, material: m, links, already: await alreadyWritten(site, kw?.cluster), recentShapes: recent.map((r) => readShape(r.html_body ?? "")),
    existing: current ? strip(current.content.raw) : undefined,
    guard: kw ? async (p) => {
      const hit = await similarExisting(site, `${p.title}. ${p.meta_description} ${p.sections.map((x) => x.h2).join("; ")}`, kw.cluster);
      if (hit) throw new DuplicateError(hit.title, hit.score);
    } : undefined,
  });

  const mine = m.photos ?? [];
  let featured: { id: number; url: string } | null = mine[0] ?? null;
  if (mine.length > 1) draft.html = placePhotos(draft.html, mine.slice(1));
  if (!featured && !refresh) {
    const img = deps.image ?? attachImage;
    featured = (await img(site, draft.title, draft.imagePrompt, draft.slug, undefined, "stock").catch(() => null)) ?? (await img(site, draft.title, draft.imagePrompt, draft.slug, undefined, "ai").catch(() => null));
  }

  const attention = [...draft.attention];
  if (!(m.facts ?? []).length) attention.push("No outside source could be confirmed");
  if (draft.value && draft.value.score < VALUE_MIN) attention.push(`Low value score ${draft.value.score}/10`);
  if (!mine.length) attention.push("No photo of your own yet");
  if (fallbackReason()) attention.push(fallbackReason());
  const row = {
    title: draft.title, html_body: draft.html, meta_desc: draft.metaDesc, faq_jsonld: null, status: "pending_review", sources: draft.sources.slice(0, 15),
    notes: [draft.value ? valueNote(draft.value) : "", attention.length ? `Needs attention: ${attention.slice(0, 6).join("; ")}.` : ""].filter(Boolean).join(" ").slice(0, 1500) || null,
    ...(featured ? { featured_img_url: featured.url, featured_media_id: featured.id } : {}),
  };
  let articleId = refresh?.id ?? "";
  if (refresh) {
    must(await db().from("articles").update({ ...row, slug: current!.slug ?? refresh.slug, publish_date: null }).eq("id", refresh.id).select("id"));
  } else {
    articleId = (must(await db().from("articles").insert({ ...row, site_id: site.id, keyword_id: kw!.id, kind: "new", slug: draft.slug, publish_date: null }).select("id").single()) as { id: string }).id;
    await db().from("keywords").update({ status: "drafted" }).eq("id", kw!.id);
    const cat = await suggestCategory(site, { title: draft.title, keyword: topic, cluster: kw!.cluster, metaDesc: draft.metaDesc, opening: strip(draft.html) }).catch(() => null);
    if (cat) await saveCategory(articleId, cat.id, cat.name);
  }
  await db().from("articles").update({ seo_title: draft.seoTitle }).eq("id", articleId);
  await mergeProvenance(articleId, { created_at: new Date().toISOString(), keyword: topic, kind: refresh ? "refresh" : "new", model: fallbackReason() ? "Gemini (Claude unavailable)" : writerName(), sources_count: draft.sources.length, value_score: draft.value?.score ?? null, take: getTake(draft.html), take_chars: getTake(draft.html).length, answers: answered(m).length, answer_words: progress(m).words, facts_checked: (m.facts ?? []).length, own_photos: mine.length });
  return articleId;
}

/** Push one approved article to WordPress and index it for internal linking. */
/** Remember how the SEO fields went at publish. Never throws: the column may not exist until migration 0004 is run. */
async function saveSeoStatus(id: string, status: "saved" | "failed" | "unknown") {
  await db().from("articles").update({ seo_meta_status: status }).eq("id", id);
}

export async function publishArticle(site: Site, art: Article): Promise<{ id: number; link: string; dropped: string[]; seoSaved: boolean | null }> {
  const wp = new WP(site);
  // The focus keyword is the topic this article was written for. Refreshes keep whatever the post already has.
  let focusKeyword: string | null = null;
  if (art.keyword_id) focusKeyword = ((await db().from("keywords").select("phrase").eq("id", art.keyword_id).maybeSingle()).data as { phrase: string } | null)?.phrase ?? null;
  // The category matters: on blogs that only show posts inside their categories, the wrong one hides the post.
  // Updating a live post leaves its categories alone unless one was explicitly chosen.
  let categoryId: number | null = art.category_id ?? null;
  if (!categoryId && !art.wp_post_id) {
    const cat = await suggestCategory(site, { title: art.title, metaDesc: art.meta_desc, opening: strip(art.html_body) }).catch(() => null);
    if (cat) { categoryId = cat.id; await saveCategory(art.id, cat.id, cat.name); }
    else categoryId = site.default_category_id;
    if (!categoryId) {
      const cats = await loadCategories(site).catch(() => []);
      if (cats.some((c) => c.slug !== "uncategorized")) throw new Error("No category chosen. This blog's posts need a category to show up. Pick one on the article, or set a fallback category in Settings.");
    }
  }
  const res = await wp.publish({
    postId: art.wp_post_id,
    title: art.title,
    slug: art.slug,
    html: withSchema(art.html_body, art.faq_jsonld),
    excerpt: art.meta_desc,
    mediaId: art.featured_media_id,
    mediaUrl: art.featured_img_url,
    categoryId,
    focusKeyword,
    seoTitle: art.seo_title || fitSeoTitle(art.title, site.title_suffix ?? ""),
  });
  await saveSeoStatus(art.id, res.seoSaved === true ? "saved" : res.seoSaved === false ? "failed" : "unknown");
  must(
    await db().from("articles").update({ status: "published", wp_post_id: res.id, wp_link: res.link, published_at: new Date().toISOString(), notes: [res.dropped.length ? `Published, but WordPress crashed while saving it, so we left out: ${res.dropped.join("; ")}. A WordPress plugin is rejecting that part.` : "", res.seoSaved === false ? "WordPress did not store the SEO fields (title, description and focus keyword), so the SEO plugin will show the keyword as not set. Fix it once in Settings, SEO connection." : ""].filter(Boolean).join(" ") || null }).eq("id", art.id).select("id"),
  );
  if (art.keyword_id) await db().from("keywords").update({ status: "published" }).eq("id", art.keyword_id);
  await indexPost(site.id, { id: res.id, link: res.link, title: art.title, summary: art.meta_desc }).catch(() => undefined);
  return res;
}

/**
 * Writes articles for finished interviews, oldest first. Topics without answers are never written.
 * Starts a new one only while there is time to finish it (Vercel's free plan stops a run at 300 seconds).
 */
export async function runGeneration(opts: { siteId?: string; startBeforeMs?: number; maxItems?: number; only?: string } = {}) {
  const started = Date.now(), startBefore = opts.startBeforeMs ?? 90_000, maxItems = opts.maxItems ?? 3;
  const out: string[] = [];
  const sitesQ = db().from("sites").select("*");
  const sites = must(opts.siteId ? await sitesQ.eq("id", opts.siteId) : await sitesQ) as Site[];
  let done = 0;
  for (const site of sites) {
    const kws = await db().from("keywords").select("*").eq("site_id", site.id).in("status", ["new", "scheduled"]).eq("material->>ready", "true").order("created_at").limit(10);
    const refs = await db().from("articles").select("*").eq("site_id", site.id).eq("status", "queued").eq("kind", "refresh").eq("material->>ready", "true").order("created_at").limit(10);
    if (kws.error || refs.error) { await logJob("generate", site.id, false, MIGRATION); out.push(`ERROR:${site.name}:${MIGRATION}`); continue; }
    const jobs = [...(refs.data as Article[]).map((refresh) => ({ refresh, kw: undefined })), ...(kws.data as Keyword[]).map((kw) => ({ kw, refresh: undefined }))].filter((j) => !opts.only || (j.kw ?? j.refresh)!.id === opts.only);
    if (!jobs.length) { await logJob("generate", site.id, true, "Nothing to write: no finished interview is waiting."); out.push(`idle:${site.name}:No finished interview is waiting. Answer a few questions first.`); continue; }
    for (const job of jobs) {
      if (done >= maxItems || Date.now() - started > startBefore) { out.push(`later:${site.name}:${jobs.length - jobs.indexOf(job)} finished interview(s) left for the next run`); break; }
      const name = job.kw?.phrase ?? job.refresh!.title;
      try {
        await writeFromMaterial(site, job);
        out.push(`${job.kw ? "draft" : "refresh"}:${site.name}:${name}`);
        await logJob("generate", site.id, true, `Wrote: ${name}`);
      } catch (e) {
        if (e instanceof DuplicateError && job.kw) {
          await db().from("keywords").update({ status: "skipped", scheduled_date: null }).eq("id", job.kw.id);
          out.push(`skipped:${site.name}:${name} (would repeat "${e.existing}")`);
          await logJob("generate", site.id, true, `Skipped ${name}: too close to "${e.existing}". Your answers are kept.`);
        } else {
          const msg = (e as Error).message;
          out.push(`ERROR:${site.name}:${msg.slice(0, 160)}`);
          await logJob("generate", site.id, false, `${name}: ${msg}`); // stays in the queue and is tried again on the next run
        }
      }
      done++;
    }
  }
  return out;
}

/** The approval gate for a stored article. Used by every way an article can go live. */
export async function gateArticle(site: Site, a: Article) {
  const kw = a.keyword_id ? ((await db().from("keywords").select("phrase").eq("id", a.keyword_id).maybeSingle()).data as { phrase: string } | null) : null;
  return runGate({ title: a.title, slug: a.slug, metaDesc: a.meta_desc, html: a.html_body, seoTitle: a.seo_title }, { keyword: kw?.phrase, domain: site.domain, facts: site.author_facts ?? [] });
}

/** Publish everything approved whose date has arrived. */
export async function runPublishing(opts: { siteId?: string; limit?: number } = {}) {
  const q = db().from("articles").select("*").eq("status", "approved").lte("publish_date", todayUTC()).order("publish_date").limit(opts.limit ?? 10);
  const arts = must(opts.siteId ? await q.eq("site_id", opts.siteId) : await q) as Article[];
  const siteCache = new Map<string, Site>();
  const out: string[] = [];
  if (!arts.length) {
    const sitesQ = db().from("sites").select("id,name");
    for (const s of must(opts.siteId ? await sitesQ.eq("id", opts.siteId) : await sitesQ) as { id: string; name: string }[]) await logJob("publish", s.id, true, "Nothing to publish: no approved article is due today.");
  }
  const newToday = new Set<string>();
  for (const s of new Set(arts.map((a) => a.site_id))) {
    const n = (await db().from("articles").select("id", { count: "exact", head: true }).eq("site_id", s).eq("kind", "new").eq("status", "published").gte("published_at", `${todayUTC()}T00:00:00Z`)).count ?? 0;
    if (n > 0) newToday.add(s);
  }
  for (const a of arts) {
    try {
      if (a.kind === "new" && newToday.has(a.site_id)) { // a backlog goes out one a day, never in a burst
        const held = ((await db().from("articles").select("publish_date").eq("site_id", a.site_id).eq("status", "approved").gt("publish_date", todayUTC())).data ?? []) as { publish_date: string }[];
        const days = (siteCache.get(a.site_id) ?? (await loadSite(a.site_id))).publish_days;
        const d = nextSlot(todayUTC(), cleanDays(days), held.map((h) => h.publish_date));
        await db().from("articles").update({ publish_date: d }).eq("id", a.id);
        out.push(`moved:${a.title}:${d}`);
        continue;
      }
      let site = siteCache.get(a.site_id);
      if (!site) siteCache.set(a.site_id, (site = await loadSite(a.site_id)));
      // Fail closed: re-run the gate right before publishing. Anything that fails goes back to review.
      const g = await gateArticle(site, a);
      if (!g.ok) {
        const why = `Sent back to review before publishing: ${gateSummary(g)}`;
        await db().from("articles").update({ status: "pending_review", notes: why.slice(0, 500) }).eq("id", a.id);
        await logJob("publish", site.id, false, why);
        out.push(`BLOCKED:${a.id}:${why.slice(0, 120)}`);
        continue;
      }
      const r = await publishArticle(site, a);
      await mergeProvenance(a.id, { published_at: new Date().toISOString(), wp_post_id: r.id, gate_recheck: "passed" });
      if (a.kind === "new") newToday.add(a.site_id);
      out.push(`published:${site.name}:${r.link}`);
      await logJob("publish", site.id, true, r.link);
    } catch (e) {
      const msg = (e as Error).message;
      out.push(`ERROR:${a.id}:${msg.slice(0, 120)}`);
      await db().from("articles").update({ status: "failed", notes: msg.slice(0, 500) }).eq("id", a.id);
      await logJob("publish", a.site_id, false, msg);
    }
  }
  return out;
}

export { loadSite, generate as _generate };

/** Delete an article from the tool. Optionally move the live WordPress post to the trash too. */
export async function deleteArticle(siteId: string, articleId: string, trashWp = false): Promise<{ trashed: boolean }> {
  const art = must(await db().from("articles").select("*").eq("id", articleId).eq("site_id", siteId).single()) as Article;
  let trashed = false;
  if (trashWp && art.wp_post_id && art.status === "published") {
    await new WP(await loadSite(siteId)).trashPost(art.wp_post_id);
    await db().from("internal_link_index").delete().eq("site_id", siteId).eq("wp_post_id", art.wp_post_id);
    trashed = true;
  }
  must(await db().from("articles").delete().eq("id", articleId).select("id"));
  // The topic goes back to the unscheduled pool instead of being rewritten automatically.
  if (art.keyword_id) await db().from("keywords").update({ status: "new", scheduled_date: null }).eq("id", art.keyword_id);
  return { trashed };
}
