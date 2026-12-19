# Just Good (justgoodworld.com): content recovery brief

Read this whole document before doing anything. It is written for a session that has none of the earlier conversation. Date of this brief: 2026-12-19.

## 1. Why this work exists

Google AdSense rejected justgoodworld.com with "Low value content": the site must provide substantial unique value, a consistent presence, and genuine user interest. The goal is to fix the site and the content engine, then re-apply to AdSense only when the site is genuinely ready. Approval cannot be guaranteed and AdSense does not say which pages it disliked.

The site is a WordPress blog (Hostinger, Rank Math, Application Password REST access) run by one person, Justin Goode (pen name "Just Good"). Its content is drafted by an app in this repository (Next.js 15, Supabase, Vercel Hobby, Gemini, WordPress REST). The user reviews drafts and publishes them.

## 2. Hard rules (do not break these)

1. **Never invent personal experience.** The author may only claim what is in the author facts (section 4). If an article needs a personal detail that is not in the facts, ask the user for the true detail. Do not make one up, do not "make it plausible".
2. **No em dashes anywhere** in text you write for the user or for the site. Use commas, full stops or parentheses. (The user stated this as a standing preference.)
3. **Do not publish, delete, or edit live WordPress posts** unless the user explicitly asks for that specific action in this session. Drafting and proposing is fine. Deleting or unpublishing posts is outward-facing and not easily undone.
4. **Manual review mode stays on.** Do not switch the site to autopilot.
5. Never claim credentials. The author is not a doctor, physical therapist, accountant or financial adviser.
6. Do not put secrets (WordPress application password, Supabase keys, API keys) in chat, files or commits.
7. Report faithfully. If a test fails or something was not verified, say so.

## 3. Current state of the site (audited 2026-12-19)

11 published posts. Pages: About, Contact, Privacy Policy, Terms, Disclaimer (all present). Categories: Advice 4, Health 4, Travel 3, Tech 0. Footer says health stories are general information, not medical advice. Articles show "Last updated" dates and photo credits (Adobe Stock). No noindex, sitemap present, AdSense code present.

Already fixed by the user since the first audit: 10 thin or weak posts were removed; invented personal anecdotes were removed from all remaining articles (0 unsupported first-person claims found by the checker); titles were rewritten; alt text is descriptive; About page rewritten honestly.

| ID | Words | Title | Status |
|---|---|---|---|
| 55 | 375 | Jet Lag, Handled: A Simple Plan for Long-Haul Flights | THIN, no images |
| 65 | 322 | The Case for Traveling in Shoulder Season | THIN, no images |
| 73 | 383 | How to Pack for Two Weeks in One Carry-On | THIN, no images |
| 162 | 1919 | How to Set Up a Desk When You Are Tall | full, no in-article health note |
| 163 | 1698 | A 10-Minute Morning Mobility Routine | full, no in-article health note |
| 169 | 1668 | 17 Things to Do Instead of Scrolling | full |
| 179 | 1832 | Home Weights for Small Spaces | full, no in-article health note |
| 183 | 1929 | Leg Workouts at Home That Go Easier on the Knees | full, no in-article health note |
| 206 | 1689 | A Home Office on a Small Budget | full, has note |
| 237 | 1593 | Recovering From Burnout After You Quit a Job | full, has note |
| 248 | 1603 | A Sleep Schedule You Can Actually Keep | full, has note |

Remaining problems, in priority order:

1. **Three thin Travel posts** (322 to 383 words, no images) are 27 percent of the site and are the topics closest to the author's real experience.
2. **Too little content overall.** 8 full articles is small for an AdSense review. Target roughly 25 solid articles over 4 to 6 weeks.
3. **Tech section is empty.** The menu and category sitemap list Tech; its archive page loads with zero posts. Either publish 3 or more Tech posts or hide Tech until then.
4. **No post since 2026-12-12.** A consistent rhythm matters. Target 3 to 4 strong posts a week, not daily filler.
5. **Generic topics, no first-hand material.** Sleep schedule, budget home office and burnout recovery compete with large sites. No article has a filled "Your real take" box. Images are stock.
6. **Per-article health notes** missing on 162, 163, 179, 183 (and optionally 169). The footer notice helps but an in-article note is better.
7. **Uniform structure** in older articles (opening "Why..." H2, a "Keep reading" block, identical "Frequently Asked Questions" H2). New articles made by the updated tool should vary (see section 6).

