// Run: npx tsx tests/writer.test.ts  (fake Gemini, no network)
import http from "node:http";
let f = 0; const ok = (n: string, c: boolean, x = "") => { if (!c) f++; console.log(`${c ? "PASS" : "FAIL"}  ${n} ${x}`); };
const prompts: string[] = [];
const sec = (h: string, extra = "") => `<h2>${h}</h2><p>Sleep timing matters. Keep wake times steady within 30 minutes. ${extra}</p>`;
const srv = http.createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
  const p = JSON.parse(b).contents[0].parts[0].text as string; let out = ""; prompts.push(p);
  if (p.includes("Plan (do not write)")) out = JSON.stringify({ title: "Fix Your Sleep Schedule in Three Weeks", meta_description: "A sleep schedule plan.", image_prompt: "bedroom", sections: [1, 2, 3, 4].map((n) => ({ h2: `Step ${n} for a steady sleep schedule`, point: "p" })), faq: [] });
  else if (p.includes("Write ONLY section")) out = sec(p.match(/<h2>(.*?)<\/h2>/)![1], "When I first downsized into a city apartment with 700 square feet, my gym membership cost sixty dollars a month. I keep a notebook and write morning pages by hand.");
  else if (p.includes("Write the FAQ")) out = "[]";
  res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: out }] }, groundingMetadata: {} }] })); }); }).listen(5293, async () => {
  Object.assign(process.env, { GEMINI_BASE_URL: "http://localhost:5293", GEMINI_API_KEY: "x", GEMINI_MODEL: "m" });
  const { writeArticle } = await import("../src/lib/writer");
  const { JUSTIN_FACTS } = await import("../src/lib/persona");
  const site: any = { name: "JG", domain: "x.com", niche: "life", voice_prompt: "", example_urls: [], image_style: "photo", author_facts: JUSTIN_FACTS };
  const d = await writeArticle(site, "sleep schedule", [], "", undefined, { recentShapes: [] });
  ok("an invented anecdote in a section is removed", !/downsized|sixty dollars/.test(d.html));
  ok("a true author fact is kept", /notebook/.test(d.html));
  ok("the shape is recorded in the article", /<!--jg-shape:[a-z-]+-->/.test(d.html));
  ok("the writer is given at most 2 author facts, not the whole biography", (() => { const p = prompts.find((x) => x.includes("AUTHOR FACTS"))!; return (p.match(/\n- /g) ?? []).length <= 4; })());
  ok("every prompt carries a structure instruction", prompts.filter((x) => x.includes("Write ONLY section")).every((x) => /STRUCTURE:/.test(x)));
  const withFaq = (d.html.match(/Frequently Asked/g) ?? []).length;
  const shapeId = d.html.match(/jg-shape:([a-z-]+)/)![1];
  ok("FAQ presence follows the chosen shape", (shapeId === "checklist" || shapeId === "plan") ? withFaq === 0 : true, `${shapeId}, faq=${withFaq}`);
  console.log(f ? `\n${f} FAILED` : "\nALL PASSED"); process.exit(f ? 1 : 0);
});
