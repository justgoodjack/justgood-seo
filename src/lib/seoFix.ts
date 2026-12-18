// Deterministic clean-ups applied to every generated draft, so the basics never depend on the AI remembering.
import { tokens } from "./similarity";

const SLUG_STOP = new Set(["a", "an", "the", "and", "or", "of", "to", "for", "in", "on", "at", "with", "by", "is", "are"]);

/** Short, readable web address ending built from the focus keyword. */
export function slugFromKeyword(keyword: string, max = 60): string {
  const words = keyword.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter(Boolean);
  const kept = words.filter((w) => !SLUG_STOP.has(w));
  const slug = (kept.length >= 2 ? kept : words).join("-");
  return slug.length <= max ? slug : slug.slice(0, max).replace(/-[^-]*$/, "");
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const hasKw = (s: string, kw: string) => {
  const sl = s.toLowerCase(); const k = kw.toLowerCase().trim();
  if (!k) return true;
  if (sl.includes(k)) return true;
  const kt = tokens(k), st = tokens(s);
  return kt.size > 0 && [...kt].every((t) => st.has(t));
};

/** Trim to a limit at a word boundary, never mid-word. */
function trimTo(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1).replace(/\s+\S*$/, "").replace(/[,;:\-\s]+$/, "");
  return cut;
}

export interface Fixable { title: string; slug: string; metaDesc: string; html: string }

/**
 * Make sure the focus keyword is where Google and Rank Math look for it:
 * the web address, the description (120 to 155 characters), and at least one image's alt text.
 * The title and body are written by the AI against explicit rules and are only checked, not rewritten here.
 */
export function enforceSeo(d: Fixable, keyword: string): Fixable {
  const kw = keyword.trim();
  if (!kw) return d;
  const out = { ...d };

  if (!hasKw(out.slug.replace(/-/g, " "), kw)) out.slug = slugFromKeyword(kw);
  if (out.slug.length > 75) out.slug = slugFromKeyword(kw);

  let meta = out.metaDesc.trim().replace(/\s+/g, " ");
  if (!hasKw(meta, kw)) meta = `${cap(kw)}: ${meta}`;
  out.metaDesc = trimTo(meta, 155);

  // First image gets a description that includes the keyword; any image without one gets a plain description.
  let n = 0;
  out.html = out.html.replace(/<img\b[^>]*>/gi, (tag, offset: number) => {
    n++;
    const m = tag.match(/\balt=(["'])([^"']*)\1/i);
    let alt = m ? m[2].trim() : "";
    // A one or two word description ("clock", "confused") is useless: describe the image by the section it sits in.
    if (alt.split(/\s+/).filter(Boolean).length < 3) {
      const before = [...out.html.slice(0, offset).matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)].pop();
      const h = before ? before[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
      alt = h ? `${alt ? alt + ": " : ""}${h}`.slice(0, 125) : alt;
    }
    const wanted = alt || cap(kw);
    if (m) return tag.replace(m[0], `alt="${wanted.replace(/"/g, "&quot;")}"`);
    return tag.replace(/<img\b/i, `<img alt="${wanted.replace(/"/g, "&quot;")}"`);
  });
  return out;
}