## 4. Author facts (the only first-person experience allowed)

Source of truth: `JUSTIN_FACTS` in `src/lib/persona.ts` (also stored per site in the Settings page as "Author profile"). Summary of what is true and may be used:

- Grew up in Charlotte, North Carolina area. Studied journalism and media production in the early 2000s.
- Worked several years in regional television news and documentary production, then left the news cycle in his late twenties, burnt out.
- Moved to South Korea to teach, then worked in cross-border trade between North America and Asia. Has lived in Asia since about 2010.
- Flies short-haul budget carriers in economy between Incheon, Singapore (Changi) and Kuala Lumpur (KLIA). Based near Seoul with stays in Kuala Lumpur, Singapore and Bangkok.
- Works from coffee shops, serviced apartments and airport lounges. Wrote market-entry briefs, pitch decks and SOPs for clients.
- 6 foot 2. Mid-forties, husband and father.
- 45-minute kettlebell and jump-rope sessions to keep his back from locking up after flights. Morning pages in a paper notebook. Builds his own web tools and automation.
- Culture: 90s East Coast hip-hop, neo-soul, classic cinema, motorsport.
- Does not publish billionaire morning routines or sponsored luxury resort reviews.

Anything beyond this list (an apartment size, a gym fee, a specific injury, "tested dozens of apps", a friend or reader story) is NOT established. The previous failure was exactly this: the generator invented such specifics. Never reintroduce them.

Voice: grounded, observant, dryly witty, no corporate jargon, like a well-traveled friend over coffee. Clean direct sentences, concrete detail, no filler, no stock cliches.

## 5. Tasks

Work in this order. Ask the user for true details wherever marked **ASK**. Do not proceed past an ASK by guessing.

### Task A. Expand the three thin Travel posts (IDs 55, 65, 73)

For each post, produce a full draft (target 1,200 to 1,600 words) for the user to review. Do not push it live.

Method per post:
1. **ASK** the user 5 to 8 short questions about their real experience for that topic (examples below). Wait for answers. Use their answers as the first-person material. If they decline to answer, write the post without first-person claims.
2. Keep the existing useful structure and facts of the current 300-word post (fetch it from `https://justgoodworld.com/wp-json/wp/v2/posts/<id>`).
3. Add concrete, checkable specifics: numbers, durations, named airports or airlines where true, price ranges with "checked on <date>", step order, a trade-off, a clear opinion with a reason.
4. Cite 2 to 3 authoritative sources (for jet lag and travel health: CDC, NHS, Mayo Clinic; for packing and travel rules: airline or TSA pages). Never invent a statistic or a quote.
5. Vary the structure from the other articles. Do not use the "Why..." opener, a comparison table, a "Keep reading" block and the identical FAQ H2 all together.
6. Add a short "Your real take" pull-quote of 2 to 3 sentences, using only what the user told you. (In the app it is a `<blockquote class="jg-take">`; see `src/lib/take.ts`.)
7. Suggest 2 images with descriptive alt text (not one word) and note that the user's own photos are preferred over stock.
8. Add the health note to jet lag (it mentions melatonin).

Question prompts to ask the user (adapt, keep them short):
- Jet lag: which routes do you fly most (for example Incheon to Kuala Lumpur, which are short and have little jet lag, versus a North America crossing), what do you actually do on the plane, what has worked or failed for you, do you use melatonin?
- Shoulder season: which places have you visited out of peak season, what was the price or crowd difference you actually saw, what went wrong?
- Carry-on packing: what is in your real bag, which budget-carrier baggage limits do you deal with, what do you always regret bringing?

### Task B. Decide what to do about the empty Tech section

Present the user with two options and let them choose: (1) hide Tech from the menu and homepage until there are 3 or more posts, or (2) draft 3 Tech posts where the author has real first-hand experience (he builds his own web tools and automation, travels with a minimal tech stack, deals with unreliable hotel Wi-Fi). Do not invent tool tests.

### Task C. Add in-article health notes

