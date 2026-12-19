// Run: npx tsx tests/gate.test.ts
import { runGate, scanMarkers, scanDashes, altProblems } from "../src/lib/gate";
import { setTake } from "../src/lib/take";

let f = 0; const ok = (n: string, c: boolean, x = "") => { if (!c) f++; console.log(`${c ? "PASS" : "FAIL"}  ${n} ${x}`); };

// The exact leftovers found on the live site
for (const m of ["===BODY===", "===EOF===", "===END===", "TODO fix this", "lorem ipsum dolor", "[INSERT NAME]", "{{title}}"]) ok(`marker found: ${m}`, scanMarkers(`<p>Text ${m} more</p>`).length === 1);
ok("clean text has no markers", scanMarkers("<p>A normal paragraph with 5-10 items.</p>").length === 0);
ok("em dash counted", scanDashes("one \u2014 two") === 1);
ok("spaced en dash counted", scanDashes("one \u2013 two") === 1);
ok("number range en dash allowed", scanDashes("pages 5\u201310") === 0);

// Alt text rules, from the real defects
for (const [alt, bad] of [["yoga", true], ["knee pain", true], ["", true], ["Title Here (Image by someone on Pixabay)", true], ["A woman doing a side plank on a rug in her living room", false]] as [string, boolean][])
  ok(`alt "${alt.slice(0, 30)}" ${bad ? "flagged" : "accepted"}`, (altProblems(`<img src="a.jpg" alt="${alt}">`, "Title Here").length > 0) === bad);
ok("missing alt flagged", altProblems(`<img src="a.jpg">`, "T").length === 1);

// Whole-gate behavior
const body = (extra: string) => `<h2>First section</h2><p>${"Plain sentence about the topic with a number 3 and a fact. ".repeat(60)}</p>${extra}`;
const base = { title: "A natural title for the story", slug: "natural-title-story", metaDesc: "A plain, specific description of what the story covers and who it helps." };
const good = setTake(body(`<img src="a.jpg" alt="A kettlebell resting on a wooden floor beside a notebook">`), "I keep my kettlebell by the door and use a paper notebook to log every session I do.");
ok("clean article passes the gate", runGate({ ...base, html: good }).critical.filter((c) => c.id !== "take" ? ["markers", "dashes", "alt"].includes(c.id) : false).length === 0);
ok("leftover marker blocks", !runGate({ ...base, html: good + "\n===EOF===\n" }).ok && runGate({ ...base, html: good + "\n===EOF===\n" }).critical.some((c) => c.id === "markers"));
ok("em dash in body blocks", runGate({ ...base, html: good.replace("Plain", "Plain \u2014") }).critical.some((c) => c.id === "dashes"));
ok("em dash in title blocks", runGate({ ...base, title: "A title \u2014 with a dash", html: good }).critical.some((c) => c.id === "dashes"));
ok("bad alt blocks", runGate({ ...base, html: good.replace(/alt="[^"]*"/, 'alt="yoga"') }).critical.some((c) => c.id === "alt"));
ok("no take blocks", runGate({ ...base, html: body("") }).critical.some((c) => c.id === "take"));
ok("'Discover' description is polish, not blocking", runGate({ ...base, metaDesc: "Discover the best way to do this thing today.", html: good }).polish.some((p) => p.id === "meta-discover"));
console.log(f ? `\n${f} FAILED` : "\nAll passed"); process.exit(f ? 1 : 0);
