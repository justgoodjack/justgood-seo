-- Hard approval gate and provenance log. Run once in the Supabase SQL Editor.

-- 1. Provenance: what each article was built from, the gate result, who approved it and when.
alter table articles add column if not exists provenance jsonb not null default '{}';

-- 2. Autopilot is retired. Everything is batch preview, and a person approves each article.
update sites set publish_mode = 'batch_preview' where publish_mode <> 'batch_preview';
alter table sites drop constraint if exists sites_publish_mode_check;
alter table sites add constraint sites_publish_mode_check check (publish_mode = 'batch_preview');

-- Read back (should show one row per site, all batch_preview):
-- select name, publish_mode, cadence_per_month from sites;
