-- Leaderboard shows every affiliate: approved ones on the new site, plus systeme.io affiliates who have
-- not signed up yet (their old sales and 60% commission). Once an old affiliate is approved, their old
-- sales move to their account and they are counted only once.
drop function if exists public.leaderboard();
create function public.leaderboard() returns table (slug text, name text, photo_path text, sales bigint, earned numeric, month numeric)
language sql stable security definer set search_path = public as $$
  with cur as (
    select a.slug, a.full_name as name, a.photo_path,
           count(o.id) as sales, coalesce(sum(o.commission), 0) as earned,
           coalesce(sum(o.commission) filter (where o.paid_at >= date_trunc('month', now())), 0) as month
      from affiliates a
      left join orders o on o.ref_slug = a.slug and o.status = 'paid'
     where a.status = 'approved'
     group by a.slug, a.full_name, a.photo_path
  ), old as (
    select 'old-' || md5(la.email) as slug,
           coalesce(nullif(initcap(c.name), ''), split_part(la.email, '@', 1)) as name,
           null::text as photo_path,
           count(o.id) as sales, coalesce(sum(o.commission), 0) as earned,
           coalesce(sum(o.commission) filter (where o.paid_at >= date_trunc('month', now())), 0) as month
      from legacy_affiliates la
      left join legacy_contacts c on lower(c.email) = lower(la.email)
      left join orders o on o.legacy_ref_email = lower(la.email) and o.ref_slug is null and o.status = 'paid'
     where not exists (select 1 from affiliates a join profiles p on p.id = a.user_id
                        where a.status = 'approved' and lower(p.email) = lower(la.email))
     group by la.email, c.name
  )
  select * from (select * from cur union all select * from old) x
   where is_team() or my_affiliate_slug() is not null
   order by earned desc, sales desc, name
$$;
revoke execute on function public.leaderboard() from public, anon;
grant execute on function public.leaderboard() to authenticated, service_role;
select count(*) as old_affiliates_waiting from legacy_affiliates;
