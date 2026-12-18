// A skeptical quality-rater pass: would a reader learn something they could not get from the top search results?
import { generate, parseJson } from "./gemini";
import { plain } from "./seoCheck";

export interface ValueResult { score: number; issues: string[] }
export const VALUE_MIN = 6;

export async function valueCheck(keyword: string, html: string): Promise<ValueResult | null> {
  const text = plain(html).slice(0, 9000);
  const prompt = `You are a strict Google search quality rater judging whether a page is "low value content" for ad programs.
Target topic: "${keyword}". Judge ONLY the text below.
Score 1 to 10 where 10 = specific, original and clearly written by someone with real experience, and 1 = generic rewrite of what the top results already say.
Penalise: generic advice any site gives, filler sections, vague claims without numbers or named examples, repeated points, invented-sounding personal anecdotes, an identical template feel.
Reward: concrete specifics (numbers, named products, prices, steps, times), clear opinions with reasons, honest limits and trade-offs.
Return JSON only: {"score": number, "issues": ["up to 4 short, specific problems a writer could fix"]}
TEXT:
${text}`;
  try {
    const r = parseJson<{ score: number; issues?: string[] }>((await generate({ prompt, json: true, temperature: 0.1 })).text);
    const score = Math.max(1, Math.min(10, Math.round(Number(r.score))));
    return Number.isFinite(score) ? { score, issues: (r.issues ?? []).slice(0, 4).map(String) } : null;
  } catch { return null; }
}

/** One targeted rewrite aimed at the rater's issues. Returns null if the model returns something unusable. */
export async function improveValue(keyword: string, html: string, issues: string[]): Promise<string | null> {
  const prompt = `Improve this article HTML for the topic "${keyword}". Fix ONLY these problems, keeping the same structure, headings, links, image placeholders and facts:
${issues.map((i) => `- ${i}`).join("\n")}
Rules: add concrete specifics only when they are well-known and verifiable (typical price ranges, durations, standard numbers from the cited sources); cut filler; never invent personal experiences, anecdotes, tests or quotes; no em dashes. Return ONLY the full corrected HTML body.

${html}`;
  try {
    const out = (await generate({ prompt, grounding: true, temperature: 0.3 })).text.replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "").trim();
    return plain(out).split(/\s+/).length >= plain(html).split(/\s+/).length * 0.8 ? out : null;
  } catch { return null; }
}

export const valueNote = (v: ValueResult) => `VALUE ${v.score}/10${v.issues.length ? `: ${v.issues.join("; ")}` : ""}`;
export const parseValueNote = (notes: string | null | undefined): ValueResult | null => {
  const m = (notes ?? "").match(/VALUE (\d+)\/10(?:: ([^|]*?))?(?:\.? ?Needs attention|$)/);
  return m ? { score: Number(m[1]), issues: (m[2] ?? "").split("; ").filter(Boolean) } : null;
};
