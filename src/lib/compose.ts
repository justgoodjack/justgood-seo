// Writes an article from two things only: what the author told us, and facts found word for word on real pages.
import { ask, askJson } from "./ai";
import { answered, type Material, type VerifiedFact } from "./material";
import { DEFAULT_DISCLAIMERS, JUSTIN_VOICE } from "./persona";
import { editorialIssues } from "./editorial";
import { isExperienceClaim, stripUnsupportedExperience } from "./experience";
import { lintHtml } from "./lint";
import { pickShape, shapeMarker } from "./shapes";
import { setTake, getTake } from "./take";
import { fitMeta, fitSeoTitle, isRawKeyword, slugFromTitle } from "./titles";
import { plain } from "./seoCheck";
import { touchesHealth, touchesMoney } from "./care";
import { valueCheck, type ValueResult } from "./value";
import type { LinkCandidate } from "./linker";
import type { Site } from "./types";

export interface Plan { title: string; meta_description: string; angle: string; take: string; image_prompt: string; sections: { h2: string; point: string; answers?: number[]; facts?: number[] }[] }
export interface Draft { title: string; seoTitle: string; slug: string; metaDesc: string; html: string; imagePrompt: string; value: ValueResult | null; attention: string[]; sources: { uri: string; title: string }[] }

const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** The pull-quote is the author's own words. If the AI changed them, fall back to the answer itself. */
export function chooseTake(proposed: string, m: Material): string {
  const all = answered(m).map((x) => x.a.trim().replace(/\s+/g, " "));
  const p = (proposed ?? "").trim().replace(/\s+/g, " ");
  if (p.length >= 40 && all.some((a) => flat(a).includes(flat(p)))) return p;
  const best = [...all].sort((a, b) => Number(/\bI\b/.test(b)) - Number(/\bI\b/.test(a)) || b.length - a.length)[0] ?? "";
  let out = "";
  for (const s of best.split(/(?<=[.!?])\s+/)) { if (out && (out + " " + s).length > 320) break; out = out ? `${out} ${s}` : s; }
  return out;
}

const NUM = /\d[\d,]*(?:\.\d+)?/g;
/** Numbers in the article that came from neither the author nor a checked page. Small counts and recent years are fine. */
export function unbackedNumbers(html: string, backing: string[]): string[] {
  const clean = (n: string) => n.replace(/,/g, "").replace(/^0+(?=\d)/, "");
  const known = new Set((backing.join(" ").match(NUM) ?? []).map(clean));
  const body = plain(html.replace(/<h2[^>]*>Sources<\/h2>[\s\S]*$/i, ""));
  return [...new Set((body.match(NUM) ?? []).map(clean))].filter((n) => !known.has(n) && !(Number(n) <= 12 && !n.includes(".")) && !/^20[23]\d$/.test(n));
}

/** Only checked pages and offered posts may be linked. Anything else keeps its words and loses its link. */
export function keepLinks(html: string, allowed: string[]): string {
  const key = (u: string) => u.replace(/&amp;/g, "&").replace(/[#?].*$/, "").replace(/\/$/, "").toLowerCase();
  const ok = new Set(allowed.map(key));
  return html.replace(/<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (full, href: string, inner: string) => (ok.has(key(href)) ? full : inner));
}

const tidy = (h: string) => h.replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "").replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, "").replace(/<\/?(html|head|body|article|main)[^>]*>/gi, "").replace(/<h1[\s\S]*?<\/h1>/gi, "").replace(/\son\w+="[^"]*"/gi, "").replace(/^[ \t]*={3,}.*={3,}[ \t]*$/gm, "").trim();
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const longDate = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

const RULES = `You are the editor of a small personal magazine. You turn the author's spoken answers and a list of checked facts into an article people finish.
Hard rules:
- Two sources only: THE AUTHOR'S ANSWERS and CHECKED FACTS. If something is in neither, you may give plain common knowledge or ordinary reasoning, but no number, price, date, study, quote, product claim or personal story.
- First person means the author. Use only what the author said. Do not add detail, feeling, place or outcome. Do not exaggerate.
- When you use a checked fact, link its page in the same sentence: <a href="URL">descriptive words</a>. Never state it more strongly than the fact does.
- The author's experience is the spine of the article. Checked facts support it or argue with it. Say so when they disagree.
- Take a position. Name who the advice is wrong for.
- Write like a well-traveled friend: short, plain sentences, dry humor where it is natural. No filler, no summary paragraph, no "whether you are X or Y", no rhetorical questions, no "It is not just X, it is Y".
- Never use em dashes or en dashes. Never repeat a search phrase. Avoid: delve, unlock, game-changer, seamless, journey, nervous system (unless it is a checked fact), "rather than" more than twice.
- Health and money: hedge honestly, no "completely safe", "proven", "guaranteed".
- Output clean HTML only: h2, h3, p, ul, ol, li, table, strong, em, a. No h1, no markdown, no comments.`;

