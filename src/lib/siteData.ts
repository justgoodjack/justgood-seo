import { db, must } from "./db";
import type { Article, Site } from "./types";
import type { CalItem } from "@/components/ContentCalendar";

export async function getSite(id: string): Promise<Site> {
  return must(await db().from("sites").select("*").eq("id", id).single()) as Site;
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

/** What goes live when. Only written articles have a place in the calendar. */
export function buildCalItems(articles: Article[]): CalItem[] {
  return articles.filter((x) => x.publish_date && ["approved", "published", "pending_review"].includes(x.status)).map((x) => ({ id: x.id, kind: "article" as const, date: x.publish_date as string, label: x.title || "Rewrite", status: x.status, href: `/sites/${x.site_id}/articles/${x.id}` }));
}
