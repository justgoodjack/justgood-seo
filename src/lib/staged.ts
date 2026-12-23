// Outline first, then one focused call per section. Smaller steps are easier for any model to get right.
import { generate, parseJson } from "./gemini";
import type { Shape } from "./shapes";

export interface Outline { title: string; meta_description: string; image_prompt: string; slug?: string; sections: { h2: string; point: string }[]; faq: { q: string; a?: string }[] }
export interface StagedResult { meta: Record<string, unknown>; body: string; sources: { uri: string; title: string }[] }

const clean = (h: string) => h.replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "").trim();

/** The planning call: structure only, no prose. */
export async function planOutline(system: string, context: string, keyword: string, imageStyle: string, shape?: Shape): Promise<Outline> {
  const prompt = `${context}
Plan (do not write) an article for the target keyword "${keyword}".
Return JSON only: {"title": "45 to 60 chars, a real headline in natural English, clearly about the topic, never the bare keyword; use a number only if you plan exactly that many items", "meta_description": "140 to 155 chars, natural English, says what the reader gets", "image_prompt": "one sentence hero PHOTO scene in this style: ${imageStyle}; no writing, signs or screens", "sections": [{"h2": "heading", "point": "one sentence: what this section must establish"}], "faq": [{"q": "question"}]}
Rules: ${shape ? `${shape.sections[0]} to ${shape.sections[1]}` : "5 to 7"} sections. One or two headings name the topic in natural English; never paste the raw search phrase into headings. The first section directly answers the main question. ${shape && !shape.table ? "Do not plan a comparison table." : "One section may use a comparison table or list."} ${shape && !shape.faq ? "Return an empty faq array." : "4 to 5 FAQ questions."} Make the headings specific and different from generic template headings (avoid starting several with Why or What). No em dashes.`;
  const r = await generate({ system, prompt, json: true, temperature: 0.5 });
  const o = parseJson<Outline>(r.text);
  if (!o.sections?.length || o.sections.length < 3) throw new Error("Outline had too few sections");
  return o;
}

async function section(system: string, context: string, keyword: string, o: Outline, i: number, linkBlock: string) {
  const s = o.sections[i];
  const prompt = `${context}
Article: "${o.title}" (keyword "${keyword}"). Full outline: ${o.sections.map((x, n) => `${n + 1}. ${x.h2}`).join(" | ")}
Write ONLY section ${i + 1}: <h2>${s.h2}</h2> then its body. Goal: ${s.point}
- Open with a direct, self-contained 2-sentence answer, then expand in short paragraphs (2 to 4 sentences). ${i === 0 ? "This is the opening section: make the topic clear in the first sentence, in natural English." : ""}
- Never repeat the raw search phrase; use natural wording or a pronoun.
- Ground every fact with Google Search; cite 1 to 2 real outside sources inline with <a href>. Never invent numbers, prices or quotes.
- ${i === 1 || i === 2 ? "Place one <!--IMG: concrete visual scene, no text in image--> placeholder right after the opening answer. " : ""}Do not repeat other sections. Do not write a conclusion or FAQ.
- 160 to 320 words. Include at least one specific (a number, named example, concrete step or trade-off) that a generic article would not have. No invented personal stories. Clean HTML only (h2, h3, p, ul, ol, li, table, strong, em, a). No markdown.
${linkBlock}`;
  const r = await generate({ system, prompt, grounding: true, temperature: 0.6 });
  return { html: clean(r.text), sources: r.sources };
}

export async function writeStaged(system: string, context: string, keyword: string, imageStyle: string, linkBlock: string, afterOutline?: (o: Outline) => Promise<void>, shape?: Shape): Promise<StagedResult> {
  const o = await planOutline(system, context, keyword, imageStyle, shape);
  if (afterOutline) await afterOutline(o); // may throw to stop before any section is written
  const results: { html: string; sources: { uri: string; title: string }[] }[] = [];
  for (let i = 0; i < o.sections.length; i += 3) { // three at a time keeps us inside the time limit and the API rate limit
    const batch = await Promise.all(o.sections.slice(i, i + 3).map((_, k) => section(system, context, keyword, o, i + k, linkBlock)));
    results.push(...batch);
  }
  const wantFaq = !shape || shape.faq;
  const faqR = wantFaq ? await generate({
    system, grounding: true, temperature: 0.5,
    prompt: `${context}\nWrite the FAQ for "${o.title}". Return JSON only: [{"q":"...","a":"1 to 3 plain sentences, grounded in search, no invented facts"}] for exactly these questions: ${JSON.stringify(o.faq.map((f) => f.q))}`,
  }) : { text: "[]", sources: [] as { uri: string; title: string }[] };
  let faq: { q: string; a: string }[] = [];
  try { faq = parseJson<{ q: string; a: string }[]>(faqR.text).filter((f) => f.q && f.a); } catch { /* keep none */ }
  const faqHtml = faq.length ? `<h2>Frequently Asked Questions</h2>\n${faq.map((f) => `<h3>${f.q.replace(/\?*$/, "?")}</h3>\n<p>${f.a}</p>`).join("\n")}` : "";
  return {
    meta: { title: o.title, meta_description: o.meta_description, image_prompt: o.image_prompt, faq },
    body: [...results.map((r) => r.html), faqHtml].filter(Boolean).join("\n\n"),
    sources: [...results.flatMap((r) => r.sources), ...faqR.sources],
  };
}
