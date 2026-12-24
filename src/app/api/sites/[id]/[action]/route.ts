import { NextRequest, NextResponse } from "next/server";
import { db, must } from "@/lib/db";
import { WP } from "@/lib/wordpress";
import { mineKeywords } from "@/lib/keywords";
import { ideasFromExperience, MIGRATION, saveAnswers, skipInterview, startInterviews, startRewrite } from "@/lib/interview";
import { cleanDays } from "@/lib/queue";
import { syncExistingPosts } from "@/lib/linker";
import { markCoveredTopics, duplicateGroups } from "@/lib/covered";
import { mergeSameIdeaTopics, sortClustersIntoColumns } from "@/lib/planning";
import { deleteArticle, runGeneration, runPublishing, saveCategory } from "@/lib/pipeline";
import { loadCategories, suggestCategory } from "@/lib/categories";
import { auditSite } from "@/lib/audit";
import { strip } from "@/lib/wordpress";
import { syncGsc } from "@/lib/gsc";
import { findOutreach, runGeoChecks, seedGeoPrompts } from "@/lib/geo";
import { encrypt } from "@/lib/crypto";
import type { Site } from "@/lib/types";

export const maxDuration = 300;

type Ctx = { params: Promise<{ id: string; action: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  const { id, action } = await params;
  const site = must(await db().from("sites").select("*").eq("id", id).single()) as Site;
  const body = await req.json().catch(() => ({}));
  try {
    switch (action) {
      case "test-wp": {
        const wp = new WP(site);
        const me = await wp.whoami();
        const cats = await wp.categories();
        return NextResponse.json({ ok: true, user: me.name, canPublish: me.canPublish, canUnfilteredHtml: me.canUnfiltered, categories: cats });
      }
      case "categories": {
        const cats = await loadCategories(site, { fresh: !!body.fresh });
        return NextResponse.json({ categories: cats.map((c) => ({ id: c.id, name: c.name, path: c.path, parent: c.parent, count: c.count, uncategorized: c.slug === "uncategorized" })) });
      }
      case "assign-categories": {
        // Drafts that have no category yet. Needs migration 0003; the query fails clearly if it has not been run.
        const { data, error } = await db().from("articles").select("id,title,meta_desc,html_body,keyword_id").eq("site_id", id).in("status", ["pending_review", "approved"]).is("category_id", null).limit(12);
        if (error) throw new Error(/category/i.test(error.message) ? "Categories need a one-time database update. Run supabase/migrations/0003_article_category.sql in the Supabase SQL Editor, then try again." : error.message);
        const kws = new Map(((await db().from("keywords").select("id,phrase,cluster").eq("site_id", id)).data ?? []).map((k: { id: string; phrase: string; cluster: string | null }) => [k.id, k]));
        let assigned = 0, undecided = 0;
        for (const a of (data ?? []) as { id: string; title: string; meta_desc: string; html_body: string; keyword_id: string | null }[]) {
          const k = a.keyword_id ? kws.get(a.keyword_id) : undefined;
          const cat = await suggestCategory(site, { title: a.title, keyword: k?.phrase, cluster: k?.cluster, metaDesc: a.meta_desc, opening: strip(a.html_body) });
          if (cat && (await saveCategory(a.id, cat.id, cat.name))) assigned++; else undecided++;
        }
        return NextResponse.json({ assigned, undecided, checked: (data ?? []).length });
      }
      case "site-audit": {
        const last = (await db().from("articles").select("wp_link,meta_desc").eq("site_id", id).eq("status", "published").not("wp_link", "is", null).order("published_at", { ascending: false }).limit(1)).data as { wp_link: string; meta_desc: string }[] | null;
        return NextResponse.json({ items: await auditSite(site, last?.[0] ? { link: last[0].wp_link, metaDesc: last[0].meta_desc } : null) });
      }
      case "test-seo": return NextResponse.json({ ok: true, ...(await new WP(site).testSeoFields()) });
      case "test-post": return NextResponse.json({ ok: true, ...(await new WP(site).testDraft()) });
      case "merge-ideas": return NextResponse.json(await mergeSameIdeaTopics(site));
      case "sort-columns": return NextResponse.json(await sortClustersIntoColumns(site));
      case "find-duplicates": return NextResponse.json({ groups: await duplicateGroups(site) });
      case "mark-covered": return NextResponse.json(await markCoveredTopics(site));
      case "sync-posts": return NextResponse.json(await syncExistingPosts(site, 40));
      case "mine-keywords": return NextResponse.json(await mineKeywords(site, body.seeds));
      case "ideas": return NextResponse.json(await ideasFromExperience(site));
      case "start-interviews": return NextResponse.json(await startInterviews(site, { ids: Array.isArray(body.ids) ? body.ids.slice(0, 6) : undefined, topic: typeof body.topic === "string" ? body.topic : undefined, count: Number(body.count) || undefined }));
      case "start-rewrite": return NextResponse.json(await startRewrite(site, Number(body.post_id)));
      case "save-answers": return NextResponse.json(await saveAnswers(site, body.kind === "rewrite" ? "rewrite" : "topic", String(body.id), Array.isArray(body.answers) ? body.answers : [], Array.isArray(body.photos) ? body.photos : undefined));
      case "skip-interview": return NextResponse.json(await skipInterview(site, body.kind === "rewrite" ? "rewrite" : "topic", String(body.id)));
      case "publish-days": {
        const { error } = await db().from("sites").update({ publish_days: cleanDays(body.days) }).eq("id", id);
        if (error) throw new Error(/publish_days/.test(error.message) ? MIGRATION : error.message);
        return NextResponse.json({ ok: true, days: cleanDays(body.days) });
      }
      case "generate": return NextResponse.json({ results: await runGeneration({ siteId: id, maxItems: body.count ?? 2, only: typeof body.only === "string" ? body.only : undefined }) });
      case "publish-due": return NextResponse.json({ results: await runPublishing({ siteId: id }) });
      case "gsc-sync": return NextResponse.json(await syncGsc(site));
      case "seed-geo": return NextResponse.json({ prompts: await seedGeoPrompts(site) });
      case "geo-run": return NextResponse.json(await runGeoChecks(site, 5));
      case "outreach": return NextResponse.json(await findOutreach(site, 3));
      case "update": {
        const patch: Record<string, unknown> = {};
        for (const k of ["wp_url", "wp_user", "name", "niche", "voice_prompt", "image_style", "publish_mode", "cadence_per_month", "gsc_property", "seo_plugin", "default_category_id", "seed_topics", "example_urls", "title_suffix", "author_facts", "link_excludes", "min_link_similarity", "disclaimers", "columns"]) {
          if (k in body) patch[k] = body[k];
        }
        patch.publish_mode = "batch_preview"; // autopilot is retired
        if (body.wp_app_pass) patch.wp_app_pass_enc = encrypt(body.wp_app_pass);
        let up = await db().from("sites").update(patch).eq("id", id).select("id");
        if (up.error && /column|schema cache/i.test(up.error.message)) { // migration 0004 not run yet: save everything else
          for (const k of ["title_suffix", "author_facts", "link_excludes", "min_link_similarity", "disclaimers", "columns"]) delete patch[k];
          up = await db().from("sites").update(patch).eq("id", id).select("id");
          must(up);
          return NextResponse.json({ ok: true, warning: "Saved, but the writing and linking rules need the 0004 database update (run supabase/migrations/0004_quality_rules.sql in the Supabase SQL Editor)." });
        }
        must(up);
        return NextResponse.json({ ok: true });
      }
      case "delete-topics": {
        let q = db().from("keywords").delete().eq("site_id", id);
        if (body.scope === "unscheduled") q = q.eq("status", "new");
        else if (Array.isArray(body.ids) && body.ids.length) q = q.in("id", body.ids);
        else return NextResponse.json({ error: "Nothing selected" }, { status: 400 });
        const rows = must(await q.select("id")) as unknown[];
        return NextResponse.json({ deleted: rows.length });
      }
      case "delete-articles": {
        const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
        if (!ids.length) return NextResponse.json({ error: "Nothing selected" }, { status: 400 });
        for (const aid of ids) await deleteArticle(id, aid, false);
        return NextResponse.json({ deleted: ids.length });
      }
      case "delete": {
        must(await db().from("sites").delete().eq("id", id).select("id"));
        return NextResponse.json({ ok: true });
      }
      default: return NextResponse.json({ error: `unknown action ${action}` }, { status: 404 });
    }
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
