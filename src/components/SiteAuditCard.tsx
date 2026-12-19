"use client";
import { useState } from "react";

interface Item { id: string; label: string; status: "pass" | "warn" | "fail" | "info"; detail: string }
const BADGE: Record<Item["status"], { cls: string; text: string }> = { pass: { cls: "ok", text: "Good" }, warn: { cls: "attn", text: "Check" }, fail: { cls: "bad", text: "Problem" }, info: { cls: "", text: "Note" } };

export function SiteAuditCard({ siteId }: { siteId: string }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function run() {
    setBusy(true); setErr("");
    try {
      const res = await fetch(`/api/sites/${siteId}/site-audit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? `Error ${res.status}`);
      setItems(j.items);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  const bad = items?.filter((i) => i.status === "fail").length ?? 0;
  const warn = items?.filter((i) => i.status === "warn").length ?? 0;
  return (
    <div className="card">
      <div className="row between">
        <div><strong>Can search engines and AI assistants read your site?</strong><p className="muted" style={{ margin: "4px 0 0", maxWidth: "60ch" }}>Checks for walls that block crawlers (like a "checking your browser" page), robots.txt rules, your sitemap, and what Google actually sees on your latest post.</p></div>
        <button className="primary" disabled={busy} onClick={run}>{busy ? "Checking" : items ? "Check again" : "Check my site"}</button>
      </div>
      {err && <p className="result err">{err}</p>}
      {items && (
        <>
          <p className="muted" style={{ margin: "14px 0 6px" }}>{bad === 0 && warn === 0 ? "No problems found." : `${bad} problem${bad === 1 ? "" : "s"}, ${warn} to check.`}</p>
          <ul className="auditlist">
            {[...items].sort((a, b) => ["fail", "warn", "info", "pass"].indexOf(a.status) - ["fail", "warn", "info", "pass"].indexOf(b.status)).map((i) => (
              <li key={i.id}><span className={`badge ${BADGE[i.status].cls}`}>{BADGE[i.status].text}</span><span><strong>{i.label}</strong><br /><span className="muted">{i.detail}</span></span></li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
