// Can search engines and AI assistants actually reach and read this blog?
import type { Site } from "./types";

export type Status = "pass" | "warn" | "fail" | "info";
export interface AuditItem { id: string; label: string; status: Status; detail: string }

const UA = "Mozilla/5.0 (compatible; SeoGeoEngineAudit/1.0)";

async function get(url: string, ms = 15000): Promise<{ status: number; headers: Headers; text: string } | null> {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,*/*" }, redirect: "follow", signal: ctl.signal });
    clearTimeout(t);
    return { status: res.status, headers: res.headers, text: (await res.text()).slice(0, 400_000) };
  } catch { return null; }
}

const CHALLENGE = /just a moment|checking your browser|verifying you are human|attention required|security checkpoint|verify you are a human|enable javascript and cookies/i;

/** Does this robots.txt block the given crawler from the whole site? */
export function robotsBlocks(txt: string, agent: string): boolean {
  const groups: { agents: string[]; rules: { type: string; path: string }[] }[] = [];
  let cur: (typeof groups)[number] | null = null; let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim(); if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") { if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(val.toLowerCase()); lastWasAgent = true; }
    else if ((key === "disallow" || key === "allow") && cur) { cur.rules.push({ type: key, path: val }); lastWasAgent = false; }
    else lastWasAgent = false;
  }
  const a = agent.toLowerCase();
  const g = groups.find((x) => x.agents.some((n) => n === a || (n !== "*" && a.includes(n)))) ?? groups.find((x) => x.agents.includes("*"));
  if (!g) return false;
  const blocksAll = g.rules.some((r) => r.type === "disallow" && r.path === "/");
  const allowsRoot = g.rules.some((r) => r.type === "allow" && (r.path === "/" || r.path === ""));
  return blocksAll && !allowsRoot;
}

const SEARCH_BOTS = ["Googlebot", "Bingbot"];
const ANSWER_BOTS = ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot"];
const TRAINING_BOTS = ["GPTBot", "ClaudeBot", "CCBot", "Google-Extended", "Applebot-Extended"];

