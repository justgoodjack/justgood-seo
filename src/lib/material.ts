// What the author brings to an article. No material, no article. Pure functions, safe in the browser.
export interface Answer { q: string; a: string }
export interface Photo { id: number; url: string; caption: string }
export interface VerifiedFact { fact: string; quote: string; url: string; title: string; checkedOn: string }
export interface Material { answers?: Answer[]; photos?: Photo[]; facts?: VerifiedFact[]; ready?: boolean; post_id?: number }

export const MIN_ANSWERS = 3;
export const MIN_WORDS = 90;
const count = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function progress(m: Material | null | undefined): { answered: number; words: number; ready: boolean; need: string } {
  const real = (m?.answers ?? []).filter((x) => count(x.a) >= 4);
  const words = real.reduce((n, x) => n + count(x.a), 0);
  const ready = real.length >= MIN_ANSWERS && words >= MIN_WORDS;
  const need = ready ? "" : real.length < MIN_ANSWERS ? `Answer ${MIN_ANSWERS - real.length} more` : `About ${MIN_WORDS - words} more words`;
  return { answered: real.length, words, ready, need };
}
export const answered = (m: Material | null | undefined): Answer[] => (m?.answers ?? []).filter((x) => count(x.a) >= 4);
