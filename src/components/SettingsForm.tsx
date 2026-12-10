"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Site } from "@/lib/types";
import { JUSTIN_FACTS, DEFAULT_DISCLAIMERS, DISCLAIMER_PAGE } from "@/lib/persona";

const lines = (s: string) => s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);

export function SettingsForm({ site }: { site: Site }) {
  const [msg, setMsg] = useState("");
  const [defCat, setDefCat] = useState(String(site.default_category_id ?? ""));
  const [cats, setCats] = useState<{ id: number; path: string; uncategorized: boolean }[] | null>(null);
  const router = useRouter();
  const [facts, setFacts] = useState((site.author_facts ?? []).join("\n"));
  const dis = { ...DEFAULT_DISCLAIMERS, ...(site.disclaimers ?? {}) };
  useEffect(() => {
    fetch(`/api/sites/${site.id}/categories`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
      .then((r) => r.json()).then((j) => setCats(j.categories ?? [])).catch(() => setCats([]));
  }, [site.id]);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {
      wp_url: String(f.get("wp_url") || "").trim().replace(/\/+$/, ""), wp_user: String(f.get("wp_user") || "").trim(),
      niche: f.get("niche"), voice_prompt: f.get("voice_prompt"), image_style: f.get("image_style"),
      publish_mode: f.get("publish_mode"), cadence_per_month: Number(f.get("cadence_per_month")),
      seo_plugin: f.get("seo_plugin"), gsc_property: String(f.get("gsc_property") || "") || null,
      default_category_id: defCat ? Number(defCat) : null,
      title_suffix: String(f.get("title_suffix") || ""), min_link_similarity: Number(f.get("min_link_similarity")) || 0.6,
      link_excludes: lines(String(f.get("link_excludes"))), author_facts: String(f.get("author_facts") || "").split("\n").map((x) => x.trim()).filter(Boolean),
      columns: lines(String(f.get("columns"))).map((n) => ({ name: n, clusters: (site.columns ?? []).find((c) => c.name === n)?.clusters ?? [] })),
      disclaimers: { general: String(f.get("dis_general") || ""), money: String(f.get("dis_money") || ""), health: String(f.get("dis_health") || "") },
      seed_topics: lines(String(f.get("seed_topics"))), example_urls: lines(String(f.get("example_urls"))),
    };
    if (f.get("wp_app_pass")) body.wp_app_pass = f.get("wp_app_pass");
    const res = await fetch(`/api/sites/${site.id}/update`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = res.ok ? await res.json().catch(() => ({})) : null;
    setMsg(res.ok ? (j?.warning ?? "Saved") : "Error: " + (await res.text()));
    router.refresh();
  }
  return (
    <form onSubmit={save} className="card formcard">
      <div className="grid2">
        <div><label>WordPress URL (must start with https://)</label><input name="wp_url" defaultValue={site.wp_url} /></div>
        <div><label>WordPress username</label><input name="wp_user" defaultValue={site.wp_user} /></div>
        <div><label>Niche (one line)</label><input name="niche" defaultValue={site.niche} /></div>
        <div><label>Seed topics (comma or newline)</label><input name="seed_topics" defaultValue={site.seed_topics.join(", ")} /></div>
        <div><label>Publish mode</label>
          <select name="publish_mode" defaultValue={site.publish_mode}>
            <option value="batch_preview">Batch preview (review first)</option>
            <option value="autopilot">Autopilot (auto-approve)</option>
          </select></div>
        <div><label>Posts per month (30 = daily)</label><input type="number" name="cadence_per_month" min={1} max={90} defaultValue={site.cadence_per_month} /></div>
        <div><label>SEO plugin</label>
          <select name="seo_plugin" defaultValue={site.seo_plugin}>
            <option value="none">None / not sure</option><option value="yoast">Yoast</option><option value="rankmath">Rank Math</option>
          </select></div>
        <div>
          <label>Backup category</label>
          <select value={defCat} onChange={(e) => setDefCat(e.target.value)} aria-label="Backup category">
            <option value="">None (the AI chooses each time)</option>
            {defCat && cats && !cats.some((c) => String(c.id) === defCat) && <option value={defCat}>Category {defCat}</option>}
            {(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.path}</option>)}
          </select>
          <p className="muted" style={{ margin: "6px 0 0" }}>Every article gets its own category automatically. This is only the backup if the AI can't decide.</p>
        </div>
        <div><label>Search Console property</label><input name="gsc_property" placeholder="sc-domain:example.com" defaultValue={site.gsc_property ?? ""} /></div>
        <div><label>New WP Application Password (leave blank to keep)</label><input name="wp_app_pass" type="password" autoComplete="off" /></div>
      </div>
      <label>Brand voice and rules</label><textarea name="voice_prompt" defaultValue={site.voice_prompt} />
      <label>Example post URLs (tone reference)</label><input name="example_urls" defaultValue={site.example_urls.join(", ")} />
      <label>Image style</label><input name="image_style" defaultValue={site.image_style} />
      <h3 style={{ marginTop: 26 }}>Author profile</h3>
      <p className="muted" style={{ margin: "0 0 6px" }}>These facts are the only first-person experience the writer may use. Nothing else about the author is invented. One fact per line.</p>
      <textarea name="author_facts" rows={8} value={facts} onChange={(e) => setFacts(e.target.value)} />
      <p className="row"><button type="button" className="sm" onClick={() => setFacts(JUSTIN_FACTS.join("\n"))}>Load the Justin Goode profile</button></p>
      <h3 style={{ marginTop: 26 }}>Columns</h3>
      <p className="muted" style={{ margin: "0 0 6px" }}>The calendar rotates through these so no two days in a row are the same kind of article. After changing them, press "Sort topics into columns" on the Plan page.</p>
      <input name="columns" defaultValue={(site.columns?.length ? site.columns.map((c) => c.name) : ["Travel", "Health", "Tech", "Advice"]).join(", ")} />
      <h3 style={{ marginTop: 26 }}>Titles and links</h3>
      <div className="grid2">
        <div><label>Title ending (optional, counts toward Google's 60 character limit)</label><input name="title_suffix" placeholder=" - Just Good" defaultValue={site.title_suffix ?? ""} /><p className="muted" style={{ margin: "6px 0 0" }}>Leave blank to give the whole title to the headline. WordPress or Rank Math may add the site name on its own.</p></div>
        <div><label>How related a post must be to get a link (0.5 to 0.9)</label><input name="min_link_similarity" type="number" step="0.05" min="0.4" max="0.95" defaultValue={site.min_link_similarity ?? 0.6} /><p className="muted" style={{ margin: "6px 0 0" }}>Higher means fewer, better links. No link is better than a weak one.</p></div>
      </div>
      <label>Never link to (words in the address or title, comma or newline)</label><textarea name="link_excludes" rows={2} defaultValue={(site.link_excludes ?? []).join(", ")} />
      <h3 style={{ marginTop: 26 }}>Disclaimers</h3>
      <p className="muted" style={{ margin: "0 0 6px" }}>Added to the end of articles that touch money or health. This is general wording, not legal advice. Have a lawyer in your country review it.</p>
      <label>Money articles</label><textarea name="dis_money" rows={3} defaultValue={dis.money} />
      <label>Health and fitness articles</label><textarea name="dis_health" rows={3} defaultValue={dis.health} />
      <label>General note</label><textarea name="dis_general" rows={2} defaultValue={dis.general} />
      <p className="row"><button type="button" className="sm" onClick={() => navigator.clipboard.writeText(DISCLAIMER_PAGE).then(() => setMsg("Disclaimer page text copied. Paste it into a new WordPress page called Disclaimer."))}>Copy the full disclaimer page text</button></p>
      <p className="row" style={{ marginTop: 20 }}><button className="primary">Save settings</button><span className="muted">{msg}</span></p>
    </form>
  );
}
