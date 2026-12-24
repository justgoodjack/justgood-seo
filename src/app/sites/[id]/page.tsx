import Link from "next/link";
import { db, must } from "@/lib/db";
import { Badge, fmtDate } from "@/components/Badge";
import { buildCalItems, getSite, todayISO } from "@/lib/siteData";
import { progress } from "@/lib/material";
import { cleanDays, runway } from "@/lib/queue";
import type { Article, Keyword } from "@/lib/types";

export const dynamic = "force-dynamic";

const ago = (iso: string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};

export default async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const keywords = must(await db().from("keywords").select("*").eq("site_id", id).limit(500)) as Keyword[];
  const articles = must(await db().from("articles").select("*").eq("site_id", id).order("created_at", { ascending: false }).limit(200)) as Article[];
  const site = await getSite(id);
  const jobs = must(await db().from("job_runs").select("*").eq("site_id", id).order("ran_at", { ascending: false }).limit(5)) as { id: string; job: string; ok: boolean; detail: string; ran_at: string }[];
  const b = `/sites/${id}`;
  const count = (st: string) => articles.filter((x) => x.status === st).length;
  const review = articles.filter((x) => x.status === "pending_review");
  const today = todayISO(), days = cleanDays(site.publish_days);
  const upcoming = buildCalItems(articles).filter((i) => i.date >= today && i.status === "approved").sort((a, c) => a.date.localeCompare(c.date)).slice(0, 5);
  const open = [...keywords.filter((k) => ["new", "scheduled"].includes(k.status)), ...articles.filter((x) => x.kind === "refresh" && x.status === "queued")].filter((x) => x.material?.answers?.length);
  const ready = open.filter((x) => progress(x.material).ready).length;
  const run = runway(today, days, articles.filter((x) => x.status === "approved" && x.kind === "new" && x.publish_date).map((x) => x.publish_date as string));
  const fmt = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  const need = Math.max(0, days.length - ready - review.length - run.approved);
  const steps = [
    { title: open.length ? `Answer ${open.length - ready} open interview${open.length - ready === 1 ? "" : "s"}` : "Do this week's interviews", text: `About 5 minutes each. You publish ${days.length} a week${need ? `, so ${need} more would fill it` : ", and you have enough lined up"}.`, href: `${b}/interview`, cta: open.length ? "Continue" : "Start", done: need === 0 && open.length === ready },
    { title: ready ? `${ready} finished interview${ready === 1 ? " is" : "s are"} waiting to be written` : "Drafts are written from finished interviews", text: "Happens overnight. Every outside fact is checked against the page it came from.", href: `${b}/articles`, cta: "Write now", done: ready === 0 && articles.length > 0 },
    { title: review.length ? `Read and approve ${review.length} draft${review.length === 1 ? "" : "s"}` : "Nothing to review", text: "Fix anything that does not sound like you.", href: `${b}/articles?status=pending_review`, cta: "Review", done: review.length === 0 },
    { title: run.until ? `Covered until ${fmt(run.until)}` : `Nothing is ready for ${run.missed[0] ? fmt(run.missed[0]) : "the next publishing day"}`, text: "Approved articles go out by themselves on your publishing days.", href: `${b}/calendar`, cta: "Calendar", done: !!run.until },
  ];
  const next = steps.findIndex((s) => !s.done);

  return (
    <>
      <div className="strip">
        <Link href={`${b}/articles?status=pending_review`} className="stat"><div className={`n ${review.length ? "attn" : ""}`}>{review.length}</div><div className="l">To review</div></Link>
        <Link href={`${b}/articles?status=approved`} className="stat"><div className="n c-blue">{count("approved")}</div><div className="l">Approved</div></Link>
        <Link href={`${b}/articles?status=published`} className="stat"><div className="n c-ok">{count("published")}</div><div className="l">Live</div></Link>
        <Link href={`${b}/interview`} className="stat"><div className="n">{open.length}</div><div className="l">Interviews open</div></Link>
      </div>

      {(
        <section className="section">
          <div className="section-head"><h2>This week</h2><span className="hint">{steps.filter((s) => s.done).length} of {steps.length} done</span></div>
          <div className="card pad0">
            {steps.map((s, i) => (
              <div key={s.title} className={`step ${i === next ? "current" : ""}`}>
                <span className={`no ${s.done ? "done" : ""}`}>{s.done ? "✓" : i + 1}</span>
                <div><h3>{s.title}</h3><p>{s.text}</p></div>
                <span className="act">{s.done ? <Link href={s.href} className="btn sm">Open</Link> : <Link href={s.href} className={`btn sm ${i === next ? "mark" : ""}`}>{s.cta}</Link>}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head"><h2>Needs your review</h2><Link href={`${b}/articles?status=pending_review`} className="hint">See all</Link></div>
        <div className="card pad0 tablewrap">
          <table className="queue"><tbody>
            {review.slice(0, 5).map((x) => (
              <tr key={x.id}>
                <td><Link href={`/sites/${id}/articles/${x.id}`}>{x.title || "(untitled)"}</Link></td>
                <td><span className={`badge ${x.kind === "refresh" ? "blue" : ""}`}>{x.kind === "refresh" ? "Refresh" : "New"}</span></td>
                <td>{fmtDate(x.publish_date)}</td>
                <td className="num"><Link href={`/sites/${id}/articles/${x.id}`} className="btn sm mark" style={{ textDecoration: "none" }}>Review</Link></td>
              </tr>
            ))}
            {review.length === 0 && <tr><td className="empty">All caught up. Nothing is waiting for review.</td></tr>}
          </tbody></table>
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2>Coming up</h2><Link href={`${b}/calendar`} className="hint">Open calendar</Link></div>
        <div className="card pad0">
          {upcoming.length === 0 ? <div className="empty">Nothing scheduled yet.</div> : (
            <ul className="timeline">
              {upcoming.map((u, i) => (
                <li key={i}><span className="dot" style={{ background: "var(--blue)" }} /><span className="what">{u.href ? <Link href={u.href}>{u.label}</Link> : u.label}</span><span className="when"><Badge status={u.status} /> &nbsp;{fmtDate(u.date)}</span></li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {jobs.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>Recent activity</h2></div>
          <div className="card pad0"><ul className="timeline">
            {jobs.map((j) => (<li key={j.id}><span className={`dot ${j.ok ? "" : "bad"}`} /><span className="what"><b>{j.job}</b><span className="muted">{j.detail}</span></span><span className="when">{ago(j.ran_at)}</span></li>))}
          </ul></div>
        </section>
      )}
    </>
  );
}
