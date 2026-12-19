import { NextRequest, NextResponse } from "next/server";
import { db, must } from "@/lib/db";
import { deleteArticle } from "@/lib/pipeline";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const b = await req.json();
  const patch: Record<string, unknown> = {};
  for (const k of ["title", "slug", "html_body", "meta_desc", "publish_date"]) if (k in b) patch[k] = b[k];
  if ("featured_img_url" in b) { patch.featured_img_url = b.featured_img_url ?? null; patch.featured_media_id = b.featured_media_id ?? null; }
  if (b.status && ["pending_review", "approved", "rejected"].includes(b.status)) patch.status = b.status;
  try {
    must(await db().from("articles").update(patch).eq("id", id).select("id"));
    if ("seo_title" in b) await db().from("articles").update({ seo_title: b.seo_title || null }).eq("id", id); // needs migration 0004; ignored until then
    if ("category_id" in b) {
      const { error } = await db().from("articles").update({ category_id: b.category_id ?? null, category_name: b.category_name ?? null }).eq("id", id);
      if (error) throw new Error(/category/i.test(error.message) ? "Categories need a one-time database update. Run supabase/migrations/0003_article_category.sql in the Supabase SQL Editor." : error.message);
    }
    return NextResponse.json({ ok: true });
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
