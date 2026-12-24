// A tiny stand-in for Supabase, Gemini and WordPress, for tests only. node tests/mock.mjs [port]
import http from "node:http";
export const T = { sites: [], keywords: [], articles: [], internal_link_index: [], job_runs: [], geo_prompts: [] };
export const log = { prompts: [], wp: [] };
let n = 1;
export const ANSWERS = ["I fly AirAsia from Incheon to Kuala Lumpur about six times a year and I always pay for the aisle seat, because at 6'2\" my knees touch the seat in front.", "In March 2024 my flight sat on the tarmac for 3 hours and my left knee locked up. I stood in the galley and the crew were kind about it.", "I used to buy the window seat to sleep. I stopped after that flight. I would rather be bumped by the cart than be stuck.", "People say exit rows are always best. On the short hop I find them cold, and you cannot keep a bag at your feet.", "If you are under six feet, save your money and take the free seat."];
export const PAGE = { url: "https://www.example-aviation.gov/seat-guide", title: "Seat pitch guide", text: ("Airlines publish the distance between rows. " + "On most narrow-body aircraft the standard seat pitch is between 28 and 31 inches according to airline seat maps. " + "Passengers should move around the cabin when it is safe to do so. ").repeat(4) };
const val = (row, path) => { const m = path.match(/^(\w+)->>?(\w+)$/); const v = m ? row[m[1]]?.[m[2]] : row[path]; return path.includes("->>") && v !== undefined && v !== null ? String(v) : v; };
function test(row, key, expr) {
  let neg = false, e = expr; if (e.startsWith("not.")) { neg = true; e = e.slice(4); }
  const [op, ...r] = e.split("."); const x = r.join("."), v = val(row, key); let ok = true;
  if (op === "eq") ok = String(v) === x; else if (op === "neq") ok = String(v ?? "") !== x; else if (op === "is") ok = x === "null" ? v == null : String(v) === x;
  else if (op === "in") ok = x.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, "")).includes(String(v));
  else if (op === "gte") ok = typeof v === "number" ? v >= +x : v != null && String(v) >= x; else if (op === "lte") ok = v != null && String(v) <= x; else if (op === "gt") ok = v != null && String(v) > x;
  return neg ? !ok : ok;
}
export function gemini(p) {
  if (p.includes("web pages a careful journalist")) return JSON.stringify([PAGE.url, "https://www.reddit.com/r/flying/x", "https://made-up.example.org/none"]);
  if (p.includes("copy the exact sentence")) return JSON.stringify([{ page: 1, fact: "Standard pitch on narrow-body aircraft is usually 28 to 31 inches.", quote: "On most narrow-body aircraft the standard seat pitch is between 28 and 31 inches according to airline seat maps." }, { page: 1, fact: "Tall people pay 40 percent more.", quote: "Tall people pay 40 percent more for every single seat they buy." }]);
  if (p.includes("interviewing the author")) return JSON.stringify(["What do you do on a flight like this, step by step?", "Tell me about one flight, where and when?", "What did you change your mind about?", "Which common advice do you disagree with?", "Who should not copy you?"]);
  if (p.includes("Suggest 14 article topics")) return JSON.stringify([{ topic: "Working a full day from Kuala Lumpur coffee shops", column: "Travel" }, { topic: "Kettlebells after a red-eye flight", column: "Health" }]);
  if (p.includes("Plan the article")) return JSON.stringify({ title: "Why I Pay for the Aisle Seat Every Time", meta_description: "A tall frequent flyer explains why the aisle seat is worth paying for on budget airlines, when the exit row is not, and who should skip the fee.", angle: "Being able to stand beats legroom.", take: "I used to buy the window seat to sleep. I stopped after that flight. I would rather be bumped by the cart than be stuck.", image_prompt: "a plane aisle", sections: [{ h2: "The flight that changed my seat", point: "tarmac story", answers: [2, 3] }, { h2: "What the seat numbers tell you", point: "pitch", answers: [1], facts: [1] }, { h2: "When to keep your money", point: "who should not", answers: [4, 5] }] });
  if (p.includes("Write only part 1")) return "<p>I fly AirAsia from Incheon to Kuala Lumpur about six times a year, and my knees touch the seat in front. Here is why I pay for the aisle.</p><h2>The flight that changed my seat</h2><p>In March 2024 my flight sat on the tarmac for 3 hours and my left knee locked up. I stood in the galley. I bought a house in Lisbon for sixty thousand euros last year.</p>";
  if (p.includes("Write only part 2")) return `<h2>What the seat numbers tell you</h2><p>Most narrow-body seats have <a href="${PAGE.url}">28 to 31 inches of pitch</a>. A study of 4,512 flyers proved it. See <a href="https://spam.example.net/buy">this shop</a> too.</p>`;
  if (p.includes("Write only part 3")) return "<h2>When to keep your money</h2><p>If you are under six feet, take the free seat. On a short hop I find exit rows cold, and you cannot keep a bag at your feet.</p>";
  if (p.includes("Edit this draft as a strict editor")) return p.slice(p.lastIndexOf("\n\n<p>")).replace(/ A study of 4,512 flyers proved it\./, "").trim();
  if (p.includes("strict Google search quality rater")) return JSON.stringify({ score: 8, issues: [] });
  if (p.includes("categor")) return JSON.stringify({ id: 3, name: "Travel", reason: "fits" });
  return "[]";
}
export function start(port) {
  const srv = http.createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
    const u = new URL(req.url, "http://x"); const json = (d, s = 200, h = {}) => { res.writeHead(s, { "content-type": "application/json", ...h }); res.end(JSON.stringify(d)); };
    if (u.pathname.startsWith("/gem/")) {
      const J = JSON.parse(b || "{}");
      if (u.pathname.includes("batchEmbed")) return json({ embeddings: J.requests.map((_, i) => ({ values: Array.from({ length: 8 }, (_, k) => (k === i % 8 ? 1 : 0.01 * i)) })) });
      if (u.pathname.includes("embedContent")) { const h = [...JSON.stringify(J)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); return json({ embedding: { values: Array.from({ length: 8 }, (_, k) => ((h >> k) & 1 ? 1 : -1)) } }); }
      const p = J.contents[0].parts[0].text; log.prompts.push(p); return json({ candidates: [{ content: { parts: [{ text: gemini(p) }] }, groundingMetadata: {} }] });
    }
    if (u.pathname.startsWith("/claude/")) { // stands in for the Claude API
      const J = JSON.parse(b); log.claude = log.claude ?? []; log.claude.push(J);
      if (log.claudeDown) return json({ type: "error", error: { type: "authentication_error", message: "invalid key" } }, 401);
      return json({ id: "m", type: "message", role: "assistant", model: J.model, stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: "Here you go:\n" + gemini(J.messages[0].content) }] });
    }
    if (u.pathname.startsWith("/wp/")) {
      const d = b && /json/.test(req.headers["content-type"] ?? "") ? JSON.parse(b) : null; log.wp.push({ m: req.method, p: u.pathname, d });
      if (u.pathname.endsWith("/categories")) return json([{ id: 3, name: "Travel", slug: "travel", parent: 0, count: 3 }]);
      if (u.pathname.endsWith("/media")) return json({ id: 900 + n++, source_url: "https://blog.test/photo.jpg" });
      if (/\/posts\/\d+$/.test(u.pathname)) return json({ id: 55, slug: "jet-lag-plan", link: "https://blog.test/jet-lag-plan/", status: "publish", title: { raw: "Jet Lag, Handled", rendered: "Jet Lag, Handled" }, content: { raw: "<p>Old text.</p>", rendered: "<p>Old text.</p>" }, meta: {} });
      if (u.pathname.endsWith("/posts") && req.method === "POST") return json({ id: 777, slug: d?.slug, status: "publish", link: "https://blog.test/new/", meta: {} });
      if (u.pathname.endsWith("/posts")) return json(u.searchParams.get("slug") ? [] : [{ id: 55, slug: "jet-lag-plan", date: "2026-11-25T00:00:00", link: "https://blog.test/jet-lag-plan/", title: { rendered: "Jet Lag, Handled" }, excerpt: { rendered: "x" }, content: { rendered: "<p>Old text here.</p>" } }]);
      return json({});
    }
    if (u.pathname.includes("/rpc/")) return json([]);
    const t = u.pathname.split("/").pop(), rows = T[t] ?? (T[t] = []); const f = [...u.searchParams].filter(([k]) => !["select", "order", "limit", "offset", "on_conflict", "columns"].includes(k));
    const one = /pgrst\.object/.test(req.headers.accept ?? ""); let hit = rows.filter((r) => f.every(([k, e]) => test(r, k, e)));
    if (req.method === "POST") { const add = [].concat(JSON.parse(b)).map((r) => { const ex = u.searchParams.get("on_conflict") && rows.find((y) => u.searchParams.get("on_conflict").split(",").every((k) => y[k] === r[k])); if (ex) { Object.assign(ex, r); return ex; } const x = { id: `${t[0]}${n++}`, created_at: new Date(1.7e12 + n * 1000).toISOString(), material: {}, ...(t === "keywords" ? { status: "new", priority: 5, cluster: null, scheduled_date: null } : {}), ...(t === "articles" ? { html_body: "", slug: "", meta_desc: "", sources: [], provenance: {} } : {}), ...r }; rows.push(x); return x; }); hit = add; }
    else if (req.method === "PATCH") hit.forEach((r) => Object.assign(r, JSON.parse(b))); else if (req.method === "DELETE") T[t] = rows.filter((r) => !hit.includes(r));
    const total = hit.length; const lim = +u.searchParams.get("limit") || 0; if (lim) hit = hit.slice(0, lim);
    if (req.method === "HEAD") { res.writeHead(200, { "content-range": `0-0/${total}` }); return res.end(); }
    if (one) return hit.length ? json(hit[0]) : json({ message: "no rows", code: "PGRST116" }, 406);
    json(hit, 200, { "content-range": `0-${Math.max(0, hit.length - 1)}/${total}` });
  }); });
  return new Promise((ok) => srv.listen(port, () => ok(srv)));
}
export const seed = (port, enc) => { T.sites.push({ id: "s1", name: "Just Good", domain: "blog.test", wp_url: `http://localhost:${port}/wp`, wp_user: "u", wp_app_pass_enc: enc, niche: "Travel and living well", seed_topics: ["travel"], voice_prompt: "", example_urls: [], image_style: "photo", publish_mode: "batch_preview", cadence_per_month: 12, seo_plugin: "none", default_category_id: 3, gsc_property: null, author_facts: ["Is 6'2\" and flies budget carriers in economy."], columns: [{ name: "Travel", clusters: ["Flights"] }, { name: "Health", clusters: ["Training"] }], publish_days: [1, 3, 5], link_excludes: [] });
  for (const [phrase, cluster, priority] of [["aisle seat budget airline tall", "Flights", 10], ["kettlebell hotel room", "Training", 9], ["carry on only for two weeks", "Flights", 9]]) T.keywords.push({ id: `k${n++}`, site_id: "s1", phrase, cluster, priority, status: "new", intent: "informational", trend_score: 1, scheduled_date: null, material: {}, created_at: "2026-12-01" }); };
