import { decrypt } from "./crypto";
import type { Site } from "./types";

const UA = "Mozilla/5.0 (compatible; SeoGeoEngine/0.1)";

export class WP {
  private base: string;
  private auth: string;

  constructor(private site: Pick<Site, "wp_url" | "wp_user" | "wp_app_pass_enc" | "seo_plugin">) {
    this.base = site.wp_url.replace(/\/+$/, "");
    const pass = decrypt(site.wp_app_pass_enc);
    this.auth = "Basic " + Buffer.from(`${site.wp_user}:${pass}`).toString("base64");
  }

  private async req(path: string, init: RequestInit = {}, query = ""): Promise<Response> {
    const url = `${this.base}/wp-json${path}${query}`;
    try {
      const res = await fetch(url, {
        ...init,
        redirect: "manual", // a redirect would drop the login or turn a POST into a GET, so refuse it loudly
        headers: { Authorization: this.auth, "User-Agent": UA, ...(init.headers as Record<string, string>) },
      });
      if (res.status >= 300 && res.status < 400) {
        throw new Error(`WordPress redirected the request to ${res.headers.get("location") ?? "another address"}. Set the WordPress URL in Settings to exactly that address, including https:// and any www.`);
      }
      return res;
    } catch (e) {
      if ((e as Error).message.startsWith("WordPress redirected")) throw e;
      const cause = (e as { cause?: { code?: string; message?: string } }).cause;
      throw new Error(`Could not reach ${url} (${cause?.code ?? cause?.message ?? (e as Error).message}). Check the WordPress URL is exactly your site address starting with https:// and opens in a browser.`);
    }
  }

