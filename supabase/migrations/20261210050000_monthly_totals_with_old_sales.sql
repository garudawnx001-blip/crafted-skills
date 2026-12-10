-- "All affiliates, by month" chart also counts old systeme.io affiliate commission.
create or replace function public.monthly_totals() returns table (m date, v numeric)
language sql stable security definer set search_path = public as $$
  select d::date, coalesce((select sum(commission) from orders where status = 'paid'
                              and (ref_slug is not null or legacy_ref_email is not null)
                              and paid_at >= d and paid_at < d + interval '1 month'), 0)
  from generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') d
  where is_team() or my_affiliate_slug() is not null
  order by 1
$$;
select 'ok' as done;
