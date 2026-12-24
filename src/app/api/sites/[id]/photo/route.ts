import { NextRequest, NextResponse } from "next/server";
import { loadSite } from "@/lib/pipeline";
import { WP } from "@/lib/wordpress";

export const maxDuration = 60;
type Ctx = { params: Promise<{ id: string }> };

/** One of the author's own photos, sent from the interview page (already made smaller in the browser). */
export async function POST(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  try {
    if (!(req.headers.get("content-type") ?? "").startsWith("image/jpeg")) throw new Error("That photo could not be read. Try a JPG or PNG.");
    const buf = Buffer.from(await req.arrayBuffer());
    if (!buf.length || buf.length > 4_000_000) throw new Error("That photo is too large. Try a smaller one.");
    const up = await new WP(await loadSite(id)).uploadMedia(buf, `own-photo-${Date.now()}.jpg`, "image/jpeg", "");
    return NextResponse.json({ id: up.id, url: up.url });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
