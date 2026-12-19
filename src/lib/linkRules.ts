// Internal-link quality rules. Pure functions.
export const TEST_POST = /(^|\/)(hello-world|sample-page|welcome|test|testing|draft|lorem|untitled)(-\d+)?\/?$|hello world|welcome note|lorem ipsum|^test\b/i;
/** Sentences that claim a past relationship with the linked post ("as we covered before"). */
export const HISTORY_CLAIM = /\b(as (we|i) (covered|discussed|wrote|mentioned|explained|showed)|in (our|my) (earlier|previous|last|recent) (post|article|guide)|we (covered|wrote|discussed) (this )?(before|earlier|previously)|(earlier|previously|last time),? (we|i) (covered|wrote|discussed))\b/i;

export const isExcluded = (url: string, title: string, excludes: string[] = []) =>
  TEST_POST.test(url) || TEST_POST.test(title) || excludes.some((e) => e && (url.includes(e) || title.toLowerCase().includes(e.toLowerCase())));

export interface LinkIssue { kind: "invalid" | "duplicate" | "excess" | "history"; detail: string }

/** Keep only allowed internal links (max N, each URL once); strip history-claim sentences. Returns cleaned html and what was changed. */
export function validateLinks(html: string, allowed: string[], domain: string, max = 3): { html: string; issues: LinkIssue[] } {
  const issues: LinkIssue[] = [];
  const ok = new Set(allowed.map((u) => u.replace(/\/$/, "")));
  const host = domain.replace(/^www\./, "");
  const seen = new Set<string>(); let kept = 0;
  let out = html.replace(/<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (tag, href: string, inner: string) => {
    const internal = (href.startsWith("/") && !href.startsWith("//")) || (host && href.includes(host));
    if (!internal) return tag;
    const key = href.replace(/\/$/, "");
    if (!ok.has(key)) { issues.push({ kind: "invalid", detail: href }); return inner; }
    if (seen.has(key)) { issues.push({ kind: "duplicate", detail: href }); return inner; }
    if (kept >= max) { issues.push({ kind: "excess", detail: href }); return inner; }
    seen.add(key); kept++; return tag;
  });
  out = out.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (p) => {
    if (!HISTORY_CLAIM.test(p)) return p;
    const fixed = p.replace(/[^.!?<>]*\b(?:as (?:we|i) (?:covered|discussed|wrote|mentioned|explained|showed)|in (?:our|my) (?:earlier|previous|last|recent) (?:post|article|guide)|we (?:covered|wrote|discussed)(?: this)? (?:before|earlier|previously)|(?:earlier|previously|last time),? (?:we|i) (?:covered|wrote|discussed))\b[^.!?]*[.!?]\s*/i, () => { issues.push({ kind: "history", detail: "history claim removed" }); return ""; });
    return fixed;
  });
  return { html: out, issues };
}
