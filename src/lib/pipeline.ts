import { db, must, logJob } from "./db";
import { runGate, gateSummary } from "./gate";
import { mergeProvenance, modelName } from "./provenance";
import { getTake } from "./take";
import { addDays, todayUTC } from "./config";
import { findStockPhoto, generateImage } from "./media";
import { faqJsonLd, withSchema, writeArticle } from "./writer";
import { indexPost, relatedLinks } from "./linker";
import { strip, WP } from "./wordpress";
import { loadCategories, suggestCategory } from "./categories";
import { enforceSeo } from "./seoFix";
import { fitSeoTitle } from "./titles";
import { reviseDraft } from "./revise";
import { valueCheck, improveValue, valueNote, VALUE_MIN } from "./value";
import { checkSeo, AUTOPILOT_HARD } from "./seoCheck";
import { readShape } from "./shapes";
import { loadCovered, findCovered, semanticCovered, alreadyWritten, similarExisting, DuplicateError, type Covered } from "./covered";
import { generate } from "./gemini";
import type { Article, Keyword, Site } from "./types";

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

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

/** Replace <!--IMG: description--> placeholders with real uploaded images. Unresolved ones are removed. */
export async function fillInlineImages(site: Site, html: string, title: string, slug: string, max = 2): Promise<string> {
  const re = /<!--\s*IMG:\s*([\s\S]*?)-->/g;
  const found = [...html.matchAll(re)].slice(0, max);
  let out = html;
  let n = 0;
  for (const m of found) {
    n++;
    const desc = m[1].trim().slice(0, 200);
    const img = await attachImage(site, desc, `${desc}, ${site.image_style}`, `${slug}-${n}`, `${desc} ${site.niche}`.trim()).catch(() => null);
    const fig = img ? `<figure class="wp-block-image"><img src="${img.url}" alt="${desc.replace(/"/g, "&quot;")}" loading="lazy" /></figure>` : "";
    out = out.replace(m[0], fig);
  }
  return out.replace(re, "");
}

/** Remember an article's category. Never throws: the column may not exist until migration 0003 is run. */
export async function saveCategory(articleId: string, id: number | null, name: string | null): Promise<boolean> {
  const { error } = await db().from("articles").update({ category_id: id, category_name: name }).eq("id", articleId);
  return !error;
}

