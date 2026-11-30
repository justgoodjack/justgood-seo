# Prompt: upgrade the SEO + GEO engine so its articles score higher in search and in AI answers

Paste everything below the line into a new Claude Code session opened on this repo.

---

You are improving the SEO + GEO Engine in this repo (Next.js, Supabase, Vercel Hobby, Gemini free tier, WordPress REST). It drafts and publishes articles to WordPress sites. I just audited the six articles it published to justgoodworld.com (a Rank Math site) between Nov 26 and Nov 30, 2026, and found the problems below. Fix the causes in the engine so future articles ship clean, and add automated checks so problems are caught before publishing.

Constraints: stay on free tiers (no new paid services), keep each Vercel function under 300 seconds, keep batch_preview as the default publish mode, never use em dashes in any copy you write, and keep the existing database working (add migrations, do not rewrite 0001).

## What the audit found, and where it comes from

1. **Forced, off-topic internal links.** All 6 articles contained two junk internal links each (12 total), pointing at the site's test posts ("hello world welcome note", "guide to the Environmental Protection Network") with invented framing such as "readers frequently noted..." inside knee-exercise and desk-setup articles. Causes: `relatedLinks()` in `src/lib/linker.ts` accepts anything above 0.45 similarity, and the site only had two posts indexed, so junk passed. In `src/lib/writer.ts` the prompt says "Weave 3 to Math.min(5, links.length)" which becomes "3 to 2" when two candidates exist, so the model feels forced to use them. Nothing validates links after generation, and links are chosen at draft time, before sibling articles exist.
2. **No Rank Math SEO data.** 0 of 7 posts had a Rank Math focus keyword, SEO title or meta description saved. `WP.seoMeta()` in `src/lib/wordpress.ts` only tries `rank_math_description`, and `publish()` silently retries without it when the meta key is not registered for REST, so the failure is invisible. The focus keyword (`keyword.phrase`) is never sent. The page only has a description because WordPress falls back to the excerpt.
3. **Titles too long once the brand is appended.** The writer is told "under 62 chars", but Rank Math appends " - Just Good", so all 6 rendered titles were 61 to 74 characters and get truncated in Google.
4. **Weak and wrong image alt text and images.** 7 of 12 inline images had alt text of one to three words ("yoga", "knee pain", "computer tired") because `fillInlineImages()` in `src/lib/pipeline.ts` reuses the stock search query or scene note as alt. The other inline alts are 150+ character scene descriptions. Featured image alt is `${title} (${stock.credit})`, so photographer credits ("Image by StockSnap on Pixabay") end up in alt text instead of a caption. One body image was a company logo (Reclaim AI) and one was a white-background cutout stock photo, because `src/lib/media.ts` never checks what an image actually shows. Featured images are 1024 x 1024, not a 1.91:1 social share size.
5. **Invented first-person experience and reader feedback.** Five of six articles claim personal history ("For years, I struggled through eight-hour writing days", "Over the past two years, I have tested dozens of software applications", "readers frequently noted..."). The `SYSTEM` prompt forbids invented statistics and quotes but not invented anecdotes. This hurts trust and AI-search quality signals.
6. **Style rules are not enforced.** The prompt bans em dashes and AI cliches, yet an em dash and phrases like "profound structural dividends over decades" and "tremendous utility" shipped. Rules in a prompt are not a guarantee.
7. **No tags, single category, no balance.** `publishArticle()` sets only `site.default_category_id`, never tags. Keyword phrases from autocomplete become titles and slugs almost verbatim ("strength-training-at-home-knee-friendly"). All 6 articles landed in Health, Tech or Advice and none in Travel, because nothing balances the calendar across the site's four columns (Travel, Health, Tech, Advice).
8. **Thin trust signals for health and money topics.** External links include bare homepages (arthritis.org), unchecked product pages and quoted prices, and nothing verifies the links return 200. Health content has no YMYL handling.
9. **GEO coverage is narrow.** `src/lib/geo.ts` only checks Gemini, and the site's Hostinger firewall may block AI crawlers, which no check detects.

## What to build (in this order)

**A. Link quality (highest value).**
- Raise the similarity threshold (start at 0.6, make it configurable), cap candidates at 3, and allow zero links. Fix the "3 to N" prompt bug: the instruction becomes "use 0 to N of these only if each fits the sentence naturally; do not mention that a link exists".
- Add `site.link_excludes` (post IDs or URL patterns, default to any post flagged as test, sample, or hello-world) and exclude them from indexing and linking.
- Add a post-generation validator that rejects an article whose internal link anchor sentences reference "our guide", "our report", "first post", "welcome note" or any claim about the site's own history, and regenerates only the offending paragraph.
- Move linking to publish time: after publishing article N, run a link pass that (a) inserts 2 to 3 relevant links into N from already published posts, and (b) proposes one natural link from 2 to 3 older related posts back to N, using a minimal sentence-level edit. In batch_preview mode, show these edits as a diff for approval. Add a "Keep reading" block as a fallback.

