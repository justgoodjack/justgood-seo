import { generate } from "./gemini";
import { enforceSeo } from "./seoFix";
import { lintHtml, type LintFinding } from "./lint";
import { validateLinks } from "./linkRules";
import { fitSeoTitle, slugFromTitle, isRawKeyword, fitMeta } from "./titles";
import { JUSTIN_VOICE, DEFAULT_DISCLAIMERS } from "./persona";
import { pickFacts, stripUnsupportedExperience } from "./experience";
import { pickShape, shapeMarker } from "./shapes";
import { writeStaged } from "./staged";
import { findYouTubeVideo } from "./media";
import type { LinkCandidate } from "./linker";
import type { Site } from "./types";

export interface Draft {
  title: string;
  seoTitle: string;
  lint: LintFinding[];
  slug: string;
  metaDesc: string;
  imagePrompt: string;
  html: string;
  faq: { q: string; a: string }[];
  sources: { uri: string; title: string }[];
}

const SYSTEM = `You are a senior SEO editor writing for a real blog. Write original, accurate, genuinely useful articles for humans first.
Hard rules:
- Ground every factual claim with Google Search. Never invent statistics, studies, quotes, prices, or product details. If you cannot verify something, leave it out.
- Structure: open every H2 section with a direct, self-contained 2-sentence answer, then expand. Follow the STRUCTURE instruction you are given for tables and FAQ; do not add them when it says not to.
- Cite primary sources inline with <a href> links to the real source pages you found. Link text must be descriptive.
- Output clean semantic HTML only for the body: h2, h3, p, ul, ol, li, table, strong, em, a, blockquote. No h1, no <html>/<body>, no inline styles, no scripts, no markdown.
- Insert exactly 2 image placeholders as HTML comments in the form <!--IMG: short concrete visual description, no text in image--> directly after the opening answer of two different H2 sections. Never write <img> tags yourself. Descriptions must describe a scene with no writing in it (no signs, placards, posters, books, screens, labels) and must not repeat the article title.
- Search phrase rules:
  * The target phrase is what people type, not how people write. Say it in natural English. If the phrase is ungrammatical ("burnout recovery after quitting job"), always write the correct version ("recovering from burnout after you quit a job").
  * Cover the topic in the opening paragraph and in one or two headings, in your own words.
  * Never repeat the same phrase more than 4 times in the whole article. Repetition is keyword stuffing, which Google treats as spam.
  * Link to at least 2 trusted outside sources (government, research, major publications) inside the text, plus the internal links you are given.
  * Link the exact page that supports the claim. Never cite a home page. If you cannot open and check a source, cut the claim instead of admitting you did not check it.
- If the title promises a number of items, deliver exactly that many. Never mention another article on this blog unless you link to it.
- Safety: before naming a product, check for recalls and say so if there is one.
- Readability rules: paragraphs of 2 to 4 sentences (under 90 words), sentences mostly under 20 words, active voice, plain words, short lists where they help.
- No filler intros ("In today's fast-paced world"), no AI-sounding clichés, no em dashes.
- Value: every section must contain something a reader cannot get from the first page of search results: a specific number, a named example, a concrete step, a trade-off, or a clear opinion with a reason. Cut generic advice and filler. Prefer "you" over "I".
- Honesty: you are writing as a named author. Use first-person experience ONLY from the AUTHOR FACTS you are given, and only lightly. Never invent personal stories, meetings, interviews, tests, purchases, apartments, jobs, reader emails, clients, or results; if it is not in the AUTHOR FACTS you were given, you did not live it. Never claim to be a doctor, trainer, financial adviser, accountant or lawyer. Use hedged language for health and money ("may", "often", "for many people"), never "guaranteed" or "cures".
- Internal links: never claim a past relationship with the linked post ("as we covered before"). Link each URL at most once.`;