export interface ComposeInput { site: Site; topic: string; material: Material; links: LinkCandidate[]; already?: string; recentShapes?: (string | null)[]; existing?: string; guard?: (p: Plan) => Promise<void> }

export async function composeArticle(c: ComposeInput): Promise<Draft> {
  const { site, topic, material: m } = c;
  const answers = answered(m), facts: VerifiedFact[] = m.facts ?? [];
  const shape = pickShape(topic, c.recentShapes ?? []);
  const ownWords = answers.map((x) => x.a);
  const brief = `Blog: ${site.name}. ${site.niche || ""}
${JUSTIN_VOICE}
${site.voice_prompt ? `More voice notes: ${site.voice_prompt}\n` : ""}Topic: ${topic}
THE AUTHOR'S ANSWERS (true, in the author's words):
${answers.map((x, i) => `[A${i + 1}] Asked: ${x.q}\nSaid: ${x.a}`).join("\n")}
CHECKED FACTS (each was found word for word on the page):
${facts.length ? facts.map((f, i) => `[F${i + 1}] ${f.fact} | Exact words: "${f.quote}" | ${f.url}`).join("\n") : "None. Write from the answers and do not state outside facts."}
${c.links.length ? `OTHER POSTS ON THIS BLOG you may link once each, only if it truly helps: ${c.links.map((l) => `${l.url} (${l.title})`).join("; ")}\n` : ""}${c.already ?? ""}${c.existing ? `THE CURRENT VERSION of this post is below for reference only. It was judged generic. Keep its topic. Do not reuse its sentences or its unsourced claims.\n${c.existing.slice(0, 4000)}\n` : ""}`;

  const plan = await askJson<Plan>({
    task: "write", system: RULES, temperature: 0.5,
    prompt: `${brief}
Plan the article. Shape: ${shape.instruction.replace(/\s*(No|Include one|One) (comparison )?table[^.]*\./gi, "")}
Return JSON only:
{"title": "a headline this author would say out loud, 35 to 60 characters, specific, no colon formula, a number only if the article has exactly that many items",
"meta_description": "130 to 155 characters, plain, says what the reader gets",
"angle": "one sentence: the point only this author can make",
"take": "2 or 3 sentences copied word for word from the answers that best show the author's view",
"image_prompt": "one sentence photo scene, no writing in it",
"sections": [{"h2": "specific heading in plain words", "point": "what it says", "answers": [1], "facts": [2]}]}
Use 3 to 6 sections: as many as the material can fill, no more. Every section uses at least one answer or fact. Every answer worth reading is used once. Order them so each leads to the next.`,
  });
  if (!plan.sections?.length || plan.sections.length < 2 || !plan.title) throw new Error("The plan came back incomplete. It will be tried again.");
  if (c.guard) await c.guard(plan); // may stop here if the blog already has this article

  // One section at a time, each one seeing what is already written, so nothing repeats and a small model can keep up.
  const target = Math.max(130, Math.min(280, Math.round((answers.reduce((n, x) => n + x.a.split(/\s+/).length, 0) * 1.6 + facts.length * 45 + 300) / plan.sections.length)));
  let body = "";
  for (let i = 0; i < plan.sections.length; i++) {
    const s = plan.sections[i];
    const part = tidy(await ask({
      task: "write", system: RULES, temperature: 0.6,
      prompt: `${brief}
Title: ${plan.title}\nAngle: ${plan.angle}\nAll sections: ${plan.sections.map((x, n) => `${n + 1}. ${x.h2}`).join(" | ")}
${body ? `ALREADY WRITTEN (do not repeat its points, openings or phrases):\n${body}\n` : ""}
Write only part ${i + 1}: ${i === 0 ? `two or three opening sentences in <p> that start with something concrete from the answers and tell the reader what they will get, then <h2>${s.h2}</h2> and its body` : `<h2>${s.h2}</h2> and its body`}.
It says: ${s.point}. Build it from ${[...(s.answers ?? []).map((n) => `A${n}`), ...(s.facts ?? []).map((n) => `F${n}`)].join(", ") || "the most relevant answers and facts"}.
About ${target} words. Stop when the point is made.`,
    }));
    body += `${body ? "\n\n" : ""}${part}`;
  }

  const allowed = [...facts.map((f) => f.url), ...c.links.map((l) => l.url)];
  const truth = [...(site.author_facts ?? []), ...ownWords];
  const backing = [topic, ...truth, ...facts.flatMap((f) => [f.fact, f.quote])];
  const guardHtml = (h: string) => lintHtml(stripUnsupportedExperience(keepLinks(tidy(h), allowed), truth).html, truth).html;
  const problems = (h: string) => {
    const nums = unbackedNumbers(h, backing);
    return [
      ...editorialIssues({ title: plan.title, html: h }, { keyword: topic, domain: site.domain }).filter((e) => e.id !== "no-source" || facts.length > 0).map((e) => `${e.label}: ${e.detail}`),
      ...lintHtml(h, truth).findings.filter((f) => !f.fixed).map((f) => `${f.label}: ${f.detail}`),
      ...(nums.length ? [`Numbers that are in neither the answers nor the checked facts: ${nums.join(", ")}. Remove each one or the sentence around it.`] : []),
    ];
  };

  let html = guardHtml(body);
  let value = await valueCheck(topic, html, ownWords);
  const todo = [...problems(html), ...(value?.issues ?? [])];
  if (todo.length) {
    const fixed = guardHtml(await ask({
      task: "write", system: RULES, temperature: 0.3,
      prompt: `${brief}\nTitle: ${plan.title}\nEdit this draft as a strict editor. Fix these problems:\n${todo.slice(0, 12).map((x) => `- ${x}`).join("\n")}\nAlso cut any sentence that would be true on any other blog. Shorter is fine. Add nothing that is not in the answers or the checked facts. Return the whole article as HTML only.\n\n${html}`,
    }).catch(() => ""));
    const words = (h: string) => plain(h).split(/\s+/).length;
    if (fixed && /<h2/i.test(fixed) && words(fixed) >= words(html) * 0.55 && problems(fixed).length <= problems(html).length) {
      const again = await valueCheck(topic, fixed, ownWords);
      if (!value || !again || again.score >= value.score) { html = fixed; value = again ?? value; }
    }
  }
  const attention = problems(html);
  if (!plain(html).split(/(?<=[.!?])\s+/).some(isExperienceClaim)) attention.push("Your own experience did not make it into the text. Add it, or write this one again.");

  html = setTake(html, getTake(html) || chooseTake(plan.take, m));
  const cited = facts.filter((f, i) => html.includes(f.url) && facts.findIndex((x) => x.url === f.url) === i);
  if (cited.length) html += `\n<h2>Sources</h2>\n<ul>\n${cited.map((f) => `<li><a href="${esc(f.url)}">${esc(f.title)}</a>, checked ${longDate(f.checkedOn)}</li>`).join("\n")}\n</ul>`;
  const dis = { ...DEFAULT_DISCLAIMERS, ...(site.disclaimers ?? {}) }, about = `${topic} ${plan.title}`;
  const note = [touchesMoney(about) ? dis.money : "", touchesHealth(about) ? dis.health : ""].filter(Boolean).join(" ");
  if (note) html += `\n<p class="jg-disclaimer"><em>${note}</em></p>`;

  const title = isRawKeyword(plan.title, topic) ? plan.sections[0].h2 : plan.title.replace(/\s*[\u2014\u2013]\s*/g, ", ").trim().slice(0, 110);
  return {
    title, seoTitle: fitSeoTitle(title, site.title_suffix ?? ""), slug: slugFromTitle(title, topic), metaDesc: fitMeta(String(plan.meta_description ?? "").replace(/\s*[\u2014\u2013]\s*/g, ", "), "").text,
    html: `${shapeMarker(shape.id)}\n${html}`, imagePrompt: plan.image_prompt ?? "", value, attention, sources: cited.map((f) => ({ uri: f.url, title: f.title })),
  };
}
