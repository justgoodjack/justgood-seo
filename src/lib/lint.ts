// Deterministic writing linter. Fixes what can be fixed safely, flags the rest.
export interface LintFinding { id: string; label: string; detail: string; fixed?: boolean }

const BANNED: [RegExp, string][] = [
  [/\bin today'?s (fast-paced|digital|modern) world\b/gi, ""], [/\bdelve(s|d)? into\b/gi, "dig into"], [/\bunlock(ing)? the (power|secrets?) of\b/gi, "use"],
  [/\bgame[- ]changer\b/gi, "big change"], [/\bseamless(ly)?\b/gi, "smooth"], [/\bleverage\b/gi, "use"], [/\bit'?s important to note that\b/gi, ""],
  [/\bin conclusion,?\s*/gi, ""], [/\bnavigate the (complexities|landscape) of\b/gi, "deal with"], [/\btapestry\b/gi, "mix"], [/\bever-evolving\b/gi, "changing"],
];
const INVENTED = /\b(i (once )?(met|interviewed|spoke with|talked to) (a|an|one) [a-z ]{3,30}|a (friend|reader|client|colleague|student) (told|asked|emailed|wrote|messaged) me|my (doctor|trainer|accountant|lawyer|financial adviser) (told|said|recommended))\b/i;
const FEEDBACK = /\b(readers? (have )?(told|emailed|asked|messaged|write) (me|us)|in (the )?comments?,? (you|readers) (said|asked)|you (emailed|asked) me)\b/i;
const CREDENTIAL = /\b(as a (certified|licensed|registered|qualified) [a-z ]{3,30}|i('m| am) a (certified|licensed|registered) [a-z ]{3,30}|(my|as an?) (medical|financial|nutrition|coaching) (training|license|credentials?))\b/i;
const ABSOLUTE = /\b(guaranteed|100% (safe|effective|accurate)|always works|never fails|cures?|risk[- ]free|will (definitely|certainly) (make|save|lose))\b/i;

export function stripEmDashes(s: string): string {
  return s.replace(/\s*[—–]\s*/g, ", ").replace(/,\s*,/g, ",").replace(/,\s*([.!?])/g, "$1");
}

/** facts: author facts; a sentence that overlaps a fact is allowed to be first-person experience. */
export function lintHtml(html: string, facts: string[] = []): { html: string; findings: LintFinding[] } {
  const findings: LintFinding[] = [];
  let out = html;
  if (/[—–]/.test(out)) { out = out.replace(/>([^<]*)</g, (_, t: string) => `>${stripEmDashes(t)}<`); out = out.replace(/(alt|title)="([^"]*)"/gi, (_, k: string, v: string) => `${k}="${stripEmDashes(v)}"`); findings.push({ id: "emdash", label: "Em dashes", detail: "Replaced with commas.", fixed: true }); }
  for (const [re, rep] of BANNED) if (re.test(out)) { out = out.replace(re, rep); re.lastIndex = 0; findings.push({ id: "banned", label: "Stock phrase", detail: `Replaced "${re.source.slice(0, 30)}".`, fixed: true }); }
  const factWords = facts.map((f) => new Set(f.toLowerCase().match(/[a-z]{4,}/g) ?? []));
  const sentences = out.replace(/<[^>]+>/g, " ").split(/(?<=[.!?])\s+/);
  const supported = (s: string) => { const w = new Set(s.toLowerCase().match(/[a-z]{4,}/g) ?? []); return factWords.some((f) => [...f].filter((x) => w.has(x)).length >= 3); };
  for (const s of sentences) {
    if (INVENTED.test(s) && !supported(s)) findings.push({ id: "invented", label: "Invented experience", detail: s.trim().slice(0, 120) });
    if (FEEDBACK.test(s)) findings.push({ id: "feedback", label: "Invented reader feedback", detail: s.trim().slice(0, 120) });
    if (CREDENTIAL.test(s)) findings.push({ id: "credential", label: "Credential claim", detail: s.trim().slice(0, 120) });
    if (ABSOLUTE.test(s)) findings.push({ id: "absolute", label: "Absolute claim", detail: s.trim().slice(0, 120) });
  }
  return { html: out, findings };
}
