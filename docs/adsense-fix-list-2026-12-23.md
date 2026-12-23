# AdSense fix list, 2026-12-23

Every one of the 13 live articles was read in full. Every one needs at least one fix. Part 1 can be done now, no input needed. Part 2 needs Justin.
Do not change live posts without Justin's go-ahead. Back up first (see `wordpress/backups/`). FAQ text also lives in the FAQ schema block at the end of some posts, so change it in both places.

## Correction to the earlier brief

`content-recovery-brief-v2.md` says four articles lack a health note. That is wrong: the theme adds it on the page.

## Part 1. Exact corrections

### Safety first: #179 Home Weights for Small Spaces
The article names BowFlex SelectTech 552s as an option and only says "certain consumer dial dumbbells" had a hazard. On 5 June 2025 the US CPSC announced a recall of about 3.8 million BowFlex 552 and 1090 dumbbells because plates can come off the handle.
- Replace the paragraph "Lifters who prefer lightning-fast weight changes ... dropping them on hard floors." with:
  > If you want faster weight changes, dial and twist-handle sets such as NÜOBELL are the usual choice. Check for recalls before you buy, especially second-hand. In June 2025 the US Consumer Product Safety Commission announced a recall of about 3.8 million BowFlex 552 and 1090 adjustable dumbbells because the weight plates can come off the handle during use. If you own a pair, stop using them and follow the recall notice.
- Link "recall" to https://www.cpsc.gov/Recalls/2025/Johnson-Health-Tech-Trading-Recalls-BowFlex-Adjustable-Dumbbells-Due-to-Impact-Hazard-Including-3-7-Million-Sold-by-Nautilus-Inc (open it and confirm the wording first).
- Lead photo shows 2 kg dumbbells and a gym ball. The article is about heavy training. Replace it.
- "resold for seventy to eighty percent of its original purchase price" and the VOC paragraph have no source. Source them or cut them.

### #183 Leg Workouts at Home That Go Easier on the Knees
- Spanish squat: "completely offloading the patellar tendon" is wrong. Studies measure high load on that tendon, which is why it is used in tendon rehab. Replace the last sentence with:
  > Physical therapists often use it in patellar tendon rehab because it loads the quadriceps and the tendon while you hold still. Treat it as loaded work, not as a way to rest the tendon.
- "Wall Sits with Isometric Abduction" tells readers to squeeze a block between the knees. Squeezing is adduction. Rename it "Wall Sits with a Squeeze" and drop "or looped band".
- "Isometrics are proven pain-relievers for irritated tendons" -> "Some people find isometric holds ease tendon pain".
- "that pressure causes immediate inflammation" -> "that pressure can be painful".
- "gold-standard conservative treatment" plus a link to the arthritis.org home page -> link the exact page or cut the sentence.
- FAQ "Squats are safe if modified" -> "Many people with knee osteoarthritis can squat with changes. Ask your doctor or physical therapist which version suits you."

### #169 17 Things to Do Instead of Scrolling
- The article lists 11 activities (5 outdoor, 6 indoor), not 17. Change the title to "11 Things to Do Instead of Scrolling" and "Seventeen" in the excerpt and description to "Eleven". Keep the web address.
- "natural symptom of dopamine withdrawal" and "rapid-fire dopamine bursts" are not sourced. Cut both.

### #314 Tall Passenger on a Budget Airline
- One paragraph stops at a comma: "on a short hop I keep everything I can as carry-on,". End it with a full stop.
- "tall passenger" appears 9 times. Use "you" or "if you are tall" in most of them.

### #316 Huberman Morning Routine: My Gym Version
- It prints "I have not checked the research behind each one", twice, on a health topic, and it is the lead story on the home page. Most of the article retells someone else's routine. Move it to draft until it is rewritten around Justin's own gym mornings, with the research checked.

### #248 A Sleep Schedule You Can Actually Keep
- Two sentences point to a removed article with no link: "you can explore our breakdown of habits that support better sleep" and "a few low-effort swaps from our evening sleep habits guide". Delete both.
- "sleep hygiene schedule" appears 14 times. Keep 4 at most.
- "Catching up on sleep on weekends is mostly a myth" -> "Sleeping in at weekends does not fully make up for short nights, and it can shift your body clock."

### #237 Recovering From Burnout After You Quit a Job
- "burnout recovery after quitting job" appears 10 times, including three headings. It is broken English. Rewrite every one.
- "nervous system" appears 13 times. Keep 2.
- "crash state known as decompensation" is not a term from the cited WHO page. Cut it.
- The WHO is linked at two different addresses for the same page. Keep the one with "burn-out" after opening it.
- Replace the apa.org home page link with an exact page or cut it.

### #206 A Home Office on a Small Budget
- "frees up capital to build an emergency fund on an ordinary income" is the title of a removed article. Cut the clause.
- "yield the exact same physical support as costly retail gear" is credited to Mayo Clinic. Change to "can help without buying new furniture".
- "low budget home office ideas" appears 8 times. Keep 3.
- The Home Depot and UCLA links are home pages. Link the exact page or cut the claim.

### #163 A 10-Minute Morning Mobility Routine
- FAQ "daily practice is completely safe" -> "daily practice suits most healthy people. Stop if something hurts."
- The jospt.org link is a home page. Link the paper or cut "Clinical insights from".

### #162 How to Set Up a Desk When You Are Tall
- The height table is credited to ANSI/BIFMA through a home page link. Find the real source or say how the numbers were worked out.
- The Cornell link is a home page. Link the page on reclining and on the 20-8-2 routine.

### #55, #65, #73 (Travel)
- Under 400 words, no photos, no sources, while the About page says every story shows its sources. Expand them or move them to draft.

### Every citation
Outside sites could not be opened from the session that wrote this list. Open every source link once and confirm that it loads and says what the article claims.

### Theme 1.4.1
- Hides a column from the menu, home page bar and footer until it has a story (Tech today).
- Stops showing "Last updated December 20" on a story dated December 21.
- WordPress settings still say "useful tech" in the site tagline (Settings, General). Remove it until Tech has stories.

## Part 2. What only Justin can add

The eleven older articles contain one first-person sentence between them. That is the gap no edit can close. For each story kept, he supplies:
1. One thing he does, with a detail nobody else would know.
2. One thing that went wrong or that he changed his mind about.
3. One or two of his own photos (phone photos are fine).

Rewrite in this order, because he has lived these: #162 tall desk, #73 packing, #55 jet lag, #237 burnout, #179 weights. Keep #206, #169, #248 only if he has something real to add. Otherwise move them to draft. Fewer strong stories beat more weak ones.

## Ready to re-apply when
- [ ] Every item in Part 1 is done, and every kept story passes `tests/editorial.test.ts` rules through the approval gate.
- [ ] Every kept story has Justin's own detail, and most have one of his photos.
- [ ] No empty section, no story under about 800 words.
- [ ] At least four weeks of steady publishing.
- [ ] Search Console shows the stories indexed and some real search visits. The rejection names "genuine user interest".
