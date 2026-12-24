import { NextRequest, NextResponse } from "next/server";
import { db, must } from "@/lib/db";
import { gateArticle, publishArticle, loadSite } from "@/lib/pipeline";
import { gateSummary } from "@/lib/gate";
import type { Article } from "@/lib/types";

export const maxDuration = 120;
type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  try {
    const art = must(await db().from("articles").select("*").eq("id", id).single()) as Article;
    if (art.status === "queued") throw new Error("Draft not generated yet");
    const site = await loadSite(art.site_id);
    const g = await gateArticle(site, art);
    if (!g.ok) return NextResponse.json({ error: `Not published. Fix these first: ${gateSummary(g)}` }, { status: 422 });
    const res = await publishArticle(site, art);
    return NextResponse.json({ ok: true, link: res.link, id: res.id, dropped: res.dropped, seoSaved: res.seoSaved });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
