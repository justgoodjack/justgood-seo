import Link from "next/link";
import { db, must } from "@/lib/db";
import { ActionButton } from "@/components/ActionButton";
import { ArticlesList } from "@/components/Lists";
import { checkSeo } from "@/lib/seoCheck";
import { getSite } from "@/lib/siteData";
import type { Article, Keyword } from "@/lib/types";

export const dynamic = "force-dynamic";

const TABS: { key: string; label: string; match?: string[] }[] = [
  { key: "all", label: "All" },
  { key: "pending_review", label: "Needs review", match: ["pending_review"] },
  { key: "approved", label: "Approved", match: ["approved"] },
  { key: "published", label: "Live", match: ["published"] },
  { key: "other", label: "Other", match: ["queued", "failed", "rejected"] },
];

export default async function Articles({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string; notice?: string }> }) {
  const { id } = await params;
  const { status = "all", notice } = await searchParams;
  const articles = must(await db().from("articles").select("*").eq("site_id", id).order("publish_date", { ascending: false, nullsFirst: true }).limit(300)) as Article[];
  const site = await getSite(id);
  const kws = new Map(((must(await db().from("keywords").select("id,phrase").eq("site_id", id).limit(1000)) as Pick<Keyword, "id" | "phrase">[])).map((k) => [k.id, k.phrase]));
  const scoreOf = (x: Article) => (x.html_body ? checkSeo({ keyword: (x.keyword_id && kws.get(x.keyword_id)) || x.title, title: x.title, slug: x.slug, metaDesc: x.meta_desc, html: x.html_body, domain: site.domain }) : null);
  const tab = TABS.find((t) => t.key === status) ?? TABS[0];
  const shown = tab.match ? articles.filter((a) => tab.match!.includes(a.status)) : articles;
  const n = (t: (typeof TABS)[number]) => (t.match ? articles.filter((a) => t.match!.includes(a.status)).length : articles.length);
  return (
    <>
      <div className="pagehead">
        <div>
          <p className="eyebrow">Step 2 · Review</p>
          <h2 className="ptitle">Articles</h2>
          <p className="lede">Every draft here was written from one of your interviews. Read it, fix what sounds off, and approve. Approved articles take the next open publishing day.</p>
        </div>
        <div className="row">
          <ActionButton url={`/api/sites/${id}/generate`} body={{ count: 2 }} label="Write finished interviews" mark />
          <ActionButton url={`/api/sites/${id}/find-duplicates`} label="Find duplicates" />
          <ActionButton url={`/api/sites/${id}/assign-categories`} label="Pick categories for drafts" />
          <ActionButton url={`/api/sites/${id}/publish-due`} label="Publish due now" confirm="Publish all approved articles dated today or earlier?" />
        </div>
      </div>
      {notice && (
        <div className="callout ok" role="status">
          <span>{notice}</span>
          <Link href={status === "all" ? `/sites/${id}/articles` : `/sites/${id}/articles?status=${status}`} className="muted" style={{ marginLeft: "auto" }}>Dismiss</Link>
        </div>
      )}
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <Link key={t.key} href={t.key === "all" ? `/sites/${id}/articles` : `/sites/${id}/articles?status=${t.key}`} className={`tab ${tab.key === t.key ? "on" : ""}`} role="tab" aria-selected={tab.key === t.key}>
            {t.label}<span className="count">{n(t)}</span>
          </Link>
        ))}
      </div>
      <ArticlesList siteId={id} rows={shown.map((x) => ({ id: x.id, title: x.title, status: x.status, publish_date: x.publish_date, wp_link: x.wp_link, category_name: x.category_name ?? null, seoMeta: x.seo_meta_status ?? null, seo: scoreOf(x)?.seo ?? null, geo: scoreOf(x)?.geo ?? null }))} />
    </>
  );
}
