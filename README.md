# SEO + GEO Engine

Multi-site WordPress SEO and GEO automation on Supabase + Vercel Hobby + free API tiers.

## Setup
1. Supabase: run every file in `supabase/migrations` in the SQL editor, in order (0001, 0002, 0003...). Newer files add features and are safe to run once.
2. Copy `.env.example` to `.env.local` and fill it in (`openssl rand -base64 32` for ENCRYPTION_KEY).
3. `npm install && npm run dev`, sign in with DASHBOARD_PASSWORD, add a blog.
4. In Settings: test WordPress, index posts, load the author profile. Then use the weekly loop below.
5. Deploy to Vercel, add the same env vars. The four crons in `vercel.json` run daily (01/03/05/07 UTC).

## Notes
- Google Trends has no official API, so keyword popularity uses Autocomplete hit counts plus Gemini classification. GSC data feeds back in via the refresh queue.
- Only Gemini is checked for GEO citations so far. ChatGPT/Perplexity can be added in `src/lib/geo.ts`.
- FAQ JSON-LD is added as a script tag; WordPress may strip it if the user lacks `unfiltered_html` (the WP test button reports this).
- A person approves every article. There is no autopilot.

## The weekly loop
1. **Interview**: press "Give me 4 topics" and answer the questions (about 5 minutes each). No answers, no article.
2. **Overnight** (or "Write it now"): the app finds sources, opens each page, keeps only facts whose exact sentence is on the page, and writes from your answers and those facts.
3. **Review**: fix what sounds off and approve. The gate blocks leftovers, stuffing, unsupported claims and missing sources.
4. **Publish**: approved articles take the next open publishing day, at most one new article a day.

`ANTHROPIC_API_KEY` is optional. With it, Claude writes and judges; Gemini still researches. If Claude fails, Gemini takes over and the draft says so.

## Tests
`for t in quality gate editorial engine; do npx tsx tests/$t.test.ts & done; wait`