For IDs 162, 163, 179, 183 (and 169 if the user agrees), prepare the exact text to add near the end of each article, from `DEFAULT_DISCLAIMERS.health` in `src/lib/persona.ts`:

> This article is general information, not medical advice, and it does not create a doctor-patient relationship. Talk to a qualified healthcare professional before you start or change an exercise, nutrition, or recovery routine, especially if you have an injury or a health condition, or you are pregnant. Stop and get medical help if you feel pain, dizziness, or other worrying symptoms, and never delay or ignore professional advice because of something you read here.

Give the user a list of the post IDs and the paragraph to paste. Do not edit the posts yourself unless told to.

### Task D. Plan the next 4 to 6 weeks of new articles

Goal: about 15 to 20 new full articles, 3 to 4 a week, spread across Travel, Health, Tech and Advice, prioritising topics where the author has real experience, for example:
- Travel: budget carriers in economy at 6 foot 2, Incheon, Changi and KLIA transit tips, working from coffee shops and lounges, neighborhood guides for Seoul, Kuala Lumpur, Madrid (the author has written guides for these places).
- Health: kettlebell and jump-rope routines for travelers, back care after red-eye flights, mobility for tall people, morning pages and routine.
- Tech: a minimal travel tech stack that survives bad Wi-Fi, automation the author builds for himself.
- Advice: cross-border work, freelancing from abroad, planning a sabbatical in your late twenties, leaving the news industry.

Avoid generic topics that large sites already dominate (generic sleep hygiene, generic home office, generic budgeting) unless the user supplies a personal angle. Produce the list as a table: topic, column, why it fits the author, what real material the user must supply.

### Task E. Use the content engine correctly for the new articles

The app code is in this repository (Next.js, deployed on Vercel from GitHub `justgoodjack/justgood-seo`, branch `main`). Recent changes (commit b19d572 and earlier) that matter:

- Staged drafting: outline first, then one call per section, then an automatic revise loop (max 2 rounds).
- Honesty: `src/lib/experience.ts` deletes first-person sentences that the author facts do not support, and offers the writer only 1 or 2 relevant facts per article.
- Variety: `src/lib/shapes.ts` has 7 article shapes and avoids repeating the last few. A `<!--jg-shape:id-->` comment is stored in the HTML.
- Value check: `src/lib/value.ts` scores each draft 1 to 10 and tries one rewrite if below 6. The score is stored in the article notes as `VALUE n/10: ...`.
- Your real take: a box in the article editor; approval shows a warning if it is empty or an honesty check fails (the user can override).
- Planning: one topic per idea (embedding based), column rotation across Travel/Health/Tech/Advice, "Re-spread across columns", "Merge same-idea topics", "Skip topics already covered", "Find duplicate articles", "Find thin posts" and "Queue thin posts for rewrite" buttons on the Plan page.
- Posting rhythm menu includes "Four a week (recommended)".
- Duplicate guard: after the outline, a draft that is too close to an existing article stops before sections are written.

Recommended sequence in the app for the user (the other session should walk the user through it, not run it blindly):
1. Settings: publish mode = batch preview. Load or confirm the author profile. Confirm the columns (Travel, Health, Tech, Advice).
2. Plan page: "Sort topics into columns", "Merge same-idea topics", "Skip topics already covered", then choose "Four a week (recommended)" and "Plan next 30 days".
3. Generate 2 drafts first. Review them closely (see acceptance checks in section 7) before generating more.
4. For each draft: fill in "Your real take" with true material, fix anything the value check flagged, then approve.

Do NOT use "Queue thin posts for rewrite" for the three Travel posts without the user's go-ahead, because a machine rewrite without the user's real details will be generic. Task A is the better route for those three.

### Task F. Investigate the Dec 1 to 8 and Dec 12 onward posting gaps

There were no posts Dec 1 to 8, and none since Dec 12. Likely causes: Vercel cron failures, Gemini free-tier quota or model errors, or the calendar running dry. Use the Vercel tools (list deployments, runtime logs for the cron routes `/api/cron/generate`, `/api/cron/publish`) and the app's `jobs` log to find the cause and report it. Do not change production settings without telling the user.

### Task G. Re-apply checklist (only report; the user decides)

