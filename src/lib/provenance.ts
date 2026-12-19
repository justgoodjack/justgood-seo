// Provenance record: what each article was built from and who approved it.
// Stored in articles.provenance (jsonb). This is the record to point to if quality is ever questioned.
import { db } from "./db";

export interface Provenance {
  created_at?: string; keyword?: string; kind?: string; model?: string; take?: string; take_chars?: number;
  sources_count?: number; value_score?: number | null;
  approved_at?: string; approved_by?: string; gate?: { critical: number; polish: number };
  published_at?: string; wp_post_id?: number; gate_recheck?: string;
}

/** Merge new fields into the record. Safe to call before migration 0005 (the error is ignored). */
export async function mergeProvenance(articleId: string, patch: Provenance): Promise<void> {
  try {
    const { data } = await db().from("articles").select("provenance").eq("id", articleId).single();
    const cur = ((data as { provenance?: Provenance } | null)?.provenance ?? {}) as Provenance;
    await db().from("articles").update({ provenance: { ...cur, ...patch } }).eq("id", articleId);
  } catch { /* column not there yet */ }
}

export const modelName = () => process.env.GEMINI_MODEL || "auto-selected newest flash";
