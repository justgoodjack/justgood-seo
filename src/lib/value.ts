// A skeptical quality-rater pass: would a reader learn something they could not get from the top search results?
import { askJson } from "./ai";
import { plain } from "./seoCheck";

export interface ValueResult { score: number; issues: string[] }
export const VALUE_MIN = 6;

export async function valueCheck(keyword: string, html: string, own: string[] = []): Promise<ValueResult | null> {
  const text = plain(html).slice(0, 9000);
  const prompt = `You are a strict Google search quality rater judging whether a page is "low value content" for ad programs.
Target topic: "${keyword}". Judge ONLY the text below.
Score 1 to 10 where 10 = specific, original and clearly written by someone with real experience, and 1 = generic rewrite of what the top results already say.
Penalise: generic advice any site gives, filler sections, vague claims without numbers or named examples, repeated points, invented-sounding personal anecdotes, an identical template feel.
Reward: concrete specifics (numbers, named products, prices, steps, times), clear opinions with reasons, honest limits and trade-offs.
${own.length ? `The author gave these answers for the article. List any strong detail that got lost or was blown up:\n${own.map((x) => `- ${x.slice(0, 600)}`).join("\n")}\n` : ""}Return JSON only: {"score": number, "issues": ["up to 4 short, specific problems a writer could fix"]}
TEXT:
${text}`;
  try {
    const r = await askJson<{ score: number; issues?: string[] }>({ task: "judge", prompt, temperature: 0.1 });
    const score = Math.max(1, Math.min(10, Math.round(Number(r.score))));
    return Number.isFinite(score) ? { score, issues: (r.issues ?? []).slice(0, 4).map(String) } : null;
  } catch { return null; }
}

export const valueNote = (v: ValueResult) => `VALUE ${v.score}/10${v.issues.length ? `: ${v.issues.join("; ")}` : ""}`;
export const parseValueNote = (notes: string | null | undefined): ValueResult | null => {
  const m = (notes ?? "").match(/VALUE (\d+)\/10(?:: ([^|]*?))?(?:\.? ?Needs attention|$)/);
  return m ? { score: Number(m[1]), issues: (m[2] ?? "").split("; ").filter(Boolean) } : null;
};
