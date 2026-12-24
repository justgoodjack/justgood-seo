// The interview: a few good questions per topic, answered by the author in batches.
import { askJson } from "./ai";
import { db, must } from "./db";
import { findCovered, loadCovered } from "./covered";
import { answered, progress, type Answer, type Material, type Photo } from "./material";
import { columnLookup, columnNames, oneTopicPerIdea } from "./planning";
import { MIN_PRIORITY } from "./priority";
import { strip, WP } from "./wordpress";
import type { Article, Keyword, Site } from "./types";

export type Kind = "topic" | "rewrite";
const table = (k: Kind) => (k === "topic" ? "keywords" : "articles");
export const MIGRATION = "The interview needs a one-time database update. Run supabase/migrations/0006_interviews_and_queue.sql in the Supabase SQL Editor, then try again.";
const explain = (m: string) => new Error(/material|publish_days|schema cache/i.test(m) ? MIGRATION : m);

const BASIC = (t: string) => [
  `What do you actually do yourself when it comes to: ${t}? Walk me through it.`,
  "Give me one real example. Where were you, when was it, and what happened?",
  "What went wrong, or what did you change your mind about?",
  "Which common advice on this do you disagree with, and why?",
  "Who should not do it your way?",
];

/** Questions that only someone who has done it can answer. */
export async function questionsFor(site: Site, topic: string): Promise<string[]> {
  try {
    const q = await askJson<string[]>({
      task: "judge", temperature: 0.7,
      prompt: `You are a magazine editor interviewing the author by phone. Article topic: ${topic}
What you know about the author:\n${(site.author_facts ?? []).map((f) => `- ${f}`).join("\n") || "- nothing yet"}
Write exactly 5 questions that pull out details no other website has. Each is one or two short sentences, easy to answer out loud in 20 to 40 seconds, and about things that happened, not opinions in general.
Cover: what you actually do, step by step; one specific occasion with a place and a number; what went wrong or changed your mind; common advice you disagree with; who should not copy you.
Never assume something the author has not said. Plain words, no em dashes. Return JSON only: ["...", "...", "...", "...", "..."]`,
    });
    const ok = q.filter((x) => typeof x === "string" && x.trim().length > 10).map((x) => x.replace(/\s*[\u2014\u2013]\s*/g, ", ").trim()).slice(0, 5);
    return ok.length >= 4 ? ok : BASIC(topic);
  } catch { return BASIC(topic); }
}

async function saveMaterial(kind: Kind, id: string, siteId: string, m: Material, extra: Record<string, unknown> = {}) {
  const { error } = await db().from(table(kind)).update({ material: { ...m, ready: progress(m).ready }, ...extra }).eq("id", id).eq("site_id", siteId).select("id");
  if (error) throw explain(error.message);
}
export async function loadMaterial(kind: Kind, id: string, siteId: string): Promise<Material> {
  const { data, error } = await db().from(table(kind)).select("material").eq("id", id).eq("site_id", siteId).single();
  if (error) throw explain(error.message);
  return ((data as { material: Material | null }).material ?? {}) as Material;
}

/** Start interviews on chosen topics, or let the tool pick the best ones, one per column. */
export async function startInterviews(site: Site, o: { ids?: string[]; topic?: string; count?: number }): Promise<{ started: number; topics: string[] }> {
  let picked: Keyword[] = [];
  if (o.topic?.trim()) {
    const phrase = o.topic.trim().slice(0, 140);
    const { data, error } = await db().from("keywords").upsert({ site_id: site.id, phrase, priority: 10, source: "you", status: "scheduled", scheduled_date: null }, { onConflict: "site_id,phrase" }).select("*");
    if (error) throw explain(error.message);
    picked = (data ?? []) as Keyword[];
  } else if (o.ids?.length) {
    picked = must(await db().from("keywords").select("*").eq("site_id", site.id).in("id", o.ids).in("status", ["new", "scheduled"])) as Keyword[];
  } else {
    const all = must(await db().from("keywords").select("*").eq("site_id", site.id).in("status", ["new", "scheduled"]).gte("priority", MIN_PRIORITY).order("priority", { ascending: false }).order("created_at", { ascending: false }).limit(200)) as (Keyword & { source?: string })[];
    const covered = await loadCovered(site);
    const free = all.filter((k) => !(k.material?.answers?.length) && !findCovered(k.phrase, covered, k.id));
    free.sort((a, b) => Number(b.source === "experience") - Number(a.source === "experience")); // what you have lived comes first
    const { pool } = await oneTopicPerIdea(site, free, all.filter((k) => k.material?.answers?.length).map((k) => k.phrase));
    const col = columnLookup(site), used = new Map<string, number>();
    const want = Math.min(6, Math.max(1, o.count ?? 4));
    while (picked.length < want && pool.length) {
      const least = Math.min(...pool.map((k) => used.get(col(k.cluster) ?? k.cluster ?? "?") ?? 0));
      const i = pool.findIndex((k) => (used.get(col(k.cluster) ?? k.cluster ?? "?") ?? 0) === least);
      const [k] = pool.splice(i, 1); const c = col(k.cluster) ?? k.cluster ?? "?";
      used.set(c, (used.get(c) ?? 0) + 1); picked.push(k);
    }
  }
  picked = picked.filter((k) => !k.material?.answers?.length).slice(0, 6);
  await Promise.all(picked.map(async (k) => saveMaterial("topic", k.id, site.id, { ...(k.material ?? {}), answers: (await questionsFor(site, k.phrase)).map((q) => ({ q, a: "" })) }, { status: "scheduled", scheduled_date: null })));
  return { started: picked.length, topics: picked.map((k) => k.phrase) };
}