/** Draft one new article for a scheduled keyword (+ featured image uploaded to WP media). */
export async function generateForKeyword(site: Site, kw: Keyword): Promise<string> {
  const links = await relatedLinks(site.id, kw.phrase, 3, null, { min: site.min_link_similarity ?? 0.6, excludes: site.link_excludes }).catch(() => []);
  const already = await alreadyWritten(site, kw.cluster);
  const recent = ((await db().from("articles").select("html_body").eq("site_id", site.id).eq("kind", "new").order("created_at", { ascending: false }).limit(4)).data ?? []) as { html_body: string }[];
  const draft = await writeArticle(site, kw.phrase, links, already, async (o) => {
    // After the outline and before any prose: stop if this is another version of something we already have.
    const hit = await similarExisting(site, `${o.title}. ${o.meta_description} ${o.sections.map((x) => x.h2).join("; ")}`, kw.cluster);
    if (hit) throw new DuplicateError(hit.title, hit.score);
  }, { recentShapes: recent.map((r) => readShape(r.html_body ?? "")) });

  // Automatic revise loop: grade the draft, fix only what failed, grade again (max 2 rounds).
  const rev = await reviseDraft({ title: draft.title, slug: draft.slug, metaDesc: draft.metaDesc, html: draft.html }, kw.phrase, site.domain, links.map((l) => l.url), site.author_facts ?? []).catch(() => null);
  if (rev) draft.html = rev.html;
  // Value check: would a reader learn something the top results do not already say? One targeted rewrite if not.
  let value = await valueCheck(kw.phrase, draft.html);
  if (value && value.score < VALUE_MIN && value.issues.length) {
    const better = await improveValue(kw.phrase, draft.html, value.issues);
    const again = better ? await valueCheck(kw.phrase, better) : null;
    if (better && again && again.score > value.score) { draft.html = better; value = again; }
  }
  const attention = (rev?.remaining ?? []).filter((c) => c.weight >= 3 && c.id !== "take").map((c) => c.label);
  if (value && value.score < VALUE_MIN) attention.push(`low value score ${value.score}/10`);
  draft.html = await fillInlineImages(site, draft.html, draft.title, draft.slug || slugify(kw.phrase));
  draft.html = enforceSeo({ title: draft.title, slug: draft.slug, metaDesc: draft.metaDesc, html: draft.html }, kw.phrase).html; // image text now exists, so make sure it carries the keyword
  const img = await attachImage(site, draft.title, draft.imagePrompt, draft.slug || slugify(kw.phrase));
  const mediaId = img?.id ?? null;
  const imgUrl = img?.url ?? null;

  // Autopilot only approves what is honest and valuable; anything else waits for a person.
  const finalQa = checkSeo({ keyword: kw.phrase, title: draft.title, slug: draft.slug, metaDesc: draft.metaDesc, html: draft.html, domain: site.domain, facts: site.author_facts ?? [] });
  const honest = !finalQa.checks.some((c) => !c.ok && AUTOPILOT_HARD.has(c.id));
  const status = "pending_review"; // autopilot is retired: a person approves every article
  void honest;
  const row = must(
    await db().from("articles").insert({
      site_id: site.id,
      keyword_id: kw.id,
      kind: "new",
      title: draft.title,
      slug: draft.slug,
      html_body: draft.html,
      faq_jsonld: faqJsonLd(draft.faq),
      meta_desc: draft.metaDesc,
      featured_img_url: imgUrl,
      featured_media_id: mediaId,
      status,
      publish_date: kw.scheduled_date ?? addDays(todayUTC(), 1),
      sources: draft.sources.slice(0, 15),
      notes: [value ? valueNote(value) : "", attention.length ? `Needs attention: ${attention.join("; ")}.` : ""].filter(Boolean).join(" ") || null,
    }).select("id").single(),
  ) as { id: string };
  await db().from("keywords").update({ status: "drafted" }).eq("id", kw.id);
  await mergeProvenance(row.id, { created_at: new Date().toISOString(), keyword: kw.phrase, kind: "new", model: modelName(), sources_count: draft.sources.length, value_score: value?.score ?? null, take: getTake(draft.html), take_chars: getTake(draft.html).length });
  // Choose the category now so the draft arrives ready, and a human only has to correct it if it is wrong.
  const cat = await suggestCategory(site, { title: draft.title, keyword: kw.phrase, cluster: kw.cluster, metaDesc: draft.metaDesc, opening: strip(draft.html) }).catch(() => null);
  if (cat) await saveCategory(row.id, cat.id, cat.name);
  await db().from("articles").update({ seo_title: draft.seoTitle }).eq("id", row.id); // column exists after migration 0004; ignore if not
  return row.id;
}