**B. Rank Math and Yoast fields done properly.**
- Save `rank_math_focus_keyword`, `rank_math_title` and `rank_math_description` (and the Yoast equivalents). Use the Rank Math REST update endpoint if it works with application passwords, otherwise ship a tiny optional companion mu-plugin that registers those meta keys for REST, and document the install in the README.
- After every publish, read the values back. If they did not stick, mark the article "seo_meta_failed" and show it in the dashboard instead of silently continuing.
- Ask the writer for a separate `seo_title` budgeted so the rendered title (including the brand suffix and separator, read from the site settings) is at most 60 characters, and a `meta_description` of 130 to 155 characters containing the focus keyword. Keep the on-page headline separate and natural.
- Separate "target query" from "title": never publish the raw autocomplete phrase as the title or slug. Slugs should be 3 to 5 words.

**C. Images.**
- After choosing any stock or AI image, run a Gemini vision check: reject logos, visible text or watermarks, isolated cutouts on plain backgrounds, and images that do not show the topic. Try the next candidate on rejection.
- Generate alt text from the image itself plus the surrounding heading: one sentence, 60 to 125 characters, describes what is visible, no "image of", no keyword stuffing, no photographer credit. Put the credit in the caption instead.
- Store featured images (or a crop) at 1200 x 630 or larger for social sharing.

**D. Honest voice and E-E-A-T.**
- Add `site.author_facts` (real, user-supplied experience and credentials). Update `SYSTEM` so the writer may only use first-person experience that appears in `author_facts`; otherwise write in an evidence-led "you" and "we" voice with no invented anecdotes, readers, tests or results.
- Add a deterministic linter that runs on every draft: em dashes, a banned-phrase list (delve, leverage, utilize, robust, game changer, transformative, "profound", "tremendous", "in today's world", and similar), invented-experience patterns ("I tested", "readers noted", "in my years of"), and unsupported superlatives. Auto-fix what is safe, regenerate the paragraph for the rest.
- Add a YMYL mode for health and money categories: require authoritative sources (government, university, major medical bodies), a visible "last reviewed" date, soften absolute claims, and append the site's disclaimer note.
- Validate every external link: HTTP 200, not a bare homepage, and drop or replace the rest. Flag any quoted price or plan detail and require a "checked on" date next to it.

**E. Structure for AI answers.**
- Add a 3-bullet "Key takeaways" block at the top, keep answer-first H2 sections, add visible "Last updated" and `dateModified`, link the byline to the About page, and base FAQ questions on real queries (autocomplete and People Also Ask style questions) instead of invented ones. Require at least one element of original value per article (a checklist, decision table, or worked example).

**F. Taxonomy and calendar.**
- Add `site.columns` (name, WordPress category, description). Classify each keyword into a column, assign the category and 3 to 5 tags at publish, and make `buildCalendar()` balance the schedule across columns so no column is starved.

**G. Pre-publish QA gate and GEO monitoring.**
- Build a QA score for each article run against the rendered draft: one H1, keyword in the first 100 words, in the SEO title, in one H2 and in the description; title and description lengths; every image has good alt text; no banned links; external links live; valid JSON-LD; word count; reading level. Store the score, show failures in the dashboard, and block "approved" while any hard check fails.
- Add a weekly site health check that fetches `robots.txt` and tests access for GPTBot, ClaudeBot, PerplexityBot and Google-Extended, and confirms the site's `llms.txt` and sitemap load. Report anything blocked.
- Extend `geo.ts` with a second engine behind the same interface (Perplexity's API if the free allowance fits, otherwise OpenAI search), record cited URLs, and queue a refresh for articles that are never cited for their target prompt.

## How to work

1. Read the code first, then write a short plan with the files you will change and any migrations. Wait for my OK on the plan before editing.
2. Make small commits per section (A through G), each with tests where the logic is pure (link validator, linter, title budget, QA scorer).
3. Provide a one-command dry run that regenerates the six audited keywords for justgoodworld.com in preview mode and prints a before/after QA score table, without publishing.
4. Do not publish or edit live WordPress content as part of this work.

Definition of done: a regenerated article for each of the six audited keywords passes every hard QA check, has zero off-topic internal links, a Rank Math focus keyword, title and description that read back correctly from WordPress, descriptive alt text on every image, no invented personal experience, and a rendered title of 60 characters or fewer.