  private async json<T>(res: Response): Promise<T> {
    const text = await res.text();
    if (!res.ok) throw new Error(`WordPress ${res.status}: ${describeError(text)}`);
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error(`WordPress returned non-JSON (is a firewall or CAPTCHA blocking the server?): ${text.slice(0, 200)}`);
    }
  }

  async whoami() {
    const u = await this.json<{ id: number; name: string; capabilities?: Record<string, boolean> }>(
      await this.req("/wp/v2/users/me", {}, "?context=edit"),
    );
    return { id: u.id, name: u.name, canPublish: !!u.capabilities?.publish_posts, canUnfiltered: !!u.capabilities?.unfiltered_html };
  }

  /** Every category on the site, with its description and parent (WordPress pages these at 100). */
  async listCategories() {
    const out: { id: number; name: string; slug: string; parent: number; description: string; count: number }[] = [];
    for (let page = 1; page <= 10; page++) {
      const res = await this.req("/wp/v2/categories", {}, `?per_page=100&page=${page}&_fields=id,name,slug,parent,description,count`);
      if (res.status === 400) break;
      const rows = await this.json<{ id: number; name: string; slug: string; parent: number; description: string; count: number }[]>(res);
      out.push(...rows.map((r) => ({ ...r, name: strip(r.name), description: strip(r.description ?? "") })));
      if (rows.length < 100) break;
    }
    return out;
  }

  /** A few recent post titles in one category, so the AI can see what actually belongs there. */
  async sampleTitles(categoryId: number, n = 3): Promise<string[]> {
    try {
      const rows = await this.json<{ title: { rendered: string } }[]>(await this.req("/wp/v2/posts", {}, `?categories=${categoryId}&per_page=${n}&status=publish&_fields=title`));
      return rows.map((r) => strip(r.title.rendered));
    } catch { return []; }
  }

  async categories() {
    return this.json<{ id: number; name: string }[]>(await this.req("/wp/v2/categories", {}, "?per_page=100&_fields=id,name"));
  }

  async uploadMedia(bytes: Buffer, filename: string, mime: string, alt: string) {
    const res = await this.req("/wp/v2/media", {
      method: "POST",
      headers: { "Content-Type": mime, "Content-Disposition": `attachment; filename="${filename}"` },
      body: new Uint8Array(bytes),
    });
    const m = await this.json<{ id: number; source_url: string }>(res);
    if (alt) {
      await this.req("/wp/v2/media/" + m.id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alt_text: alt }),
      }).catch(() => undefined);
    }
    return { id: m.id, url: m.source_url };
  }

  /** The SEO plugin's own fields: description and focus keyword. WordPress ignores them unless the site has registered them for the REST API. */
  private seoMeta(desc: string, focusKeyword?: string | null, seoTitle?: string | null): Record<string, string> | undefined {
    const kw = (focusKeyword ?? "").trim();
    const st = (seoTitle ?? "").trim();
    if (!desc && !kw && !st) return undefined;
    if (this.site.seo_plugin === "yoast") return { ...(st ? { _yoast_wpseo_title: st } : {}), ...(desc ? { _yoast_wpseo_metadesc: desc } : {}), ...(kw ? { _yoast_wpseo_focuskw: kw } : {}) };
    if (this.site.seo_plugin === "rankmath") return { ...(st ? { rank_math_title: st } : {}), ...(desc ? { rank_math_description: desc } : {}), ...(kw ? { rank_math_focus_keyword: kw } : {}) };
    return undefined;
  }

  /** Read the post back and check the SEO fields really stuck. null = could not tell. */
  async seoFieldsSaved(postId: number, sent: Record<string, string>): Promise<boolean | null> {
    try {
      const r = await this.json<{ meta?: Record<string, unknown> | unknown[] }>(await this.req(`/wp/v2/posts/${postId}`, {}, "?context=edit&_fields=meta"));
      const m = (Array.isArray(r.meta) ? {} : r.meta ?? {}) as Record<string, unknown>;
      return Object.entries(sent).every(([k, v]) => String(m[k] ?? "").trim() === v.trim());
    } catch { return null; }
  }

  /** Look for a post we may have created right before WordPress crashed. */
  private async findBySlug(slug: string): Promise<{ id: number; status: string; link: string } | null> {
    try {
      const rows = await this.json<{ id: number; status: string; link: string }[]>(
        await this.req("/wp/v2/posts", {}, `?slug=${encodeURIComponent(slug)}&status=publish,draft,pending,future,private&_fields=id,status,link`),
      );
      return rows[0] ?? null;
    } catch { return null; }
  }

  /**
   * Create (no postId) or update (postId) a live post.
   * If WordPress crashes (a plugin fatal error) we retry with fewer optional extras, one at a time. Once a post
   * is live we put back every extra that was innocent, so only the real culprit stays out. A featured image that
   * crashes WordPress is embedded at the top of the article instead. Never creates duplicates.
   */
  async publish(p: {
    postId?: number | null;
    title: string;
    slug?: string;
    html: string;
    excerpt: string;
    mediaId?: number | null;
    mediaUrl?: string | null;
    categoryId?: number | null;
    focusKeyword?: string | null;
    seoTitle?: string | null;
  }): Promise<{ id: number; link: string; dropped: string[]; seoSaved: boolean | null }> {
    type Key = "meta" | "schema" | "media" | "category" | "excerpt";
    const LABEL: Record<Key, string> = { meta: "the SEO plugin description", schema: "the FAQ schema block", media: "the featured image (shown at the top of the article instead)", category: "the category", excerpt: "the excerpt" };
    const meta = this.seoMeta(p.excerpt, p.focusKeyword, p.seoTitle);
    const noSchema = p.html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "").trim();
    const hasSchema = noSchema !== p.html.trim();
    const cover = p.mediaUrl ? `<figure class="wp-block-image"><img src="${p.mediaUrl}" alt="${p.title.replace(/"/g, "&quot;")}" /></figure>\n` : "";

    const build = (omit: Set<Key>): Record<string, unknown> => {
      const body: Record<string, unknown> = { title: p.title, content: (omit.has("media") ? cover : "") + (omit.has("schema") ? noSchema : p.html) };
      if (!omit.has("excerpt")) body.excerpt = p.excerpt;
      if (p.mediaId && !omit.has("media")) body.featured_media = p.mediaId;
      if (p.categoryId && !omit.has("category")) body.categories = [p.categoryId];
      if (meta && !omit.has("meta")) body.meta = meta;
      return body;
    };
    const order: Key[] = [];
    if (p.mediaId) order.push("media");
    if (meta) order.push("meta");
    if (hasSchema) order.push("schema");
    if (p.categoryId) order.push("category");
    order.push("excerpt");

    let postId = p.postId ?? null;
    let lastErr = "";
    const omit = new Set<Key>();
    const attempts: (Key | null)[] = [null, ...order];
    let live: { id: number; link: string } | null = null;
    let culprit: Key | null = null;

    for (const step of attempts) {
      if (step) omit.add(step);
      const body: Record<string, unknown> = { ...build(omit), status: "publish" };
      if (p.slug && !postId) body.slug = p.slug;
      const res = await this.req(postId ? `/wp/v2/posts/${postId}` : "/wp/v2/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

      if (res.ok) {
        const out = await this.json<{ id?: number; link?: string; status?: string }>(res);
        if (typeof out.id !== "number" || !out.link) throw new Error("WordPress replied, but did not create a post. Check the WordPress URL in Settings and try the connection test.");
        if (out.status !== "publish") throw new Error(`WordPress saved the post but left it as "${out.status}" instead of publishing it. Check that this user's role can publish posts.`);
        const check = await this.json<{ id: number; status: string; link: string }>(await this.req(`/wp/v2/posts/${out.id}`, {}, "?context=edit&_fields=id,status,link"));
        if (check.status !== "publish") throw new Error(`The post was created (#${out.id}) but its status is "${check.status}", not live.`);
        live = { id: out.id, link: check.link || out.link };
        culprit = step;
        break;
      }

      const text = await res.text();
      lastErr = `WordPress ${res.status}: ${describeError(text)}`;
      if (res.status < 500 && res.status !== 400 && res.status !== 422) throw new Error(lastErr);

      if (!postId && p.slug) {
        const found = await this.findBySlug(p.slug);
        if (found) {
          if (found.status === "publish") { live = { id: found.id, link: found.link }; culprit = step; break; }
          postId = found.id;
        }
      }
    }
    if (!live) throw new Error(lastErr || "WordPress could not publish the post.");

    // Everything dropped before the final step was innocent: try to put it back in one update.
    const innocent = [...omit].filter((k) => k !== culprit);
    if (innocent.length && culprit) {
      const keep = new Set<Key>([culprit]);
      const res = await this.req(`/wp/v2/posts/${live.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(build(keep)) });
      if (res.ok) { omit.clear(); omit.add(culprit); } else {
        await res.text();
        // Try them one at a time so a single bad extra does not cost the others.
        omit.clear(); omit.add(culprit);
        const stillOut: Key[] = [];
        for (const k of innocent) {
          const trial = new Set<Key>([...omit, ...stillOut]); trial.delete(k);
          const r = await this.req(`/wp/v2/posts/${live.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(build(trial)) });
          if (!r.ok) { await r.text(); stillOut.push(k); }
        }
        stillOut.forEach((k) => omit.add(k));
      }
    }
    // Prove the SEO fields were really stored, instead of assuming.
    const seoSaved = meta ? (omit.has("meta") ? false : await this.seoFieldsSaved(live.id, meta)) : null;
    return { ...live, dropped: [...omit].map((k) => LABEL[k]), seoSaved };
  }

  /** Create a throwaway draft with SEO fields, read them back, then move it to the trash. */
  async testSeoFields(): Promise<{ plugin: string; saved: boolean | null; keys: string[] }> {
    const meta = this.seoMeta("SEO field connection test description", "seo connection test");
    if (!meta) return { plugin: this.site.seo_plugin, saved: null, keys: [] };
    const res = await this.req("/wp/v2/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "SEO connection test (safe to delete)", content: "<p>Test.</p>", status: "draft", meta }) });
    const out = await this.json<{ id?: number }>(res);
    if (typeof out.id !== "number") throw new Error("WordPress replied, but did not create the test post.");
    const saved = await this.seoFieldsSaved(out.id, meta);
    await this.trashPost(out.id).catch(() => undefined);
    return { plugin: this.site.seo_plugin, saved, keys: Object.keys(meta) };
  }

  /** Create one clearly labelled draft so the whole write path can be proven safely. */
  async testDraft() {
    const res = await this.req("/wp/v2/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "SEO Engine test draft (safe to delete)", content: "<p>This draft was created by the SEO + GEO Engine to test the connection. You can delete it.</p>", status: "draft" }),
    });
    const out = await this.json<{ id?: number; status?: string }>(res);
    if (typeof out.id !== "number") throw new Error("WordPress replied, but did not create a post.");
    return { id: out.id, status: out.status ?? "draft", editUrl: `${this.base}/wp-admin/post.php?post=${out.id}&action=edit` };
  }

  /** Move a post to the WordPress trash (recoverable there for 30 days). */
  async trashPost(id: number) {
    const res = await this.req(`/wp/v2/posts/${id}`, { method: "DELETE" });
    if (res.status === 404) return; // already gone
    await this.json(res);
  }

  async getPostRaw(id: number) {
    return this.json<{ id: number; link: string; slug?: string; title: { raw: string }; content: { raw: string } }>(
      await this.req(`/wp/v2/posts/${id}`, {}, "?context=edit"),
    );
  }

  /** All published posts (id, link, title, excerpt) for indexing existing content. */
  /** Every published post with its word count, to find thin content. */
  async listWithWordCounts(maxPages = 10) {
    const out: { id: number; link: string; title: string; words: number; date: string }[] = [];
    for (let page = 1; page <= maxPages; page++) {
      const res = await this.req("/wp/v2/posts", {}, `?per_page=50&page=${page}&status=publish&_fields=id,link,title,content,date`);
      if (res.status === 400) break;
      const rows = await this.json<{ id: number; link: string; date: string; title: { rendered: string }; content: { rendered: string } }[]>(res);
      for (const r of rows) out.push({ id: r.id, link: r.link, date: r.date.slice(0, 10), title: strip(r.title.rendered), words: strip(r.content.rendered).split(/\s+/).filter(Boolean).length });
      if (rows.length < 50) break;
    }
    return out;
  }

  async listPublished(maxPages = 10) {
    const out: { id: number; link: string; title: string; excerpt: string }[] = [];
    for (let page = 1; page <= maxPages; page++) {
      const res = await this.req("/wp/v2/posts", {}, `?per_page=100&page=${page}&status=publish&_fields=id,link,title,excerpt`);
      if (res.status === 400) break; // past last page
      const rows = await this.json<{ id: number; link: string; title: { rendered: string }; excerpt: { rendered: string } }[]>(res);
      for (const r of rows) {
        out.push({
          id: r.id,
          link: r.link,
          title: strip(r.title.rendered),
          excerpt: strip(r.excerpt.rendered).slice(0, 500),
        });
      }
      if (rows.length < 100) break;
    }
    return out;
  }
}

/** Pull the useful part out of a WordPress error body (includes the PHP file when a plugin crashes). */
function describeError(text: string): string {
  try {
    const j = JSON.parse(text);
    const php: string | undefined = j?.data?.error?.message;
    const base = String(j?.message ?? j?.code ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return (php ? `${base} ${php}` : base).slice(0, 900);
  } catch {
    return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 400);
  }
}

export function strip(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&#\d+;|&[a-z]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
