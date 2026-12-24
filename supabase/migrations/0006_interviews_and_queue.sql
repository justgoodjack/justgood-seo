-- Interviews first, then articles. Safe to run twice.
alter table keywords add column if not exists material jsonb not null default '{}';  -- questions, the author's answers, photos, checked facts
alter table articles add column if not exists material jsonb not null default '{}';  -- same, for rewrites of live posts
alter table sites    add column if not exists publish_days int[] not null default '{1,3,5}';  -- 0 = Sunday ... 6 = Saturday
