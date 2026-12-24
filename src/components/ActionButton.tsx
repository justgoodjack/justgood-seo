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
    case "ideas":
      return num("added") ? { title: `Added ${plural(num("added"), "topic")} from your own experience`, lines: [...((d.ideas as string[]) ?? []), "Go to Interview to start on them."] } : { title: "No new ideas this time", lines: ["Add more detail to your author profile in Settings, then try again."] };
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
    case "assign-categories":
      return num("checked") === 0 ? { title: "Every draft already has a category", lines: [] } : { title: `Picked a category for ${plural(num("assigned"), "draft")}`, lines: [...(num("undecided") ? [`${num("undecided")} couldn't be decided. Open them and choose by hand.`] : []), "You can change any of them on the article."] };
    case "generate":
    case "publish-due": {
      const rows = (d.results as string[] | undefined) ?? [];
      if (!rows.length) return { title: "Nothing is due to publish today", lines: [] };
      const lines = rows.map((r) => {
        const [kind, , ...rest] = r.split(":"), text = rest.join(":");
        switch (kind) {
          case "ERROR": return `Problem: ${text}`;
          case "published": return `Published ${text}`;
          case "refresh": return `Rewrote: ${text}`;
          case "skipped": return `Not written, too close to something you have: ${text}`;
          case "BLOCKED": return `Not published: ${text}`;
          case "moved": return `Held for ${text}, so two articles don't go out on one day`;
          case "idle": case "later": return text;
          default: return `Wrote: ${text}`;
        }
      });
      const good = rows.filter((r) => /^(draft|refresh|published):/.test(r)).length, bad = rows.filter((r) => /^(ERROR|BLOCKED)/.test(r)).length;
      return { title: good ? (action === "generate" ? `Wrote ${plural(good, "article")}` : `Published ${plural(good, "article")}`) : bad ? "That didn't work" : action === "generate" ? "Nothing to write yet" : "Nothing published", lines };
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