Tell the user the site is ready to re-apply only when ALL are true:
- At least 20 to 25 full, unique articles, none thin.
- No invented personal claims (run the checker in section 7).
- Tech either has 3 or more posts or is hidden.
- Posts have gone out steadily for about 4 weeks.
- Health and money articles carry a note; About, Contact, Privacy, Disclaimer pages are intact.
- Articles have the user's real take, and preferably some original photos.
- Search Console shows the articles indexed.

## 6. What good looks like for a new article

- 1,200 to 1,800 words, clear headline (45 to 60 characters, not the bare keyword), short paragraphs, descriptive subheadings that are specific rather than template ("Why..." repeated).
- At least one concrete specific in every section: a number, named example, price range with date, step, or trade-off.
- Sources are real, authoritative and linked inline. Max 3 internal links, only where relevant.
- First person only from the author facts or the user's own answers; at most one short personal passage.
- A different shape from the previous 3 articles. FAQ and comparison table only when they genuinely help.
- Descriptive image alt text; the author's own photos where possible.
- A health or money note where the topic needs it. No guarantees, cures or absolute claims.
- No em dashes, no stock phrases ("delve into", "game changer", "in today's fast-paced world").

## 7. How to verify (acceptance checks)

Access: the session needs justgoodworld.com allowed in its network settings (an environment named "justgoodworld audit access" exists for this). Public WordPress REST needs no login.

Fetch posts:
```bash
curl -s "https://justgoodworld.com/wp-json/wp/v2/posts?per_page=100&_fields=id,date,modified,slug,title,content,link" -o all.json
curl -sI "https://justgoodworld.com/wp-json/wp/v2/posts?per_page=1" | grep -i x-wp-total
```

Honesty check (finds first-person claims not backed by the author facts), from the repo root:
```bash
npx tsx -e '
import fs from "node:fs";
import { stripUnsupportedExperience } from "./src/lib/experience";
import { JUSTIN_FACTS } from "./src/lib/persona";
const P = JSON.parse(fs.readFileSync("all.json","utf8"));
for (const p of P) { const r = stripUnsupportedExperience(p.content.rendered, JUSTIN_FACTS); console.log(p.id, r.removed.length, r.removed.map(s=>s.slice(0,100))); }'
```
Expect 0 removals on every article. Also read the first-person sentences yourself; the checker is deliberately narrow and can miss phrasings.

Quality checks per article: word count at least 1,200 for full articles (thin threshold in the app is 800), at least 2 images with descriptive alt text, 2 or more authoritative external sources, a take present, health note where relevant, no em dashes, structure differs from neighbours.

Site checks: no empty category linked from the menu, sitemap loads, no noindex, About and Disclaimer unchanged unless the user asks.

Repo tests and build (run before any code change is pushed):
```bash
npm ci
npx tsc --noEmit -p .
npx tsx tests/quality.test.ts
npx tsx tests/writer.test.ts
npx next build
```

## 8. Operating notes and known limits

- Supabase: migrations 0001 to 0004 are applied by the user (they run SQL in their own Supabase SQL Editor). The Supabase connector in some sessions does NOT see the user's project; do not run SQL on any other project. If a new column is needed, write a migration file in `supabase/migrations/` and give the user the SQL to run.
- GitHub: push access works through a collaborator invite. If a push returns 403, tell the user; do not try workarounds that involve tokens in chat.
- The app uses Gemini (free tier) for writing and embeddings (embeddings must stay on Gemini). The user is considering a Claude provider (Haiku 5.5 about 3 to 5 dollars a month with web search; Sonnet 5.5 for section writing about 7 to 10 dollars). That provider is NOT built. Only build it if the user asks.
- A draft that fails the duplicate guard is skipped on purpose; this is not an error.
- Embedding based checks and the value judge are heuristics. Say so when you report their results.
- Whenever you change code: commit with a clear message, keep tests passing, and tell the user what was and was not verified. Do not open pull requests unless asked.

## 9. How to report back

After each task give the user: what changed, what you verified and how, what you could not verify, and the one decision you need from them (if any). Keep it short and in plain language. Do not paste large code or HTML blocks into chat; put drafts in files or the app and link them.
