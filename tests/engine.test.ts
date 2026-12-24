// Run: npx tsx tests/engine.test.ts   Interview -> checked research -> article -> queue -> publish, with fakes for every service.
// @ts-expect-error plain JS test helper
import { start, seed, T, log, PAGE, ANSWERS } from "./mock.mjs";
const PORT = 5311;
Object.assign(process.env, { SUPABASE_URL: `http://localhost:${PORT}`, SUPABASE_SERVICE_ROLE_KEY: "x", GEMINI_BASE_URL: `http://localhost:${PORT}/gem`, GEMINI_API_KEY: "x", GEMINI_MODEL: "m", ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64") });
delete process.env.ANTHROPIC_API_KEY;
let f = 0; const ok = (n: string, c: boolean, x: unknown = "") => { if (!c) f++; console.log(`${c ? "PASS" : "FAIL"}  ${n} ${x}`); };
(async () => {
  const srv = await start(PORT) as import("node:http").Server;
  const { encrypt } = await import("../src/lib/crypto"); seed(PORT, encrypt("pw"));
  const { startInterviews, startRewrite, saveAnswers, ideasFromExperience } = await import("../src/lib/interview");
  const { writeFromMaterial, runGeneration, runPublishing, gateArticle } = await import("../src/lib/pipeline");
  const { chooseTake, keepLinks, unbackedNumbers } = await import("../src/lib/compose");
  const { isPrivateIp, quoteIsOnPage, openPage, pageText } = await import("../src/lib/sources");
  const { nextSlot, placeInQueue, runway, cleanDays } = await import("../src/lib/queue");
  const site = T.sites[0] as any; const day = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

  console.log("-- sources");
  ok("a sentence that is on the page is accepted", quoteIsOnPage("the standard seat pitch is between 28 and 31 inches", PAGE.text));
  ok("a changed number is rejected", !quoteIsOnPage("the standard seat pitch is between 28 and 34 inches", PAGE.text));
  ok("curly quotes and spacing do not matter", quoteIsOnPage("it\u2019s  the crew's  call to make", "I think it's the crew\u2019s call to make, always."));
  ok("a two-word quote proves nothing", !quoteIsOnPage("seat pitch", PAGE.text));
  ok("private addresses are never fetched", ["127.0.0.1", "10.1.2.3", "192.168.1.1", "169.254.169.254", "172.20.0.1", "::1", "fd00::1", "::ffff:127.0.0.1"].every(isPrivateIp) && !isPrivateIp("8.8.8.8"));
  ok("internal, http and numeric links are refused", (await Promise.all(["http://example.com/a", "https://localhost/a", "https://127.0.0.1/a", "https://[::1]/a", "file:///etc/passwd", "https://example.com:8443/x"].map(openPage))).every((x) => x === null));
  ok("menus and scripts are not read as page text", !/alert|Home About/.test(pageText("<nav>Home About</nav><script>alert(1)</script><p>Real &amp; useful.</p>")));

  console.log("-- guards");
  ok("numbers nobody gave us are listed", unbackedNumbers("<p>4,512 people, 28 inches, 3 hours, in 2026.</p>", ["28 inches"]).join() === "4512");
  ok("links to unchecked pages lose the link, keep the words", keepLinks('<a href="https://a.com/x/">ok</a> <a href="https://bad.com">bad</a>', ["https://a.com/x"]) === '<a href="https://a.com/x/">ok</a> bad');
  const mat = { answers: ANSWERS.map((a: string) => ({ q: "q", a })) };
  ok("the pull-quote is the author's own words", ANSWERS[2].includes(chooseTake("I would rather be bumped by the cart than be stuck.", mat)));
  ok("an invented pull-quote is replaced by a real answer", ANSWERS.some((a: string) => a.includes(chooseTake("I have always adored flying and nothing beats the view from up there.", mat))));

  console.log("-- queue");
  ok("next slot is the next publishing day", nextSlot("2026-12-23", [1, 3, 5], []) === "2026-12-25" && nextSlot("2026-12-23", [1, 3, 5], ["2026-12-25"]) === "2026-12-28");
  ok("a free chosen date is kept, a taken or past one is moved", placeInQueue("2026-12-27", "2026-12-23", [1, 3, 5], []) === "2026-12-27" && placeInQueue("2026-12-25", "2026-12-23", [1, 3, 5], ["2026-12-25"]) === "2026-12-28" && placeInQueue("2026-12-01", "2026-12-23", [1, 3, 5], []) === "2026-12-25");
  const r = runway("2026-12-23", [1, 3, 5], ["2026-12-25", "2026-12-28"]); ok("runway knows how far you are covered and the first gap", r.until === "2026-12-28" && r.missed[0] === "2026-12-30", JSON.stringify(r));
  ok("bad day lists fall back to Mon, Wed, Fri", cleanDays([]).join() === "1,3,5" && cleanDays([9, "x"]).join() === "1,3,5" && cleanDays([5, 1, 1]).join() === "1,5");

  console.log("-- interview");
  const g0 = await runGeneration({ siteId: "s1" });
  ok("nothing is written without answers, and the log says why", g0[0].startsWith("idle:") && T.articles.length === 0 && T.job_runs.some((j: any) => /no finished interview/.test(j.detail)), g0);
  const st = await startInterviews(site, { count: 2 });
  ok("topics are picked from different columns", st.started === 2 && st.topics.join() === "aisle seat budget airline tall,kettlebell hotel room", st.topics);
  const k = T.keywords.find((x: any) => x.phrase.startsWith("aisle")) as any;
  ok("each has five questions waiting", k.material.answers.length === 5 && k.material.ready === false);
  const half = await saveAnswers(site, "topic", k.id, k.material.answers.map((x: any, i: number) => ({ q: x.q, a: i === 0 ? ANSWERS[0] : "" }))); ok("one answer is not enough", !half.ready, half.need);
  ok("writing it early is refused", await writeFromMaterial(site, { kw: k }).then(() => false, (e: Error) => /Not enough answers/.test(e.message)));
  const full = await saveAnswers(site, "topic", k.id, k.material.answers.map((x: any, i: number) => ({ q: x.q, a: ANSWERS[i] })), [{ id: 1, url: "https://blog.test/me.jpg", caption: "My knees against the seat on a flight to Kuala Lumpur" }, { id: 2, url: "https://blog.test/aisle.jpg", caption: "The aisle of an AirAsia A320 just before boarding" }]); ok("five answers are", full.ready);
  ok("someone else's site cannot be written to", await saveAnswers({ ...site, id: "other" }, "topic", k.id, []).then(() => false, () => true));

  console.log("-- writing");
  let opened: string[] = []; const open = async (u: string) => { opened.push(u); return u === PAGE.url ? PAGE : null; };
  const id = await writeFromMaterial(site, { kw: k }, { open }); const a = T.articles.find((x: any) => x.id === id) as any;
  ok("only the fact that is really on the page survives", k.material.facts.length === 1 && k.material.facts[0].url === PAGE.url);
  ok("the invented Lisbon house is gone", !/Lisbon|sixty thousand/.test(a.html_body));
  ok("the invented study is gone", !/4,512/.test(a.html_body));
  ok("the shop link is gone, the checked source is linked", !/spam\.example/.test(a.html_body) && a.html_body.includes(PAGE.url));
  ok("real experience is in the text", /tarmac for 3 hours/.test(a.html_body));
  ok("the pull-quote is there, word for word", /jg-take/.test(a.html_body) && /bumped by the cart/.test(a.html_body));
  ok("a dated source list is added", /<h2>Sources<\/h2>[\s\S]*checked \w+ \d+, 20/.test(a.html_body));
  ok("own photos are used with their captions", a.featured_img_url === "https://blog.test/me.jpg" && /alt="The aisle of an AirAsia A320 just before boarding"/.test(a.html_body));
  ok("it waits for review with no date", a.status === "pending_review" && a.publish_date === null && k.status === "drafted");
  const g = await gateArticle(site, a); ok("a finished draft passes the approval gate as written", g.ok, g.critical.map((c) => `${c.id}: ${c.detail}`));
  const before = opened.length; k.status = "scheduled"; const id2 = await writeFromMaterial(site, { kw: k }, { open }).catch((e: Error) => e.message); ok("research is reused after an interrupted run", opened.length === before, id2);
  T.articles.splice(0, T.articles.length, a);

  k.material.facts = undefined; k.status = "scheduled"; const plainId = await writeFromMaterial(site, { kw: k }, { open: async () => null }); const pa = T.articles.find((x: any) => x.id === plainId) as any;
  ok("a personal story with no confirmed source is still written, without the claim, and can be approved", (await gateArticle(site, pa)).ok && !/4,512/.test(pa.html_body), (await gateArticle(site, pa)).critical.map((c) => c.id));
  const hk = T.keywords.find((x: any) => /kettlebell/.test(x.phrase)) as any; hk.material = { answers: ANSWERS.map((x: string) => ({ q: "q", a: x })) };
  ok("a health topic with no confirmed source is not written", await writeFromMaterial(site, { kw: hk }, { open: async () => null }).then(() => false, (e: Error) => /trustworthy sources/.test(e.message)) && !hk.material.facts);
  T.articles.splice(0, T.articles.length, a);

  console.log("-- Claude as the writer (optional)");
  Object.assign(process.env, { ANTHROPIC_API_KEY: "k", ANTHROPIC_BASE_URL: `http://localhost:${PORT}/claude` });
  const l = log as any; k.status = "scheduled"; k.material.facts = undefined; const cid = await writeFromMaterial(site, { kw: k }, { open }); const ca = T.articles.find((x: any) => x.id === cid) as any;
  ok("Claude writes and judges, Gemini still does the research", l.claude.length >= 5 && l.claude.every((x: any) => !/copy the exact sentence|web pages a careful/.test(x.messages[0].content)) && /tarmac/.test(ca.html_body), l.claude.length);
  ok("the record says who wrote it", /claude/.test(ca.provenance.model), ca.provenance.model);
  l.claudeDown = true; k.status = "scheduled"; const fid = await writeFromMaterial(site, { kw: k }, { open }); const fa = T.articles.find((x: any) => x.id === fid) as any;
  ok("if Claude fails the free writer takes over and says so", /Claude was not used/.test(fa.notes) && /unavailable/.test(fa.provenance.model), fa.provenance.model);
  delete process.env.ANTHROPIC_API_KEY; T.articles.splice(0, T.articles.length, a);

  console.log("-- rewriting a live post");
  await startRewrite(site, 55); const re = T.articles.find((x: any) => x.kind === "refresh") as any;
  ok("a rewrite gets its own interview", re?.status === "queued" && re.material.answers.length === 5);
  await saveAnswers(site, "rewrite", re.id, re.material.answers.map((x: any, i: number) => ({ q: x.q, a: ANSWERS[i] })));
  await writeFromMaterial(site, { refresh: re }, { open }); ok("it keeps the live post's address and waits for review", re.status === "pending_review" && re.slug === "jet-lag-plan" && re.wp_post_id === 55);

  console.log("-- publishing");
  const mk = (n: number, extra: object) => { const x = { ...a, id: `p${n}`, kind: "new", status: "approved", publish_date: day(-n), ...extra }; T.articles.push(x); return x as any; };
  T.articles.length = 0; const p1 = mk(3, {}), p2 = mk(2, {}), bad = mk(1, { html_body: "<p>No take, no sources.</p>" });
  const out = await runPublishing({ siteId: "s1" });
  ok("a backlog goes out one per day, not in a burst", p1.status === "published" && p2.status === "approved" && p2.publish_date > day(0), out);
  T.articles.length = 0; const b2 = mk(1, { html_body: bad.html_body }); await runPublishing({ siteId: "s1" }); ok("an article that fails the gate goes back to review", b2.status === "pending_review");
  T.articles.length = 0; await runPublishing({ siteId: "s1" }); ok("an empty day is recorded, not silent", T.job_runs.some((j: any) => /no approved article is due/.test(j.detail)));
  const idea = await ideasFromExperience(site); ok("ideas come from the author's life", idea.added === 2 && T.keywords.some((x: any) => x.source === "experience"));
  srv.close(); console.log(f ? `\n${f} FAILED` : "\nAll passed"); process.exit(f ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
