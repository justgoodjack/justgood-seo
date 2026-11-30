// Automatic revise loop: grade the draft with the in-code checker, ask the model to fix ONLY what failed, grade again.
import { generate } from "./gemini";
import { checkSeo, plain, type Check } from "./seoCheck";
import { lintHtml } from "./lint";
import { validateLinks } from "./linkRules";
import { enforceSeo } from "./seoFix";

// Checks a model edit can reasonably fix. Length-type issues are left alone to avoid bloating the article.
const FIXABLE = new Set(["kw-intro", "kw-subheading", "kw-density", "answer-first", "opening", "faq", "structure", "cited", "facts", "external", "paragraphs", "subheadings", "invented", "feedback", "credential", "absolute"]);

export interface ReviseResult { html: string; metaDesc: string; rounds: number; before: number; after: number; remaining: Check[] }

export async function reviseDraft(
  d: { title: string; slug: string; metaDesc: string; html: string },
  keyword: string, domain: string, allowedLinks: string[], facts: string[], maxRounds = 2,
): Promise<ReviseResult> {
  const grade = (html: string) => checkSeo({ keyword, title: d.title, slug: d.slug, metaDesc: d.metaDesc, html, domain, facts });
  let html = d.html, res = grade(html);
  const before = res.total; let rounds = 0;
  while (rounds < maxRounds) {
    const todo = res.checks.filter((c) => !c.ok && FIXABLE.has(c.id));
    if (!todo.length) break;
    rounds++;
    const prompt = `Revise this article HTML. Fix ONLY the failing items below and change nothing else. Keep every other sentence, heading, link, image placeholder and the HTML structure exactly as is. Never add invented facts, experiences or statistics; if an item needs a fact you cannot verify, leave it. No em dashes.
Target keyword: "${keyword}"
Failing items:
${todo.map((c) => `- ${c.label}: ${c.detail}`).join("\n")}
Return ONLY the full corrected HTML body.

${html}`;
    try {
      const r = await generate({ prompt, grounding: true, temperature: 0.3 });
      let next = r.text.replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "").trim();
      if (plain(next).split(/\s+/).length < plain(html).split(/\s+/).length * 0.8) break; // the model dropped content: keep the earlier draft
      next = validateLinks(next, allowedLinks, domain, 3).html;
      next = lintHtml(next, facts).html;
      next = enforceSeo({ title: d.title, slug: d.slug, metaDesc: d.metaDesc, html: next }, keyword).html;
      const nr = grade(next);
      if (nr.total < res.total) break; // never accept a worse draft
      html = next; res = nr;
    } catch { break; }
  }
  return { html, metaDesc: d.metaDesc, rounds, before, after: res.total, remaining: res.checks.filter((c) => !c.ok) };
}