function stripUnsafe(html: string): string {
  return html
    .replace(/^```(?:html)?\s*/i, "")
    .replace(/```\s*$/, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<\/?(html|head|body)[^>]*>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/^[ \t]*={3,}[A-Z0-9_ ]{2,24}={3,}[ \t]*$/gm, "") // stray ===EOF=== / ===END=== / ===BODY=== lines
    .trim();
}

function parseSections(text: string) {
  const m = text.match(/===META===\s*([\s\S]*?)\s*===BODY===\s*([\s\S]*)/);
  if (!m) throw new Error("Writer output missing ===META=== / ===BODY=== markers");
  const meta = JSON.parse(m[1].replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim());
  return { meta, body: m[2] };
}

export async function writeArticle(site: Site, keyword: string, links: LinkCandidate[], extraContext = "", guard?: (o: { title: string; meta_description: string; sections: { h2: string }[] }) => Promise<void>, opts: { recentShapes?: (string | null)[] } = {}): Promise<Draft> {
  const voice = site.voice_prompt ? `Brand voice and rules:\n${site.voice_prompt}\n` : "";
  const examples = site.example_urls.length ? `Match the tone of these example posts if you can read them: ${site.example_urls.join(", ")}\n` : "";
  const linkBlock = links.length
    ? `You MAY link up to ${links.length} of these internal posts, only where the link genuinely helps the reader and fits the sentence. Linking none is better than a forced link. Use descriptive anchor text, each URL once, these exact URLs and no other internal URLs:\n${links.map((l) => `- ${l.url} (${l.title})`).join("\n")}\n`
    : "Do not add any internal links.\n";
  const facts = (site.author_facts ?? []).filter(Boolean);
  const shape = pickShape(keyword, opts.recentShapes);
  const chosen = pickFacts(facts, keyword);
  const persona = facts.length ? `${JUSTIN_VOICE}\nAUTHOR FACTS you may draw on (the ONLY first-person experience allowed; mention at most one, in one or two sentences, and only if it fits naturally; otherwise write without any "I"):\n${chosen.map((f) => `- ${f}`).join("\n")}\nSTRUCTURE: ${shape.instruction}\n` : `STRUCTURE: ${shape.instruction}\n`;
  const dis = { ...DEFAULT_DISCLAIMERS, ...(site.disclaimers ?? {}) };
  const isMoney = /\b(money|cost|price|budget|invest|tax|insur|loan|salary|income|save|fee)\b/i.test(keyword);
  const isHealth = /\b(health|fitness|workout|exercise|injur|diet|nutrition|sleep|pain|recovery|medical)\b/i.test(keyword);
  const ymyl = /\b(money|cost|price|budget|invest|tax|insur|loan|salary|income|save|fee|health|fitness|workout|exercise|injur|diet|nutrition|sleep|pain|recovery|medical)\b/i.test(keyword)
    ? "This topic touches money or health. Prefer authoritative sources (government, major institutions), soften claims, give prices as examples with the date checked, and do not give personalised financial or medical advice.\n" : "";

  const prompt = `Blog: ${site.name} (${site.domain}). Niche: ${site.niche || "general"}.
${persona}${ymyl}${voice}${examples}Target keyword: "${keyword}"
${extraContext}
Write a complete article of roughly 1,400 to 1,900 words that would deserve to rank for the keyword and be quoted by AI assistants.
${linkBlock}
Respond in EXACTLY this format, nothing before or after:
===META===
{"title": "...(45 to 60 chars, a real headline a person would click, never just the bare keyword; clearly about the keyword topic, in natural English; use a number only if the article has exactly that many items)", "slug": "3-to-5-meaningful-words-in-kebab-case", "meta_description": "...(140 to 155 chars, says what the reader gets in natural English, ends with a reason to click)", "image_prompt": "...(one sentence describing a hero PHOTO SCENE in this style: ${site.image_style}. Describe only visible subjects, setting, light and mood. Never include the article title or any words, and avoid scenes where writing would appear: no signs, placards, posters, books, screens or labels)", "faq": [{"q": "...", "a": "...(1-3 sentences, plain text)"}]}
===BODY===
<the HTML body>`;

  // Outline first, then section by section. If staging fails for any reason, fall back to one single call.
  let meta: Record<string, unknown>, body: string, r: { sources: { uri: string; title: string }[] };
  try {
    const ctx = `Blog: ${site.name} (${site.domain}). Niche: ${site.niche || "general"}.\n${persona}${ymyl}${voice}${examples}${extraContext}`;
    const st = await writeStaged(SYSTEM, ctx, keyword, site.image_style, linkBlock, guard, shape);
    meta = st.meta; body = st.body; r = { sources: st.sources };
  } catch (e) {
    if ((e as Error).message.startsWith("DUPLICATE:")) throw e; // a repeat is not a failure to retry as one big call
    const one = await generate({ system: SYSTEM, prompt, grounding: true, temperature: 0.6 });
    ({ meta, body } = parseSections(one.text)); r = one;
  }

  let html = stripUnsafe(body);

  // Optional YouTube embed, placed after the first section.
  const vid = await findYouTubeVideo(keyword).catch(() => null);
  if (vid) {
    const embed = `<figure class="wp-block-embed"><iframe width="560" height="315" src="https://www.youtube-nocookie.com/embed/${vid.id}" title="${vid.title.replace(/"/g, "&quot;")}" loading="lazy" allowfullscreen></iframe></figure>`;
    const idx = html.indexOf("<h2", html.indexOf("<h2") + 3);
    html = idx > 0 ? html.slice(0, idx) + embed + html.slice(idx) : html + embed;
  }

  // Dedupe grounded sources by host+path.
  const seen = new Set<string>();
  const sources = r.sources.filter((s) => (seen.has(s.uri) ? false : (seen.add(s.uri), true)));

  // The basics never depend on the AI remembering: title, web address, description, links and wording are enforced in code.
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  let title = String(meta.title ?? "").slice(0, 120).trim();
  if (!title || isRawKeyword(title, keyword)) title = `${cap(keyword)}: What to Know Before You Start`; // last resort, a person should rename it
  const suffix = site.title_suffix ?? "";
  const seoTitle = fitSeoTitle(title, suffix);
  let slug = slugFromTitle(title, keyword);
  if (isRawKeyword(slug.replace(/-/g, " "), keyword)) slug = slugFromTitle(`${title} guide`, keyword);
  const metaFit = fitMeta(String(meta.meta_description ?? ""), keyword);
  const fixed = enforceSeo({ title, slug, metaDesc: metaFit.text, html }, keyword);
  const linked = validateLinks(fixed.html, links.map((l) => l.url), site.domain, 3);
  const stripped = stripUnsupportedExperience(linked.html, facts); // delete invented personal stories outright
  const linted = lintHtml(stripped.html, facts);
  for (const s of stripped.removed) linted.findings.push({ id: "invented", label: "Removed an unsupported personal claim", detail: s.slice(0, 140), fixed: true });
  linted.html = `${shapeMarker(shape.id)}\n${linted.html}`;
  const note = [isMoney ? dis.money : "", isHealth ? dis.health : ""].filter(Boolean).join(" ");
  if (note) linted.html += `\n<p class="jg-disclaimer"><em>${note}</em></p>`;

  return {
    title,
    seoTitle,
    lint: linted.findings,
    slug: fixed.slug,
    metaDesc: fixed.metaDesc,
    imagePrompt: String(meta.image_prompt ?? `${keyword}, ${site.image_style}`),
    html: linted.html,
    faq: Array.isArray(meta.faq) ? meta.faq.filter((f: { q?: string; a?: string }) => f.q && f.a) : [],
    sources,
  };
}

export function faqJsonLd(faq: { q: string; a: string }[]) {
  if (!faq.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** Appended at publish time (not stored in html_body, so the editor stays clean). */
export function withSchema(html: string, faq: unknown): string {
  if (!faq) return html;
  return `${html}\n<script type="application/ld+json">${JSON.stringify(faq).replace(/</g, "\\u003c")}</script>`;
}
