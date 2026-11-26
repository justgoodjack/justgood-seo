-- Each article remembers the WordPress category it is (or will be) published in.
alter table articles add column if not exists category_id int;
alter table articles add column if not exists category_name text;