/** Interview for a post that is already live, so it can be rewritten around real experience. */
export async function startRewrite(site: Site, postId: number): Promise<{ started: number; topics: string[] }> {
  const open = must(await db().from("articles").select("*").eq("site_id", site.id).eq("kind", "refresh").eq("wp_post_id", postId).in("status", ["queued", "pending_review", "approved"])) as Article[];
  if (open.some((a) => a.status !== "queued")) throw new Error("A rewrite of this post is already waiting in Articles.");
  const title = strip((await new WP(site).getPostRaw(postId)).title.raw);
  const answers = (await questionsFor(site, title)).map((q) => ({ q, a: "" }));
  if (open[0]) await saveMaterial("rewrite", open[0].id, site.id, { ...(open[0].material ?? {}), answers });
  else {
    const { error } = await db().from("articles").insert({ site_id: site.id, kind: "refresh", title, wp_post_id: postId, status: "queued", notes: "Rewrite around your own experience.", material: { answers, ready: false } }).select("id");
    if (error) throw explain(error.message);
  }
  return { started: 1, topics: [title] };
}

export async function saveAnswers(site: Site, kind: Kind, id: string, answers: Answer[], photos?: Photo[]): Promise<{ ready: boolean; need: string }> {
  const m = await loadMaterial(kind, id, site.id);
  const next: Material = { ...m, answers: answers.slice(0, 8).map((x) => ({ q: String(x.q).slice(0, 400), a: String(x.a).slice(0, 4000) })), ...(photos ? { photos: photos.slice(0, 6).map((p) => ({ id: Number(p.id), url: String(p.url), caption: String(p.caption ?? "").slice(0, 200) })) } : {}) };
  await saveMaterial(kind, id, site.id, next);
  return progress(next);
}
export const saveFacts = (kind: Kind, id: string, siteId: string, m: Material) => saveMaterial(kind, id, siteId, m);

/** Put a topic aside. The answers are kept. */
export async function skipInterview(site: Site, kind: Kind, id: string) {
  const { error } = kind === "topic" ? await db().from("keywords").update({ status: "skipped", scheduled_date: null }).eq("id", id).eq("site_id", site.id) : await db().from("articles").update({ status: "rejected" }).eq("id", id).eq("site_id", site.id);
  if (error) throw explain(error.message);
  return { ok: true };
}

/** Topic ideas from what the author has lived, not from what strangers type into Google. */
export async function ideasFromExperience(site: Site): Promise<{ added: number; ideas: string[] }> {
  if (!(site.author_facts ?? []).length) throw new Error("Add your author profile in Settings first. The ideas come from it.");
  const past = ((await db().from("keywords").select("phrase,material").eq("site_id", site.id).eq("material->>ready", "true").limit(40)).data ?? []) as { phrase: string; material: Material }[];
  const covered = await loadCovered(site), cols = columnNames(site);
  const rows = await askJson<{ topic: string; column: string }[]>({
    task: "judge", temperature: 0.8,
    prompt: `Suggest 14 article topics for a personal magazine. Columns: ${cols.join(", ")}.
What the author has really done:\n${(site.author_facts ?? []).map((f) => `- ${f}`).join("\n")}
${past.length ? `Things the author said in past interviews:\n${past.flatMap((p) => answered(p.material).slice(0, 2).map((x) => `- ${x.a.slice(0, 220)}`)).slice(0, 25).join("\n")}\n` : ""}Already on the blog, do not repeat: ${covered.map((c) => c.title).slice(0, 60).join("; ") || "nothing"}
Each topic must be something this person has done and big health, travel or tech sites have not covered from this angle, but that strangers do search for. Narrow beats broad. Write it as a person would say it, 4 to 12 words. Spread them across the columns. Do not invent new facts about the author.
Return JSON only: [{"topic": "...", "column": "one of the columns"}]`,
  });
  const ok = (Array.isArray(rows) ? rows : []).filter((r) => r.topic && !findCovered(r.topic, covered)).slice(0, 14);
  if (ok.length) {
    const { error } = await db().from("keywords").upsert(ok.map((r) => ({ site_id: site.id, phrase: r.topic.replace(/\s*[\u2014\u2013]\s*/g, ", ").trim(), cluster: cols.find((c) => c.toLowerCase() === String(r.column).toLowerCase()) ?? null, intent: "informational", priority: 9, source: "experience" })), { onConflict: "site_id,phrase", ignoreDuplicates: true });
    if (error) throw explain(error.message);
  }
  return { added: ok.length, ideas: ok.slice(0, 5).map((r) => r.topic) };
}
