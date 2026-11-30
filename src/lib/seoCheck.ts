// On-page SEO and GEO checklist. Pure functions (no network, no DOM) so it runs on the server and in the editor.
// The SEO checks mirror what Rank Math scores (focus keyword placement, links, images, length);
// the GEO checks cover what AI assistants need to quote a page (direct answers, FAQ, lists, cited facts).
import { tokens } from "./similarity";

export interface SeoInput { keyword: string; title: string; slug: string; metaDesc: string; html: string; domain?: string }
export interface Check { id: string; group: "seo" | "geo"; label: string; ok: boolean; detail: string; weight: number }
export interface SeoResult { seo: number; geo: number; total: number; checks: Check[]; words: number }

const decode = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&#?\w+;/g, " ");
export const plain = (html: string) => decode(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const wordCount = (s: string) => (s ? s.split(/\s+/).filter(Boolean).length : 0);

function parts(html: string) {
  const headings = [...html.matchAll(/<h([23])[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: Number(m[1]), text: plain(m[2]) }));
  const paragraphs = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => plain(m[1])).filter(Boolean);
  const links = [...html.matchAll(/<a\s[^>]*href=["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
  const images = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => ({ alt: (m[0].match(/\balt=["']([^"']*)["']/i) ?? [])[1] ?? null }));
  return { headings, paragraphs, links, images };
}

export function checkSeo(i: SeoInput): SeoResult {
  const kw = i.keyword.trim().toLowerCase();
  const kt = tokens(kw);
  const has = (s: string) => {
    if (!kw) return false;
    const sl = s.toLowerCase();
    if (sl.includes(kw)) return true;
    const st = tokens(s);
    return kt.size > 0 && [...kt].every((t) => st.has(t));
  };
  const { headings, paragraphs, links, images } = parts(i.html);
  const text = plain(i.html);
  const words = wordCount(text);
  const checks: Check[] = [];
  const add = (id: string, group: "seo" | "geo", label: string, ok: boolean, detail: string, weight: number) => checks.push({ id, group, label, ok, detail, weight });

  const isInternal = (h: string) => (h.startsWith("/") && !h.startsWith("//")) || (!!i.domain && h.includes(i.domain.replace(/^www\./, "")));
  const internal = links.filter(isInternal).length;
  const external = links.filter((h) => /^https?:\/\//i.test(h) && !isInternal(h)).length;

  // ---- SEO ----
  add("kw-set", "seo", "A focus keyword is set", !!kw, kw ? `Focus keyword: "${i.keyword}"` : "No focus keyword. Every other keyword check depends on it.", 3);
  add("kw-title", "seo", "Focus keyword is in the title", has(i.title), has(i.title) ? "The title contains the keyword." : `Put "${i.keyword}" in the title.`, 3);
  add("kw-title-start", "seo", "Title starts with the keyword", kt.size > 0 && i.title.toLowerCase().startsWith(kw.split(" ")[0]), "Keywords near the start of the title count for more.", 1);
  add("title-length", "seo", "Title is 30 to 60 characters", i.title.length >= 30 && i.title.length <= 60, `The title is ${i.title.length} characters. Longer titles get cut off in Google.`, 1);
  add("title-number", "seo", "Title contains a number", /\d/.test(i.title), "Titles with a number (a list size or a year) tend to get more clicks.", 1);
  add("kw-meta", "seo", "Focus keyword is in the description", has(i.metaDesc), has(i.metaDesc) ? "The description contains the keyword." : `Put "${i.keyword}" in the meta description.`, 3);
  add("meta-length", "seo", "Description is 120 to 160 characters", i.metaDesc.length >= 120 && i.metaDesc.length <= 160, `The description is ${i.metaDesc.length} characters.`, 2);
  const slugText = i.slug.replace(/[-_]+/g, " ");
  add("kw-slug", "seo", "Focus keyword is in the web address", has(slugText), has(slugText) ? "The web address contains the keyword." : `Use "${kw.replace(/\s+/g, "-")}" in the web address.`, 3);
  add("slug-length", "seo", "Web address is short", i.slug.length > 0 && i.slug.length <= 75, `The web address ending is ${i.slug.length} characters.`, 1);
  const intro = text.split(/\s+/).slice(0, Math.max(60, Math.round(words * 0.1))).join(" ");
  add("kw-intro", "seo", "Focus keyword is in the first paragraph", has(intro), has(intro) ? "The keyword appears in the opening." : "Mention the keyword in the first few sentences.", 3);
  add("kw-subheading", "seo", "Focus keyword is in a subheading", headings.some((h) => has(h.text)), "Use the keyword in at least one H2 or H3.", 2);
  add("length", "seo", "Article is long enough", words >= 1000, `${words.toLocaleString()} words. Aim for 1,000 or more.`, 2);
  const occurrences = kw ? (text.toLowerCase().match(new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ?? []).length : 0;
  const density = words ? (occurrences / words) * 100 : 0;
  add("kw-density", "seo", "Keyword density is natural (0.5% to 2.5%)", density >= 0.5 && density <= 2.5, `The exact keyword appears ${occurrences} times (${density.toFixed(2)}%).`, 2);
  add("internal", "seo", "Links to other posts on your blog", internal >= 2, `${internal} internal link${internal === 1 ? "" : "s"}. Aim for 2 or more.`, 2);
  add("external", "seo", "Links to outside sources", external >= 2, `${external} external link${external === 1 ? "" : "s"}. Aim for 2 or more trusted sources.`, 2);
  const withAlt = images.filter((m) => m.alt && m.alt.trim());
  add("images", "seo", "Has images with descriptions", images.length > 0 && withAlt.length === images.length, images.length ? `${withAlt.length} of ${images.length} images have a description (alt text).` : "No images in the article body.", 2);
  add("kw-alt", "seo", "Focus keyword is in an image description", images.some((m) => m.alt && has(m.alt)), "Use the keyword in at least one image's alt text.", 2);
  const longParas = paragraphs.filter((p) => wordCount(p) > 120).length;
  add("paragraphs", "seo", "Paragraphs are short", paragraphs.length > 0 && longParas / paragraphs.length <= 0.15, `${longParas} paragraph${longParas === 1 ? " is" : "s are"} over 120 words.`, 1);
  add("subheadings", "seo", "Enough subheadings", headings.length >= 4, `${headings.length} subheadings. Break the article up with at least 4.`, 1);

  // ---- GEO ----
  const sections: string[] = [];
  const h2s = [...i.html.matchAll(/<h2[^>]*>[\s\S]*?<\/h2>\s*([\s\S]*?)(?=<h2|$)/gi)];
  for (const m of h2s) { const p = (m[1].match(/<p[^>]*>([\s\S]*?)<\/p>/i) ?? [])[1]; if (p) sections.push(plain(p)); }
  const direct = sections.filter((s) => wordCount(s) >= 8 && wordCount(s) <= 75).length;
  add("answer-first", "geo", "Each section opens with a short, direct answer", sections.length >= 3 && direct / sections.length >= 0.7, sections.length >= 3 ? `${direct} of ${sections.length} sections start with a clear 8 to 75 word answer. Aim for most of them.` : `Only ${sections.length} section${sections.length === 1 ? "" : "s"}. Use at least 3 sections, each opening with a short direct answer.`, 3);
  const first = paragraphs[0] ?? "";
  add("opening", "geo", "The opening answers the question quickly", wordCount(first) >= 15 && wordCount(first) <= 75 && has(first), "The first paragraph should state the answer and use the keyword.", 2);
  const faqHead = headings.some((h) => /frequently asked|faq/i.test(h.text));
  const faqQs = headings.filter((h) => h.level === 3 && /\?\s*$/.test(h.text)).length;
  add("faq", "geo", "Has a Frequently Asked Questions section", faqHead && faqQs >= 3, faqHead ? `${faqQs} questions in the FAQ. Aim for 3 or more.` : "Add an FAQ with question headings. AI assistants pull from these.", 3);
  add("structure", "geo", "Uses a list or comparison table", /<table/i.test(i.html) || /<(ul|ol)[\s>]/i.test(i.html), "Lists and tables are easy for AI to quote.", 2);
  add("cited", "geo", "Cites at least 3 sources", external >= 3, `${external} outside source link${external === 1 ? "" : "s"}. AI assistants prefer pages that cite their sources.`, 3);
  const facts = (text.match(/\b\d[\d,.]*%?/g) ?? []).length;
  add("facts", "geo", "Contains specific facts and numbers", facts >= 6, `${facts} numbers or statistics in the text.`, 2);

  const score = (g: "seo" | "geo") => { const c = checks.filter((x) => x.group === g); const t = c.reduce((n, x) => n + x.weight, 0); return Math.round((c.filter((x) => x.ok).reduce((n, x) => n + x.weight, 0) / t) * 100); };
  const seo = score("seo"), geo = score("geo");
  return { seo, geo, total: Math.round((seo * 2 + geo) / 3), checks, words };
}
