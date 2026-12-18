"use client";
import { useMemo, useState } from "react";
import { checkSeo } from "@/lib/seoCheck";

export const scoreClass = (n: number) => (n >= 80 ? "ok" : n >= 60 ? "warn" : "bad");

/** Live SEO and AI-readiness checklist. Recalculates as you type. */
export function SeoPanel({ keyword, title, slug, meta, html, domain, facts = [] }: { keyword: string; title: string; slug: string; meta: string; html: string; domain: string; facts?: string[] }) {
  const [showAll, setShowAll] = useState(false);
  const r = useMemo(() => checkSeo({ keyword, title, slug, metaDesc: meta, html, domain, facts }), [keyword, title, slug, meta, html, domain, facts]);
  const failing = r.checks.filter((c) => !c.ok).sort((a, b) => b.weight - a.weight);
  const passing = r.checks.filter((c) => c.ok);
  const Group = ({ g, label }: { g: "seo" | "geo" | "quality"; label: string }) => {
    const rows = (showAll ? r.checks : failing).filter((c) => c.group === g);
    if (!rows.length) return null;
    return (
      <div style={{ marginTop: 14 }}>
        <p className="railtitle" style={{ marginBottom: 6 }}>{label}</p>
        <ul className="checklist">{rows.map((c) => (
          <li key={c.id} className={c.ok ? "pass" : "fail"}><span className="mark2">{c.ok ? "✓" : "✕"}</span><span><strong>{c.label}</strong><span className="muted"> {c.detail}</span></span></li>
        ))}</ul>
      </div>
    );
  };
  return (
    <div className="card">
      <div className="row between" style={{ marginBottom: 6 }}>
        <p className="railtitle" style={{ margin: 0 }}>SEO and AI-readiness check</p>
        <span className="muted">Focus keyword: <strong>{keyword || "none"}</strong> &nbsp;·&nbsp; {r.words.toLocaleString()} words</span>
      </div>
      <div className="row" style={{ gap: 14, margin: "10px 0 4px" }}>
        <div className={`scorebox ${scoreClass(r.seo)}`}><b>{r.seo}</b><span>SEO score</span></div>
        <div className={`scorebox ${scoreClass(r.geo)}`}><b>{r.geo}</b><span>AI score (GEO)</span></div>
        <div className={`scorebox ${scoreClass(r.quality)}`}><b>{r.quality}</b><span>Quality</span></div>
        <p className="muted" style={{ margin: 0, flex: 1, minWidth: 200 }}>{failing.length === 0 ? "Everything passes. This article is well set up for search engines and AI assistants." : `${failing.length} thing${failing.length === 1 ? "" : "s"} to improve. The most important are listed first.`}</p>
      </div>
      <Group g="seo" label="Search engines (SEO)" />
      <Group g="geo" label="AI assistants (GEO)" />
      <Group g="quality" label="Honesty and quality" />
      {passing.length > 0 && <button className="sm" style={{ marginTop: 14 }} onClick={() => setShowAll(!showAll)}>{showAll ? "Hide passing checks" : `Show ${passing.length} passing checks`}</button>}
    </div>
  );
}
