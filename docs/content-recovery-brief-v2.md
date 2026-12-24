> **VERSION 2 (2026-12-19).** This replaces the earlier version of this brief.
> **What is new in V2:** Task H (section 5, near the top of the task list): write next week's four articles by hand, not with the engine, as drafts ready to schedule. Also: Task E now says not to use the engine for those four articles, and the "Work in this order" line now starts with Task H.
> If you do not see "Task H (do this first)" in section 5, you are reading an old copy.

> **Update 2026-12-24:** Task E below is out of date. The app now works from interviews: see "The weekly loop" in `README.md`. Use `docs/adsense-fix-list-2026-12-23.md` for corrections to live posts.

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

Work in this order, starting with **Task H** (the next week's articles, written by hand, NOT with the engine). Then A, B, C, D, E, F, G. Ask the user for true details wherever marked **ASK**. Do not proceed past an ASK by guessing.

### Task H (do this first). Write next week's articles by hand, as drafts ready to schedule

**Decision from the user:** for next week the articles are written by this session directly, not by the content engine. The reason is that this session knows what Google AdSense's reviewers look for and can hold each draft to that standard. Do not run "Generate" in the app for these.

**Output:** 4 finished drafts, one per scheduled day, for the user to review and schedule in WordPress. Nothing is published by this session.

#### H1. The schedule (today is Saturday 2026-12-19)

| Slot | Publish date | Column | Working title | Target keyword |
|---|---|---|---|---|
| 1 | Mon 2026-12-21 | Travel | Flying Budget Carriers in Economy When You Are 6'2" | budget airline economy seat tall passenger |
| 2 | Wed 2026-12-23 | Health | A 45-Minute Kettlebell and Jump-Rope Session for the Day After a Long Flight | kettlebell jump rope workout after flight |
| 3 | Fri 2026-12-25 | Tech | A Travel Tech Stack That Survives Bad Hotel Wi-Fi | travel tech setup bad hotel wifi |
| 4 | Sun 2026-12-27 | Advice | Teaching in South Korea as a Career Break: What to Know Before You Go | teach english in south korea career break |

The user may swap topics or dates. Fri 12-25 is a holiday; if the user prefers, move slot 3 to Sat 12-26. Keep 3 to 4 posts a week. Each topic was chosen because the author has real first-hand experience of it (see section 4), which is what turns a generic page into one a reviewer sees as unique. Do not replace these with generic topics (sleep hygiene, budgeting basics, home office tips).

#### H2. First, ask the user for real material (one batch, then wait)

Send the user ALL of these questions in one message, numbered, and wait for the answers. Tell them short answers are fine and "skip" is fine. Use only what they answer. If they skip a question, write that part without a personal claim; never fill the gap.

Article 1, budget carrier economy at 6'2":
1. Which budget carriers and routes do you fly most (Incheon, Changi, KLIA, others)? Which one is worst and best for legroom, and by how much if you know?
2. How do you choose a seat (aisle, exit row, bulkhead), and do you pay for it? Roughly what do those seat fees cost on your usual airlines?
3. What are the baggage rules that bite you on these airlines, and what is your usual carry-on setup?
4. What is one mistake you made on a budget flight that you would not repeat?
5. How do you handle your back or knees on a 4 to 7 hour flight?

Article 2, kettlebell and jump-rope session:
1. What exactly is your 45-minute session (order, rounds, kettlebell weight, rope time, rest)? Be as specific as you like.
2. Where and when do you do it after a flight (hotel room, gym, outdoors)? What do you do when you have no kettlebell?
3. What is the real reason you do it (back locking up, tall frame, sleep)? Any injury history we should mention, or rather avoid mentioning?
4. How long have you trained this way, and what did you change over time?
5. Anything you would warn people not to copy?

Article 3, travel tech stack:
1. List the actual gear and apps you carry (phone, laptop, router or eSIM, power adapter, VPN, backups).
2. How do you deal with bad hotel or cafe Wi-Fi in practice (tethering, a travel router, offline work)?
3. Which tools or automations have you built for yourself, and what do they save you (one or two examples, no need to name clients)?
4. What failed you on the road, and what did you change?
5. What do you leave at home on purpose?

Article 4, teaching in South Korea as a career break:
1. How did you get the job (agency, public program, university), and in what year?
2. What was the work like (hours, class sizes, pay range at the time, housing) and what surprised you?
3. What did you wish you had known before you went?
4. What did it lead to afterwards (cross-border trade work)? One or two sentences.
5. Anything you would not recommend today, given how things may have changed since you went?

#### H3. Research and write each draft

For each article, after the user's answers:

1. **Research with live sources.** Use web search and read the pages. Collect 3 to 5 authoritative sources per article: airline and airport pages and the airlines' own baggage and seat rules (article 1); established strength and conditioning or health bodies for safety guidance, and always point readers to a professional (article 2); manufacturer or standards pages for gear and connectivity facts (article 3); the official Korean government and consulate pages for visa and employment rules, for example HiKorea and the Korea Immigration Service, plus the Korean public teaching program's own site (article 4). Record each source URL and the date you checked it.
2. **Facts must be checkable and dated.** Prices, fees, visa rules and baggage limits change. Give them as "as of <month year>" with the source link, and tell readers to confirm on the official page. If you cannot verify a number, leave it out. Never invent statistics, quotes or "studies".
3. **Use the user's answers as the experience.** One personal passage per article, 1 to 3 sentences, using only the answers. Then the "Your real take" pull-quote (2 to 3 sentences) taken from their words. Do not exaggerate or embellish what they said.
4. **Write the article** (length and structure below).
5. **Self-audit against the AdSense checklist (H5) and run the repo checkers (H6).** Fix every failure before handing over.

#### H4. Required shape of each draft

- **Length:** 1,300 to 1,800 words of body text. Longer only if every section earns it.
- **Headline:** 45 to 60 characters, a real headline, not the bare keyword. No "Actually Works" or "Practical Guide" formulas.
- **Opening (first 80 words):** states the answer or the promise plainly and includes the target keyword naturally. If the user gave a personal detail, a one-sentence version may open it.
- **Structure varies by article** (do not give all four the same skeleton):
  - Article 1: field-notes style, opinionated, 4 to 5 sections. No comparison table. A short FAQ of 3 questions is fine.
  - Article 2: a plan, with the session laid out step by step (use an ordered list with times), then how to adapt it, then clear safety notes. No FAQ required. Include the health note.
  - Article 3: a decision guide ("if you work from X, carry Y") with one honest comparison table of real options (for example tethering vs travel router vs eSIM, with trade-offs). Short FAQ.
  - Article 4: a decision guide for someone considering the move, with an honest "who this is not for" section, sources for visa and eligibility, and the author's experience as the through-line. Include a "rules change, confirm on official pages" note. Treat as money and life-decision content (see disclaimers).
- **Headings:** 5 to 7 H2s, specific to the article. Do not start several with "Why" or "What". Avoid a generic "Keep reading" block and avoid an identical "Frequently Asked Questions" heading pattern across all four; if an FAQ is used, title it to fit the article.
- **Every section** contains at least one concrete specific (a number, named example, price range with date, step with duration, trade-off, or a clear opinion with a reason).
- **Sources:** 3 or more inline links to authoritative pages in the text, plus a short "Sources" list at the end with titles and the check date. Descriptive link text.
- **Internal links:** 0 to 2, only where truly relevant to existing posts: the jet lag post (https://justgoodworld.com/jet-lag-plan-long-haul/) for article 1, the morning mobility routine post for article 2. Slugs can be confirmed from https://justgoodworld.com/wp-json/wp/v2/posts?per_page=100&_fields=id,slug,link,title .
- **Take box:** as the second block of the article:
  `<blockquote class="jg-take"><p><strong>My take:</strong> ...the user's words, lightly edited...</p></blockquote>`
- **Images:** specify 2 images per article with a one-line description of the ideal photo, suggested descriptive alt text (60 to 125 characters, describing the picture, no keyword stuffing, no photographer credit in alt text) and a suggested caption. Prefer the user's own photos; say what to shoot. If stock is used, state the credit for the caption.
- **Disclaimers:** health article (2): add the health note from section 5 Task C at the end. Article 4 (money and life decision): add `DEFAULT_DISCLAIMERS.money` from `src/lib/persona.ts`. Articles 1 and 3: no medical or money note needed unless you mention health or prices.
- **Voice:** the author's (section 4): grounded, observant, dryly witty, direct, concrete. Prefer "you". No em dashes. No stock phrases (delve, game-changer, in today's fast-paced world, it's important to note). No absolute claims ("guaranteed", "always works", "cures").

#### H5. AdSense value checklist (every draft must pass all of these)

A reviewer asks: does this site give a reader something they cannot get from the top results, and does it look like a real person runs it?

- Does the article contain information or a viewpoint that is specific to this author's experience or that synthesises sources in a genuinely useful way? (Not a rewrite of the first page of Google.)
- Would a reader finish with a clear next action or a decision made?
- Is every factual claim sourced or clearly the author's own experience? Are dates given for fees and rules?
- Is there any claim of experience that the user did not give you? (If yes, delete it.)
- Is there filler: sections that restate the intro, vague advice with no numbers or names, repeated points? (Cut it.)
- Is the page easy to read: short paragraphs, informative subheadings, a list or table only where it helps?
- Is anything misleading, exaggerated, medical or financial advice beyond general information? (Soften or remove.)
- Does the page avoid anything an ad program disallows: copied text, scraped content, clickbait, unsafe medical claims?
- Does it read like a different article from the previous three, in structure and opening?

#### H6. Run the repo checkers on every draft

Save each body as HTML (see H7), then from the repo root:

```bash
npx tsx -e '
import fs from "node:fs";
import { checkSeo } from "./src/lib/seoCheck";
import { stripUnsupportedExperience } from "./src/lib/experience";
import { lintHtml } from "./src/lib/lint";
import { JUSTIN_FACTS } from "./src/lib/persona";
const [file, keyword, title, slug, meta] = process.argv.slice(1);
const html = fs.readFileSync(file, "utf8");
const r = checkSeo({ keyword, title, slug, metaDesc: meta, html, domain: "justgoodworld.com", facts: JUSTIN_FACTS });
console.log("SEO", r.seo, "GEO", r.geo, "Quality", r.quality, "words", r.words);
for (const c of r.checks.filter((c) => !c.ok)) console.log("FAIL", c.id, "-", c.detail);
console.log("Unsupported first-person claims:", stripUnsupportedExperience(html, JUSTIN_FACTS).removed);
console.log("Lint:", lintHtml(html, JUSTIN_FACTS).findings.filter((f) => !f.fixed));
' drafts/2026-12-21-<slug>.html "<keyword>" "<title>" "<slug>" "<meta description>"
```

Acceptance: no FAIL for `invented`, `feedback`, `credential`, `absolute`, `take`, `em-dash`, `alt-clean`, `title-real`; "Unsupported first-person claims" is empty (anything listed is something you wrote that the facts or the user's answers do not support: fix it, using the user's answers where possible); lint has no remaining findings. Other SEO checks (title length, number in title, density) are guidance, not requirements; do not stuff keywords to satisfy them. A passing score does not prove the article is valuable. Apply the H5 checklist yourself and say honestly where an article is weaker.

#### H7. Deliverables and file format

Create a `drafts/` directory in the repo root (it is fine to commit it; no secrets). For each article, two files:

- `drafts/2026-12-21-<slug>.html`: the body only, clean semantic HTML (h2, h3, p, ul, ol, li, table, strong, em, a, blockquote), no h1, no inline styles, no scripts, image placeholders as `<figure class="wp-block-image"><img src="IMAGE_1_URL" alt="..." /><figcaption>...</figcaption></figure>` so the user can swap in real URLs after uploading.
- `drafts/2026-12-21-<slug>.meta.json` with: `title`, `seoTitle` (60 characters max including nothing else), `slug` (3 to 5 words, kebab-case), `metaDescription` (130 to 155 characters, contains the keyword, ends with a reason to click), `focusKeyword`, `category` (Travel, Health, Tech or Advice), `publishDate` (YYYY-MM-DD, 09:00 local), `sources` (title, url, checkedOn), `images` (description, altText, caption, creditIfStock), `userAnswersUsed` (a short list of which user answers fed which passages), `selfAudit` (the checker output and your H5 notes, including honest weaknesses).

Also write `drafts/README.md` with the scheduling steps below and a table of the four posts (date, title, category, status).

Scheduling steps for the user (write these into the README in plain language):
1. In WordPress, Posts, Add New. Paste the title.
2. Switch the editor to Code editor and paste the contents of the `.html` file. Replace the IMAGE_n_URL placeholders after uploading your photos to the Media Library, and set the featured image.
3. Set the category. In the Rank Math box set the SEO title, description and focus keyword from the `.meta.json`.
4. Set the URL slug.
5. In Publish, choose the date and time, then press Schedule (not Publish).
6. After it goes live, check the page once on a phone.

Do NOT use WordPress credentials, and do not push to the live site. The user schedules the posts.

#### H8. Hand over

Report to the user in plain language, per article: title, word count, what personal material from their answers is in it, which sources were used, what you could not verify, any weakness you see, and the checker results. Ask for edits, then revise. Only after the user approves, commit the `drafts/` files with a clear message and push.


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

Note: next week's four articles (Task H) are written by hand and must NOT be generated with the engine. Use the engine only for later weeks, after Task H, and only after the user has reviewed two engine drafts against the standard in Task H4 and H5.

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
