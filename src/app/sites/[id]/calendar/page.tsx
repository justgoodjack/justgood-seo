import Link from "next/link";
import { db, must } from "@/lib/db";
import { PublishDays } from "@/components/PublishDays";
import { ContentCalendar } from "@/components/ContentCalendar";
import { Badge, fmtDate } from "@/components/Badge";
import { buildCalItems, getSite, todayISO } from "@/lib/siteData";
import { cleanDays, runway } from "@/lib/queue";
import type { Article } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CalendarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const site = await getSite(id);
  const articles = must(await db().from("articles").select("*").eq("site_id", id).limit(300)) as Article[];
  const items = buildCalItems(articles);
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
  const today = todayISO(), days = cleanDays(site.publish_days);
  const run = runway(today, days, articles.filter((a) => a.status === "approved" && a.kind === "new" && a.publish_date).map((a) => a.publish_date as string));
  const fmt = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  return (
    <>
      <div className="pagehead"><div>
        <p className="eyebrow">Step 3 · Publish</p>
        <h2 className="ptitle">Calendar</h2>
        <p className="lede">Only approved articles hold a date. When you approve one, it takes the next open publishing day. Never more than one new article a day.</p>
      </div></div>
      <div className={`callout ${run.until ? "ok" : ""}`}>
        <span>{run.until ? <><strong>You’re covered until {fmt(run.until)}.</strong> {run.approved} approved article{run.approved === 1 ? "" : "s"} waiting.</> : <><strong>Nothing is ready for {run.missed[0] ? fmt(run.missed[0]) : "the next publishing day"}.</strong> <Link href={`/sites/${id}/interview`}>Do an interview</Link> or <Link href={`/sites/${id}/articles?status=pending_review`}>approve a draft</Link>.</>}
          {run.until && run.missed.length > 0 && <> Next open days: {run.missed.map(fmt).join(", ")}.</>}</span>
      </div>
      <div className="card"><p style={{ margin: "0 0 10px", fontWeight: 700 }}>Publishing days</p><PublishDays siteId={id} days={days} /><p className="muted" style={{ margin: "10px 0 0" }}>Three good ones a week beats seven thin ones. An open day is fine.</p></div>
      <ContentCalendar siteId={id} items={items} today={today} gapDates={run.missed} list={
        <div className="card pad0 tablewrap"><table>
          <thead><tr><th>Date</th><th>Title</th><th>Status</th></tr></thead>
          <tbody>
            {sorted.map((i) => (<tr key={i.id}><td style={{ whiteSpace: "nowrap" }}>{fmtDate(i.date)}</td><td>{i.href ? <Link href={i.href}>{i.label}</Link> : i.label}</td><td><Badge status={i.status} /></td></tr>))}
            {sorted.length === 0 && <tr><td colSpan={3} className="empty">Nothing is approved yet.</td></tr>}
          </tbody>
        </table></div>
      } />
    </>
  );
}
