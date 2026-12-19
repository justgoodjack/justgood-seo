// Run: npx tsx tests/quality.test.ts
import { stripUnsupportedExperience, isExperienceClaim, pickFacts } from "../src/lib/experience";
import { pickShape, SHAPES, readShape, shapeMarker } from "../src/lib/shapes";
import { getTake, setTake } from "../src/lib/take";
import { enforceSeo } from "../src/lib/seoFix";
import { checkSeo, HARD_CHECKS, AUTOPILOT_HARD } from "../src/lib/seoCheck";
import { JUSTIN_FACTS } from "../src/lib/persona";
import { parseValueNote, valueNote } from "../src/lib/value";

let f = 0; const ok = (n: string, c: boolean, x = "") => { if (!c) f++; console.log(`${c ? "PASS" : "FAIL"}  ${n} ${x}`); };

// The exact invented sentences found on the live site
const INVENTED = [
  "When I first downsized into a city apartment with less than 700 square feet of total living area, my commercial gym membership was costing me sixty dollars a month.",
  "Over the past two years, I have tested dozens of software applications promising to revolutionize my workday.",
  "A few years ago, I decided to do a weekend unplug.",
  "For years, I struggled through eight-hour writing days feeling like an oversized adult crammed into a grade-school desk.",
  "I bought into that philosophy in my early thirties, pushing through the familiar burning ache beneath my kneecaps.",
];
for (const s of INVENTED) {
  const r = stripUnsupportedExperience(`<p>Intro line here. ${s} Keep the knees aligned.</p>`, JUSTIN_FACTS);
  ok(`removes: ${s.slice(0, 50)}...`, r.removed.length === 1 && !r.html.includes(s.slice(0, 30)) && r.html.includes("Keep the knees aligned"));
}
// True facts survive
const TRUE = [
  "I keep a notebook and write morning pages by hand before the house wakes up.",
  "I fly budget carriers in economy between Incheon and Kuala Lumpur, and at 6'2\" it is not comfortable.",
  "I do a 45-minute kettlebell and jump-rope session after red-eye flights.",
];
for (const s of TRUE) ok(`keeps a true fact: ${s.slice(0, 45)}...`, stripUnsupportedExperience(`<p>${s}</p>`, JUSTIN_FACTS).removed.length === 0);
// Normal advice and questions are untouched
ok("recommendations are not experience claims", !isExperienceClaim("I recommend doing this routine twice per week."));
ok("questions are not experience claims", !isExperienceClaim("Can I use bed risers under an existing desk?"));
ok("a paragraph with only invented claims disappears", stripUnsupportedExperience(`<p>${INVENTED[2]}</p><p>Real point.</p>`, JUSTIN_FACTS).html === "<p>Real point.</p>");
ok("links inside a kept sentence survive", stripUnsupportedExperience(`<p>See <a href="https://x.com">this study</a> for details.</p>`, []).html.includes('<a href="https://x.com">'));

// Facts: not all retold in every article
const a = pickFacts(JUSTIN_FACTS, "burnout recovery after quitting job"), b = pickFacts(JUSTIN_FACTS, "kettlebell workout at home");
ok("at most 2 facts are offered per article", a.length <= 2 && b.length <= 2);
ok("different topics get different facts", a.join() !== b.join());
ok("a kettlebell topic gets the kettlebell fact", b.some((x) => /kettlebell/i.test(x)), b[0]);

// Shapes: variety
const kws = ["sleep hygiene schedule", "home office ideas", "digital detox activities", "morning mobility routine", "knee friendly strength", "ai productivity tools", "desk ergonomics tall", "burnout recovery"];
const used = new Set(kws.map((k) => pickShape(k).id));
ok("a month of topics uses at least 4 different shapes", used.size >= 4, [...used].join(","));
const first = pickShape("x topic"); ok("recent shapes are avoided", pickShape("x topic", [first.id]).id !== first.id);
ok("shapes without a table exist and FAQ is optional", SHAPES.some((s) => !s.table) && SHAPES.some((s) => !s.faq));
ok("shape marker round trips", readShape(`${shapeMarker("checklist")}<p>x</p>`) === "checklist");

// Take box
const html = "<p>First paragraph.</p><p>Second.</p>";
const t1 = setTake(html, "I flew budget carriers for years & it was fine.");
ok("take is inserted after the first paragraph", t1.indexOf("jg-take") > t1.indexOf("First") && t1.indexOf("jg-take") < t1.indexOf("Second"));
ok("take round trips", getTake(t1) === "I flew budget carriers for years & it was fine.");
ok("replacing keeps a single take", (setTake(t1, "New.").match(/jg-take/g) ?? []).length === 1 && getTake(setTake(t1, "New.")) === "New.");
ok("empty text removes it", !setTake(t1, "").includes("jg-take"));

// Alt text
const fx = enforceSeo({ title: "T", slug: "a-b-c", metaDesc: "x".repeat(140), html: '<h2>Lighting and cord control on a budget</h2><p>x</p><img src="a.jpg" alt="clock"><h2>Other</h2><img src="b.jpg" alt="A tidy desk with two monitors">' }, "home office");
ok("one-word alt text is replaced by the section it sits in", /alt="clock: Lighting and cord control on a budget"/.test(fx.html), fx.html.match(/alt="[^"]*"/g)?.join(" | "));
ok("good alt text is kept", fx.html.includes('alt="A tidy desk with two monitors"'));

// QA gates
const bad = checkSeo({ keyword: "x topic", title: "x", slug: "x", metaDesc: "", html: "<p>I tested dozens of tools over two years. Guaranteed results.</p>", domain: "x.com", facts: JUSTIN_FACTS });
ok("no take is a failing hard check", bad.checks.some((c) => c.id === "take" && !c.ok) && HARD_CHECKS.has("take"));
ok("autopilot is not blocked by a missing take", !AUTOPILOT_HARD.has("take"));
ok("absolute claims block approval", bad.checks.some((c) => c.id === "absolute" && !c.ok));
const good = checkSeo({ keyword: "x topic", title: "x", slug: "x", metaDesc: "", html: setTake("<p>Hello.</p>", "I keep a notebook and write by hand every morning before work begins."), domain: "x.com", facts: JUSTIN_FACTS });
ok("adding a take passes the take check", good.checks.find((c) => c.id === "take")?.ok === true);

// Value note
const v = parseValueNote(`${valueNote({ score: 5, issues: ["generic intro", "no numbers"] })} Needs attention: Cites 3 sources.`);
ok("value note round trips", v?.score === 5 && v.issues.length === 2, JSON.stringify(v));
console.log(f ? `\n${f} FAILED` : "\nALL PASSED"); process.exit(f ? 1 : 0);
