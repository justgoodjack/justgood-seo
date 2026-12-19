import { NextRequest, NextResponse } from "next/server";
import { db, must } from "@/lib/db";
import { loadSite } from "@/lib/pipeline";
import { suggestCategory } from "@/lib/categories";
import { strip } from "@/lib/wordpress";
import type { Article } from "@/lib/types";

export const maxDuration = 60;
type Ctx = { params: Promise<{ id: string }> };

/** Ask the AI which category fits this article. Does not save anything: the editor shows it and you decide. */
export async function POST(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  try {
    const art = must(await db().from("articles").select("*").eq("id", id).single()) as Article;
    const site = await loadSite(art.site_id);
    type Kw = { phrase: string; cluster: string | null };
    const kw: Kw | null = art.keyword_id ? (((await db().from("keywords").select("phrase,cluster").eq("id", art.keyword_id).maybeSingle()).data as Kw | null) ?? null) : null;
    const cat = await suggestCategory(site, { title: art.title, keyword: kw?.phrase, cluster: kw?.cluster, metaDesc: art.meta_desc, opening: strip(art.html_body) });
    return NextResponse.json({ category: cat });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
