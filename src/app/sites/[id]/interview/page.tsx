import { db } from "@/lib/db";
import { InterviewCard, StartInterviews, type InterviewRow } from "@/components/Interview";
import { MIGRATION } from "@/lib/interview";
import { progress } from "@/lib/material";
import { getSite } from "@/lib/siteData";
import { WP } from "@/lib/wordpress";
import type { Article, Keyword } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function InterviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const site = await getSite(id);
  const [kw, re, posts] = await Promise.all([
    db().from("keywords").select("*").eq("site_id", id).in("status", ["new", "scheduled"]).not("material->answers", "is", null).order("created_at").limit(30),
    db().from("articles").select("*").eq("site_id", id).eq("kind", "refresh").eq("status", "queued").order("created_at").limit(30),
    new WP(site).listWithWordCounts(2).catch(() => []),
  ]);
  const missing = !!(kw.error || re.error || (re.data?.[0] && !("material" in re.data[0])));
  const rows: InterviewRow[] = [
    ...((re.data ?? []) as Article[]).filter((a) => a.material?.answers?.length).map((a) => ({ id: a.id, kind: "rewrite" as const, title: a.title, answers: a.material!.answers!, photos: a.material!.photos ?? [] })),
    ...((kw.data ?? []) as Keyword[]).filter((k) => k.material?.answers?.length).map((k) => ({ id: k.id, kind: "topic" as const, title: k.phrase, answers: k.material!.answers!, photos: k.material!.photos ?? [] })),
  ];
  const ready = rows.filter((r) => progress(r).ready).length;
  const firstOpen = rows.find((r) => !progress(r).ready)?.id;
  return (
    <>
      <div className="pagehead"><div>
        <p className="eyebrow">Step 1 · Your part</p>
        <h2 className="ptitle">Interview</h2>
        <p className="lede">Answer a few questions about things you have done. Each finished interview becomes one article, written from your answers and facts checked on real pages. About five minutes each. On a phone, tap the microphone on your keyboard and talk.</p>
      </div></div>
      {missing ? <div className="callout">{MIGRATION}</div> : <>
        <StartInterviews siteId={id} posts={posts.map((p) => ({ id: p.id, title: p.title, words: p.words })).sort((a, b) => a.words - b.words)} />
        {rows.length > 0 && <p className="muted" style={{ margin: "22px 0 10px" }}><strong>{ready} of {rows.length}</strong> ready to write</p>}
        {rows.map((r) => <InterviewCard key={r.id} siteId={id} row={r} open={r.id === firstOpen} />)}
        {rows.length === 0 && <div className="card empty">No interviews open. Press “Give me 4 topics” to start this week’s batch.</div>}
      </>}
    </>
  );
}
