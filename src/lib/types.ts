import type { Material } from "./material";

export interface Site {
  id: string;
  name: string;
  domain: string;
  wp_url: string;
  wp_user: string;
  wp_app_pass_enc: string;
  niche: string;
  seed_topics: string[];
  voice_prompt: string;
  example_urls: string[];
  image_style: string;
  publish_mode: "batch_preview" | "autopilot";
  cadence_per_month: number;
  gsc_property: string | null;
  seo_plugin: "none" | "yoast" | "rankmath";
  default_category_id: number | null;
  publish_days?: number[];
  columns?: { name: string; clusters: string[] }[];
  title_suffix?: string;
  author_facts?: string[];
  link_excludes?: string[];
  min_link_similarity?: number;
  disclaimers?: { general?: string; money?: string; health?: string };
}

export interface Keyword {
  id: string;
  site_id: string;
  phrase: string;
  cluster: string | null;
  intent: string | null;
  trend_score: number;
  priority: number;
  status: "new" | "scheduled" | "drafted" | "published" | "skipped";
  scheduled_date: string | null;
  material?: Material | null;
}

export interface Article {
  id: string;
  site_id: string;
  keyword_id: string | null;
  kind: "new" | "refresh";
  title: string;
  slug: string;
  html_body: string;
  faq_jsonld: unknown;
  meta_desc: string;
  featured_img_url: string | null;
  featured_media_id: number | null;
  wp_post_id: number | null;
  wp_link: string | null;
  status: "queued" | "pending_review" | "approved" | "published" | "rejected" | "failed";
  publish_date: string | null;
  category_id?: number | null;
  category_name?: string | null;
  seo_title?: string | null;
  seo_meta_status?: "saved" | "failed" | "unknown" | null;
  sources: { uri: string; title: string }[];
  notes: string | null;
  material?: Material | null;
  created_at: string;
}
