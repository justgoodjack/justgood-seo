-- Writing and linking rules per blog, plus SEO title and SEO-field status per article.
alter table sites add column if not exists title_suffix text not null default '';
alter table sites add column if not exists author_facts jsonb not null default '[]';
alter table sites add column if not exists link_excludes text[] not null default '{}';
alter table sites add column if not exists min_link_similarity numeric not null default 0.6;
alter table sites add column if not exists disclaimers jsonb not null default '{}';
alter table sites add column if not exists columns jsonb not null default '[]';

alter table articles add column if not exists seo_title text;
alter table articles add column if not exists seo_meta_status text;   -- saved | failed | unknown