export async function auditSite(site: Pick<Site, "wp_url" | "domain">, latest?: { link: string; metaDesc: string } | null): Promise<AuditItem[]> {
  const items: AuditItem[] = [];
  const add = (id: string, label: string, status: Status, detail: string) => items.push({ id, label, status, detail });
  const origin = new URL(site.wp_url).origin;

  add("https", "Site uses HTTPS", origin.startsWith("https://") ? "pass" : "fail", origin.startsWith("https://") ? "Secure address." : "Search engines and AI assistants strongly prefer https. Move the site to https.");

  const home = await get(origin + "/");
  if (!home) add("reach", "Site can be reached by automated visitors", "fail", "The check could not load your home page at all. A firewall may be blocking servers, or the site is down.");
  else {
    const challenged = home.status === 403 || home.status === 429 || home.status === 503 || /challenge/i.test(home.headers.get("cf-mitigated") ?? "") || CHALLENGE.test(home.text.slice(0, 5000));
    add("challenge", "No 'checking your browser' wall for automated visitors", challenged ? "fail" : "pass",
      challenged ? `Automated visitors get a security page instead of your content (status ${home.status}). Search engines and AI crawlers may be blocked too. Allow known crawlers or lower the security level in Cloudflare or Hostinger.` : "Automated visitors can read your home page.");
  }

  const robots = await get(origin + "/robots.txt");
  const rtxt = robots && robots.status === 200 ? robots.text : "";
  if (!robots || robots.status !== 200) add("robots", "robots.txt found", "warn", "No robots.txt was found. That is allowed, but a simple one that lists your sitemap helps.");
  else {
    const se = SEARCH_BOTS.filter((b) => robotsBlocks(rtxt, b));
    add("robots-search", "Search engines are allowed in", se.length ? "fail" : "pass", se.length ? `robots.txt blocks ${se.join(", ")}. Your posts cannot appear in those search engines.` : "Google and Bing are allowed.");
    const ans = ANSWER_BOTS.filter((b) => robotsBlocks(rtxt, b));
    add("robots-answer", "AI answer engines are allowed in", ans.length ? "warn" : "pass", ans.length ? `robots.txt blocks ${ans.join(", ")}. Those assistants cannot read your pages to cite them.` : "ChatGPT search, Perplexity and similar answer engines are allowed.");
    const tr = TRAINING_BOTS.filter((b) => robotsBlocks(rtxt, b));
    add("robots-training", "AI training crawlers", "info", tr.length ? `Blocked: ${tr.join(", ")}. Blocking training crawlers is a choice and does not by itself stop assistants from citing you.` : "Not blocked.");
  }

  const smUrls = [...(rtxt.matchAll(/^\s*sitemap:\s*(\S+)/gim)).map((m) => m[1]), origin + "/sitemap_index.xml", origin + "/wp-sitemap.xml", origin + "/sitemap.xml"];
  let sm = "";
  for (const u of [...new Set(smUrls)].slice(0, 4)) { const r = await get(u, 10000); if (r && r.status === 200 && /<(urlset|sitemapindex)/i.test(r.text)) { sm = u; break; } }
  add("sitemap", "Sitemap is available", sm ? "pass" : "warn", sm ? `Found at ${sm}.` : "No sitemap found. Turn on the sitemap in your SEO plugin and submit it in Search Console and Bing Webmaster Tools.");

  const llms = await get(origin + "/llms.txt", 8000);
  add("llms", "llms.txt (optional)", "info", llms && llms.status === 200 && !CHALLENGE.test(llms.text.slice(0, 2000)) ? "Found." : "Not present. It is optional and not widely used by assistants yet.");

  if (!latest) add("post", "Latest post on your site", "info", "Publish a post with this tool, then run the check again to inspect a live page.");
  else {
    const page = await get(latest.link);
    if (!page || page.status !== 200) add("post", "Latest post loads", "fail", `The post at ${latest.link} did not load (${page ? `status ${page.status}` : "no response"}).`);
    else {
      const h = page.text;
      const desc = (h.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) ?? h.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i) ?? [])[1] ?? "";
      const norm = (s: string) => s.replace(/&#?\w+;/g, "").replace(/\s+/g, " ").trim().toLowerCase();
      const ours = norm(latest.metaDesc).slice(0, 60);
      add("post-desc", "Your description is what Google sees", desc && ours && norm(desc).includes(ours) ? "pass" : desc ? "fail" : "fail",
        desc ? (norm(desc).includes(ours) ? "The live page shows the description written by this tool." : "The live page shows a different description than the one this tool wrote. The SEO plugin did not save it. Fix the SEO connection in Settings.") : "The live page has no meta description at all.");
      add("post-noindex", "Page is allowed in search results", /<meta[^>]+name=["']robots["'][^>]*noindex/i.test(h) ? "fail" : "pass", /<meta[^>]+name=["']robots["'][^>]*noindex/i.test(h) ? "The page is marked noindex, so search engines will not list it." : "Not marked noindex.");
      add("post-canonical", "Has a canonical address", /<link[^>]+rel=["']canonical["']/i.test(h) ? "pass" : "warn", /<link[^>]+rel=["']canonical["']/i.test(h) ? "Present." : "No canonical link found.");
      add("post-og", "Has a social sharing image", /<meta[^>]+property=["']og:image["']/i.test(h) ? "pass" : "warn", /<meta[^>]+property=["']og:image["']/i.test(h) ? "Present." : "No og:image. Shares and AI previews will have no picture. Set a featured image or a default social image.");
      const ld = [...h.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join(" ");
      add("post-schema", "Structured data (Article)", /"@type"\s*:\s*"?\[?"?(Article|BlogPosting|NewsArticle)/i.test(ld) ? "pass" : "warn", /Article|BlogPosting/i.test(ld) ? "Article data is present." : "No Article structured data found. Turn it on in your SEO plugin.");
      add("post-faq", "FAQ structured data", /FAQPage/i.test(ld) ? "pass" : "info", /FAQPage/i.test(ld) ? "Present. AI assistants can read your questions and answers." : "Not found on this page. WordPress may be removing it; check that your account can post unfiltered HTML.");
    }
  }
  return items;
}
