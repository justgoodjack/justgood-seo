// "Your real take": two or three sentences from the author's own experience, shown as a pull-quote.
const RE = /<blockquote class="jg-take">[\s\S]*?<\/blockquote>\s*/i;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

export function getTake(html: string): string {
  const m = html.match(/<blockquote class="jg-take">([\s\S]*?)<\/blockquote>/i);
  return m ? unesc(m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/^\s*My take:?\s*/i, "").trim()) : "";
}

/** Insert, replace or remove the take. It goes after the first paragraph. */
export function setTake(html: string, text: string): string {
  const clean = html.replace(RE, "");
  const t = text.trim();
  if (!t) return clean;
  const block = `<blockquote class="jg-take"><p><strong>My take:</strong> ${esc(t)}</p></blockquote>\n`;
  const i = clean.search(/<\/p>/i);
  return i < 0 ? block + clean : clean.slice(0, i + 4) + "\n" + block + clean.slice(i + 4).replace(/^\s+/, "");
}
