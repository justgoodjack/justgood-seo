"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface Summary { title: string; lines: string[] }

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** Turn API results into plain sentences. No JSON, ever. */
function describe(action: string, d: Record<string, unknown>): Summary {
  const num = (k: string) => Number(d[k] ?? 0);
  switch (action) {
    case "test-wp": {
      const cats = (d.categories as unknown[] | undefined)?.length ?? 0;
      return { title: `Connected as ${d.user}`, lines: [
        d.canPublish ? "This account can publish posts" : "This account cannot publish posts. Check its WordPress role.",
        d.canUnfilteredHtml ? "FAQ schema and rich content will be kept" : "WordPress may strip FAQ schema from posts",
        `${plural(cats, "category")} found on the site`,
      ] };
    }
    case "test-seo":
      return d.saved === true ? { title: "SEO fields are saving correctly", lines: ["The focus keyword and description reached your SEO plugin.", "New posts will have them set automatically."] }
        : d.saved === false ? { title: "WordPress ignored the SEO fields", lines: ["This is why your SEO plugin shows the focus keyword as not set.", "Install the one-time snippet below, then run this test again."] }
        : { title: "Couldn't tell", lines: [d.keys && (d.keys as string[]).length ? "WordPress did not answer the read-back request. Try again." : "Set your SEO plugin (Rank Math or Yoast) in the settings first."] };
    case "test-post":
      return { title: "A test draft was created in WordPress", lines: [`Look for "SEO Engine test draft" under Posts, Drafts in your WordPress admin (post number ${d.id})`, "You can delete it from there. Nothing was published."] };
    case "respread-calendar": {
      const fmt = (m: Record<string, number>) => Object.entries(m ?? {}).map(([k, v]) => `${k} ${v}`).join(", ") || "none";
      return num("total") ? { title: `Re-spread ${plural(num("total"), "scheduled topic")} across your columns`, lines: [`Before: ${fmt(d.before as Record<string, number>)}`, `After: ${fmt(d.after as Record<string, number>)}`, `${plural(num("moved"), "topic")} moved to a new day, ${plural(num("swappedIn"), "topic")} pulled in from the pool, ${plural(num("returnedToPool"), "topic")} returned to the pool`, "Dates stay the same. Articles already written are not touched."] } : { title: "Nothing to re-spread", lines: ["There are no scheduled topics waiting to be written."] };
    }
    case "thin-posts": {
      const ps = (d.posts as { title: string; words: number }[]) ?? [];
      return num("thin") ? { title: `${plural(num("thin"), "thin post")} (${num("thinShare")}% of your ${num("total")} posts)`, lines: [...ps.slice(0, 8).map((p) => `${p.words} words: ${p.title}`), num("queued") ? `${plural(num("queued"), "post")} queued for a full rewrite. Find them in Articles after the next run.` : "Press \"Queue thin posts for rewrite\" to have each one rewritten as a full article for you to review."] } : { title: "No thin posts", lines: [`All ${num("total")} posts have 800+ words.`] };
    }
    case "merge-ideas":
      return num("merged") ? { title: `Merged ${plural(num("merged"), "topic")} that repeat another idea`, lines: [...((d.examples as string[]) ?? []), "Only the best topic for each idea stays in the pool."] } : { title: "Every topic is a different idea", lines: [`Checked ${plural(num("checked"), "topic")}.`] };
    case "sort-columns": {
      const cols = (d.columns as { name: string; clusters: string[] }[]) ?? [];
      return { title: "Sorted your topics into columns", lines: [...cols.map((c) => `${c.name}: ${plural(c.clusters.length, "cluster")}`), ...(num("unsorted") ? [`${num("unsorted")} clusters did not fit any column and are treated as their own group.`] : [])] };
    }
    case "find-duplicates": {
      const g = (d.groups as { title: string; status: string }[][]) ?? [];
      return g.length ? { title: `${plural(g.length, "set")} of near-identical articles`, lines: [...g.slice(0, 6).map((x) => `${x.length} versions: ${x.map((y) => `"${y.title}" (${y.status})`).join(" / ")}`), "Keep the best one in each set and delete the others from the Articles list."] } : { title: "No duplicates found", lines: ["No two articles say the same thing."] };
    }
    case "mark-covered":
      return num("marked") ? { title: `Skipped ${plural(num("marked"), "topic")} you have already covered`, lines: [...((d.examples as string[]) ?? []), "They will not be written again."] } : { title: "No repeats found", lines: [`Checked ${plural(num("checked"), "unwritten topic")} against your live posts and drafts.`] };
    case "sync-posts":
      return { title: `Indexed ${plural(num("indexedNow"), "post")}`, lines: [`${plural(num("totalOnSite"), "published post")} on your site`, ...(num("remaining") > 0 ? [`${num("remaining")} more to go. Run this again to continue.`] : ["Everything is indexed"])] };
    case "mine-keywords":
      return { title: `Found ${plural(num("strong"), "new topic")} at priority 8 or higher`, lines: [...(num("added") > num("strong") ? [`${num("added") - num("strong")} lower-priority ideas were saved but are hidden`] : []), `Looked through ${num("candidates")} Google suggestions`, ...(num("similarSkipped") ? [`Skipped ${num("similarSkipped")} that were too similar to topics you already have`] : [])] };
    case "build-calendar":
      return num("scheduled") ? { title: `Scheduled ${plural(num("scheduled"), "topic")}`, lines: [`From ${d.firstDate} to ${d.lastDate}, filling the open days`, ...(d.mix && Object.keys(d.mix as object).length ? [`Mix: ${Object.entries(d.mix as Record<string, number>).map(([k, v]) => `${k} ${v}`).join(", ")}`] : []), ...(num("sameIdeaSkipped") ? [`${plural(num("sameIdeaSkipped"), "topic")} left out because they repeat another idea`] : []), "No cluster is scheduled next to itself", ...(num("openDays") ? [`${plural(num("openDays"), "day")} left open: only that many priority 8+ topics were available. Find more topics.`] : []), ...(num("unavoidable") ? [`${num("unavoidable")} had to sit next to the same cluster because there wasn't enough variety.`] : [])] } : { title: "Nothing to schedule", lines: [num("openDays") ? "There are open days, but no unscheduled priority 8+ topics left. Find more topics." : "Every day in the next 30 days already has a post at this rhythm."] };
    case "assign-categories":
      return num("checked") === 0 ? { title: "Every draft already has a category", lines: [] } : { title: `Picked a category for ${plural(num("assigned"), "draft")}`, lines: [...(num("undecided") ? [`${num("undecided")} couldn't be decided. Open them and choose by hand.`] : []), "You can change any of them on the article."] };
    case "fill-gaps": {
      const open = (d.stillOpen as string[] | undefined) ?? [];
      const fmt = (x: string) => new Date(x + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const lines = [
        ...(num("overdueMoved") ? [`${plural(num("overdueMoved"), "topic")} left behind in the past went back to the pool`] : []),
        ...(num("doubleBooked") ? [`${plural(num("doubleBooked"), "double-booked day")} fixed`] : []),
        ...(open.length ? [`Still empty: ${open.slice(0, 8).map(fmt).join(", ")}${open.length > 8 ? ` and ${open.length - 8} more` : ""}. There are no more priority 8+ topics to use. Find more topics, then fill again.`] : []),
        ...(num("unavoidable") ? [`${num("unavoidable")} had to sit near the same cluster because there wasn't enough variety`] : []),
      ];
      return num("gaps") === 0 ? { title: "No gaps. Every day is covered.", lines } : { title: open.length ? `Filled ${num("filled")} of ${num("gaps")} empty days` : `Filled all ${num("filled")} empty days`, lines };
    }
    case "rebalance-calendar":
      return num("total") < 2 ? { title: "Nothing to spread out", lines: ["You need at least two scheduled topics that haven't been written yet."] } : { title: num("moved") ? `Moved ${plural(num("moved"), "topic")} to new dates` : "Already well spread out", lines: [num("unavoidable") ? `${num("unavoidable")} still sit near the same cluster. There isn't enough variety left to avoid it.` : "No cluster sits next to itself"] };
    case "generate":
    case "publish-due": {
      const rows = (d.results as string[] | undefined) ?? [];
      if (!rows.length) return { title: action === "generate" ? "Nothing is due to be written yet" : "Nothing is due to publish", lines: action === "generate" ? ["Topics need a date within the next 7 days. Build the calendar first."] : [] };
      const lines = rows.map((r) => {
        const [kind, , ...rest] = r.split(":");
        const text = rest.join(":");
        return kind === "ERROR" ? `Problem: ${text}` : kind === "published" ? `Published ${text}` : kind === "refresh" ? "Rewrote a slipping post" : `Wrote a draft: ${text}`;
      });
      const bad = rows.filter((r) => r.startsWith("ERROR")).length;
      return { title: bad && bad === rows.length ? "That didn't work" : action === "generate" ? `Finished ${plural(rows.length - bad, "draft")}` : `Published ${plural(rows.length - bad, "article")}`, lines };
    }
    case "gsc-sync":
      return { title: `Checked ${plural(num("pages"), "page")}`, lines: [`${plural(num("candidates"), "post")} look like they're slipping`, `${plural(num("queued"), "rewrite")} queued for review`] };
    case "seed-geo": return { title: `Added ${plural(num("prompts"), "question")} to track`, lines: ["They'll be checked weekly"] };
    case "geo-run": return { title: `Checked ${plural(num("checked"), "question")}`, lines: [`${num("cited")} cited your site`] };
    case "outreach": return num("added") ? { title: `Found ${plural(num("added"), "prospect")}`, lines: ["Review the drafts below"] } : { title: "No new prospects right now", lines: [String(d.skipped ?? "Try again in a few days")] };
    case "image": return { title: d.source === "stock" ? "Stock photo added" : "New image added", lines: ["It's now the featured image"] };
    case "update": return { title: "Saved", lines: [] };
    case "delete": return { title: "Deleted", lines: [] };
    default: return { title: "Done", lines: Object.entries(d).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`) };
  }
}

export function ActionButton({ url, label, body, primary, danger, mark, confirm: ask, reload }: { url: string; label: string; body?: unknown | (() => unknown); primary?: boolean; danger?: boolean; mark?: boolean; confirm?: string; reload?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ ok: boolean; s: Summary } | null>(null);
  const router = useRouter();
  const action = url.split("/").pop() ?? "";

  async function run() {
    if (ask && !window.confirm(ask)) return;
    setBusy(true); setOut(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify((typeof body === "function" ? (body as () => unknown)() : body) ?? {}) });
      const text = await res.text();
      let data: Record<string, unknown> = {};
      try { data = JSON.parse(text); } catch { /* html error page */ }
      if (!res.ok) {
        const msg = typeof data.error === "string" ? data.error : res.status === 404 ? "This feature isn't available yet. Wait a minute for the latest update to finish deploying, then try again." : `The server returned an error (${res.status}).`;
        setOut({ ok: false, s: { title: "That didn't work", lines: [msg.slice(0, 400)] } });
      } else {
        const s = describe(action, data);
        const failed = Array.isArray(data.results) && (data.results as string[]).length > 0 && (data.results as string[]).every((r) => r.startsWith("ERROR"));
        setOut({ ok: !failed, s });
        if (reload) setTimeout(() => window.location.reload(), 1200); else router.refresh();
      }
    } catch (e) { setOut({ ok: false, s: { title: "Couldn't reach the server", lines: [String(e)] } }); }
    setBusy(false);
  }
  return (
    <span style={{ display: "contents" }}>
      <button className={`${primary ? "primary" : ""} ${mark ? "mark" : ""} ${danger ? "danger" : ""} ${busy ? "btn-spin" : ""}`} onClick={run} disabled={busy}>{busy ? "Working" : label}</button>
      {out && (
        <div className={`result ${out.ok ? "ok" : "err"}`} style={{ flexBasis: "100%" }}>
          <strong>{out.s.title}</strong>
          {out.s.lines.length > 0 && <ul>{out.s.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
        </div>
      )}
    </span>
  );
}
