-- Simulation on the live database, fully undone at the end (it stops with a deliberate error that rolls everything back). Creates fake sign-ups for
-- an old buyer, an old free student and an old affiliate, then checks what each would get.
begin;
create temp table r(k text, v text) on commit drop;
do $$
declare buyer text; freebie text; team uuid; ub uuid := gen_random_uuid(); uf uuid := gen_random_uuid(); ua uuid := gen_random_uuid(); s text;
begin
  select lower(legacy_email) into buyer from orders where method = 'systeme.io' and legacy_email is not null order by paid_at desc limit 1;
  select lower(email) into freebie from legacy_access where amount = 0 and lower(email) not in (select lower(legacy_email) from orders where legacy_email is not null) limit 1;
  select id into team from profiles where is_team limit 1;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', ub, 'authenticated', 'authenticated', buyer, '', now(), '{"name":"Sim Buyer"}', '{}', now(), now()),
         ('00000000-0000-0000-0000-000000000000', uf, 'authenticated', 'authenticated', freebie, '', now(), '{"name":"Sim Free"}', '{}', now(), now()),
         ('00000000-0000-0000-0000-000000000000', ua, 'authenticated', 'authenticated', 'gracchu47@gmail.com', '', now(), '{"name":"Sim Gavisha"}', '{}', now(), now());
  insert into r values
   ('buyer orders now owned', (select count(*) from orders where user_id = ub)::text || ' (expected ' || (select count(*) from orders where lower(legacy_email) = buyer)::text || ')'),
   ('buyer duplicate orders', (select count(*) - count(distinct bundle) from orders where user_id = ub and status = 'paid')::text),
   ('free student enrolments', (select count(*) from orders where user_id = uf)::text || ' (expected ' || (select count(*) from legacy_access where lower(email) = freebie and amount = 0)::text || ')'),
   ('free student revenue added', (select coalesce(sum(amount), 0) from orders where user_id = uf)::text),
   ('total revenue unchanged', (select sum(amount) from orders where status = 'paid')::text);
  -- old affiliate applies and the team approves her
  insert into affiliates (user_id, status, full_name, age, phone, city, photo_path) values (ua, 'pending', 'Gavisha J', 25, '9999999999', 'Bengaluru', '');
  perform set_config('request.jwt.claims', json_build_object('sub', team, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', team::text, true);
  perform decide_application(ua, true, null);
  select slug into s from affiliates where user_id = ua;
  insert into r values
   ('affiliate approved with slug', coalesce(s, 'NONE')),
   ('old sales linked to her', (select count(*) from orders where ref_slug = s)::text || ' (expected 4)'),
   ('her commission', (select coalesce(sum(commission), 0) from orders where ref_slug = s)::text || ' (expected 17397.60)'),
   ('leaderboard rows', (select count(*) from leaderboard())::text),
   ('leaderboard her rows', (select count(*) from leaderboard() where name ilike 'gavisha%')::text || ' (expected 1)'),
   ('leaderboard her earned', (select string_agg(earned::text, ',') from leaderboard() where name ilike 'gavisha%')),
   ('leaderboard total', (select sum(earned) from leaderboard())::text || ' (expected 33889.80)'),
   ('her numbers due', (select coalesce(sum(commission), 0) from orders where ref_slug = s and status = 'paid' and paid_at < now() - interval '24 hours')::text);
  -- stop here on purpose: the error message carries the results and undoes every change above
  raise exception 'SIMULATION RESULT >> %', (select string_agg(k || ': ' || v, ' || ') from r);
end $$;
rollback;
