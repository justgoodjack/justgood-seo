import { NextRequest, NextResponse } from "next/server";
import { db, must } from "@/lib/db";
import { deleteArticle } from "@/lib/pipeline";
import { runGate, gateSummary } from "@/lib/gate";
import { mergeProvenance } from "@/lib/provenance";
import { getTake } from "@/lib/take";
import { cleanDays, placeInQueue } from "@/lib/queue";
import { todayUTC } from "@/lib/config";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const b = await req.json();
  const patch: Record<string, unknown> = {};
  for (const k of ["title", "slug", "html_body", "meta_desc", "publish_date"]) if (k in b) patch[k] = b[k];
  if ("featured_img_url" in b) { patch.featured_img_url = b.featured_img_url ?? null; patch.featured_media_id = b.featured_media_id ?? null; }
  if (b.status && ["pending_review", "approved", "rejected"].includes(b.status)) patch.status = b.status;
  try {
    if (patch.status === "approved") {
      // Hard gate, enforced here and not only in the browser. There is no override.
      const cur = must(await db().from("articles").select("*").eq("id", id).single()) as { site_id: string; keyword_id: string | null; title: string; slug: string; html_body: string; meta_desc: string; seo_title: string | null };
      const site = must(await db().from("sites").select("domain,author_facts").eq("id", cur.site_id).single()) as { domain: string; author_facts: string[] | null };
      const kw = cur.keyword_id ? ((await db().from("keywords").select("phrase").eq("id", cur.keyword_id).single()).data as { phrase: string } | null) : null;
      const next = { ...cur, ...patch } as typeof cur;
      const g = runGate({ title: next.title, slug: next.slug, metaDesc: next.meta_desc, html: next.html_body, seoTitle: next.seo_title }, { keyword: kw?.phrase, domain: site.domain, facts: site.author_facts ?? [] });
      if (!g.ok) return NextResponse.json({ error: `Blocked, not approved: ${gateSummary(g)}`, critical: g.critical, polish: g.polish }, { status: 422 });
      // Approval gives the article its place: the date chosen if it is free, otherwise the next open publishing day.
      const full = cur as typeof cur & { kind: string; publish_date: string | null };
      if (full.kind === "refresh") patch.publish_date = todayUTC();
      else {
        const s2 = (await db().from("sites").select("*").eq("id", cur.site_id).single()).data as { publish_days?: number[] } | null;
        const held = ((await db().from("articles").select("publish_date").eq("site_id", cur.site_id).eq("kind", "new").in("status", ["approved", "published"]).neq("id", id).gte("publish_date", todayUTC())).data ?? []) as { publish_date: string }[];
        patch.publish_date = placeInQueue(("publish_date" in patch ? patch.publish_date : full.publish_date) as string | null, todayUTC(), cleanDays(s2?.publish_days), held.map((h) => h.publish_date));
      }
      await mergeProvenance(id, { approved_at: new Date().toISOString(), approved_by: "owner (dashboard)", gate: { critical: 0, polish: g.polish.length }, take: getTake(next.html_body), take_chars: getTake(next.html_body).length });
    }
    must(await db().from("articles").update(patch).eq("id", id).select("id"));
    if ("seo_title" in b) await db().from("articles").update({ seo_title: b.seo_title || null }).eq("id", id); // needs migration 0004; ignored until then
    if ("category_id" in b) {
      const { error } = await db().from("articles").update({ category_id: b.category_id ?? null, category_name: b.category_name ?? null }).eq("id", id);
      if (error) throw new Error(/category/i.test(error.message) ? "Categories need a one-time database update. Run supabase/migrations/0003_article_category.sql in the Supabase SQL Editor." : error.message);
    }
    return NextResponse.json({ ok: true, publish_date: patch.publish_date ?? null });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  try {
    const art = must(await db().from("articles").select("site_id").eq("id", id).single()) as { site_id: string };
    const r = await deleteArticle(art.site_id, id, req.nextUrl.searchParams.get("wp") === "1");
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
