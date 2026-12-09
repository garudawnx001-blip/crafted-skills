-- Course catalogue the founders manage from their dashboard (public can read names and status, never prices)
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  bundle text not null references bundles on delete cascade,
  name text not null,
  status text not null default 'soon' check (status in ('live', 'soon')),
  position integer not null default 0,
  unique (bundle, name)
);
alter table public.courses enable row level security;
create policy "public read" on public.courses for select using (true);
create policy "team" on public.courses for all using (is_team()) with check (is_team());
insert into public.courses (bundle, name, status, position) values
  ('crafted-digital-commerce', 'Video Editing', 'soon', 0),
  ('crafted-digital-commerce', 'Affiliate Marketing', 'soon', 1),
  ('crafted-digital-commerce', 'Digital Marketing', 'soon', 2),
  ('crafted-creators-studio', 'Graphic Designing', 'live', 0),
  ('crafted-creators-studio', 'UGC', 'soon', 1),
  ('crafted-creators-studio', 'Whishlink', 'soon', 2),
  ('crafted-creators-studio', 'Personality Development', 'soon', 3),
  ('crafted-handmade-business', 'Soap Making', 'soon', 0),
  ('crafted-handmade-business', 'Candle Making', 'soon', 1),
  ('crafted-handmade-business', 'Handmade Jewels', 'soon', 2),
  ('crafted-venture', 'Baking', 'soon', 0),
  ('crafted-venture', 'Mushroom Farming', 'soon', 1),
  ('crafted-venture', 'Drop Shipping', 'soon', 2),
  ('crafted-venture', 'Saree Business', 'soon', 3),
  ('crafted-career-and-finance', 'Facebook Ads', 'live', 0),
  ('crafted-career-and-finance', 'Data Entry', 'live', 1),
  ('crafted-career-and-finance', 'Stock Market', 'soon', 2),
  ('crafted-passion', 'Tailoring', 'soon', 0),
  ('crafted-passion', 'Embroidery', 'soon', 1),
  ('crafted-passion', 'Aari Work', 'soon', 2),
  ('crafted-passion', 'Content Writing with AI', 'live', 3),
  ('crafted-beauty-and-creation', 'Content Creation', 'soon', 0),
  ('crafted-beauty-and-creation', 'Make-Up', 'soon', 1),
  ('crafted-beauty-and-creation', 'Mehandi', 'soon', 2);

-- Bundle names are public; prices stay private (the team reads/edits them, checkout reads them on the server)
create or replace function public.bundle_names() returns table (slug text, name text, active boolean)
language sql stable security definer set search_path = public as $$ select slug, name, active from bundles order by price $$;

-- Renaming a course keeps its lessons and students' progress
create or replace function public.rename_course(p_id uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare old text; b text;
begin
  if not is_team() then raise exception 'Not allowed'; end if;
  select name, bundle into old, b from courses where id = p_id;
  update courses set name = trim(p_name) where id = p_id;
  update lessons set course = trim(p_name) where bundle = b and course = old;
  update progress set course = trim(p_name) where course = old;
end $$;