/** Rewrite a decaying post. Row was queued by the GSC job with notes explaining why. */
export async function generateRefresh(site: Site, art: Article): Promise<void> {
  if (!art.wp_post_id) throw new Error("Refresh article has no wp_post_id");
  const wp = new WP(site);
  const cur = await wp.getPostRaw(art.wp_post_id);
  const links = await relatedLinks(site.id, cur.title.raw, 3, art.wp_post_id, { min: site.min_link_similarity ?? 0.6, excludes: site.link_excludes }).catch(() => []);
  const draft = await writeArticle(
    site,
    cur.title.raw,
    links,
    `This is a REFRESH of an existing post that is losing search performance (${art.notes ?? ""}). Keep the topic and the same intent, but update facts with fresh grounded sources, fix gaps, tighten the structure, and improve the opening answers. Current post text for reference:\n${strip(cur.content.raw).slice(0, 6000)}`,
  );
  draft.html = await fillInlineImages(site, draft.html, draft.title, slugify(draft.title));
  const status = "pending_review";
  must(
    await db().from("articles").update({
      title: draft.title,
      html_body: draft.html,
      faq_jsonld: faqJsonLd(draft.faq),
      meta_desc: draft.metaDesc,
      sources: draft.sources.slice(0, 15),
      status,
      publish_date: todayUTC(),
    }).eq("id", art.id).select("id"),
  );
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
 * Generation work queue, shared by the cron and the dashboard "Generate now" button.
 * Priority: queued refreshes, then scheduled keywords inside the next 7 days that lack a draft.
 * Stops starting new items once `budgetMs` has elapsed (Vercel Hobby cap is 300s per run).
 */
export async function runGeneration(opts: { siteId?: string; budgetMs?: number; maxItems?: number } = {}) {
  const started = Date.now();
  const budget = opts.budgetMs ?? 200_000;
  const maxItems = opts.maxItems ?? 6;
  const out: string[] = [];
  let done = 0;

  const sitesQ = db().from("sites").select("*");
  const sites = must(opts.siteId ? await sitesQ.eq("id", opts.siteId) : await sitesQ) as Site[];

  const horizon = addDays(todayUTC(), 7);
  // Round-robin so one busy site cannot starve the others.
  type Job = { site: Site; refresh?: Article; kw?: Keyword };
  const perSite: Job[][] = [];
  for (const site of sites) {
    const jobs: Job[] = [];
    const refreshes = must(await db().from("articles").select("*").eq("site_id", site.id).eq("status", "queued").eq("kind", "refresh").limit(2)) as Article[];
    refreshes.forEach((refresh) => jobs.push({ site, refresh }));
    const kws = must(
      await db().from("keywords").select("*").eq("site_id", site.id).eq("status", "scheduled").lte("scheduled_date", horizon).order("scheduled_date").limit(10),
    ) as Keyword[];
    kws.forEach((kw) => jobs.push({ site, kw }));
    perSite.push(jobs);
  }

  const coveredCache = new Map<string, Covered[]>();
  outer: for (let round = 0; ; round++) {
    let any = false;
    for (const jobs of perSite) {
      const job = jobs[round];
      if (!job) continue;
      any = true;
      if (done >= maxItems || Date.now() - started > budget) break outer;
      try {
        if (job.refresh) {
          await generateRefresh(job.site, job.refresh);
          out.push(`refresh:${job.site.name}:${job.refresh.id}`);
        } else if (job.kw) {
          // Never rewrite what the blog already has: check the live site, then meaning-based, before spending a draft.
          if (!coveredCache.has(job.site.id)) coveredCache.set(job.site.id, await loadCovered(job.site));
          const dup = findCovered(job.kw.phrase, coveredCache.get(job.site.id)!, job.kw.id);
          const dupTitle = dup?.title ?? (await semanticCovered(job.site, job.kw.phrase));
          if (dupTitle) {
            await db().from("keywords").update({ status: "skipped", scheduled_date: null }).eq("id", job.kw.id);
            out.push(`skipped:${job.site.name}:${job.kw.phrase} (already covered by "${dupTitle}")`);
            continue;
          }
          await generateForKeyword(job.site, job.kw);
          coveredCache.get(job.site.id)?.push({ title: job.kw.phrase, source: "this tool", keywordId: job.kw.id }); // so the next topic in this run sees it
          out.push(`draft:${job.site.name}:${job.kw.phrase}`);
        }
        await logJob("generate", job.site.id, true, job.kw?.phrase ?? job.refresh?.id ?? "");
      } catch (e) {
        if (e instanceof DuplicateError && job.kw) {
          await db().from("keywords").update({ status: "skipped", scheduled_date: null }).eq("id", job.kw.id);
          out.push(`skipped:${job.site.name}:${job.kw.phrase} (would repeat "${e.existing}")`);
          continue;
        }
        const msg = (e as Error).message;
        out.push(`ERROR:${job.site.name}:${msg.slice(0, 120)}`);
        await logJob("generate", job.site.id, false, msg);
        if (job.refresh) await db().from("articles").update({ status: "failed", notes: msg.slice(0, 500) }).eq("id", job.refresh.id);
      }
      done++;
    }
    if (!any) break;
  }
  return out;
}

/** Publish everything approved whose date has arrived. */
export async function runPublishing(opts: { siteId?: string; limit?: number } = {}) {
  const q = db().from("articles").select("*").eq("status", "approved").lte("publish_date", todayUTC()).order("publish_date").limit(opts.limit ?? 10);
  const arts = must(opts.siteId ? await q.eq("site_id", opts.siteId) : await q) as Article[];
  const siteCache = new Map<string, Site>();
  const out: string[] = [];
  for (const a of arts) {
    try {
      let site = siteCache.get(a.site_id);
      if (!site) siteCache.set(a.site_id, (site = await loadSite(a.site_id)));
      // Fail closed: re-run the gate right before publishing. Anything that fails goes back to review.
      const kwRow = a.keyword_id ? ((await db().from("keywords").select("phrase").eq("id", a.keyword_id).single()).data as { phrase: string } | null) : null;
      const g = runGate({ title: a.title, slug: a.slug, metaDesc: a.meta_desc, html: a.html_body, seoTitle: (a as { seo_title?: string | null }).seo_title }, { keyword: kwRow?.phrase, domain: site.domain, facts: site.author_facts ?? [] });
      if (!g.ok) {
        const why = `Sent back to review before publishing: ${gateSummary(g)}`;
        await db().from("articles").update({ status: "pending_review", notes: why.slice(0, 500) }).eq("id", a.id);
        await logJob("publish", site.id, false, why);
        out.push(`BLOCKED:${a.id}:${why.slice(0, 120)}`);
        continue;
      }
      const r = await publishArticle(site, a);
      await mergeProvenance(a.id, { published_at: new Date().toISOString(), wp_post_id: r.id, gate_recheck: "passed" });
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
