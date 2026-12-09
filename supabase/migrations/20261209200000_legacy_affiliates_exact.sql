-- Old systeme.io affiliates must match systeme.io exactly (commission to the paisa, leads, and affiliates with no sales yet).
alter table public.legacy_affiliates alter column commission type numeric(12,2);

insert into public.legacy_affiliates (email, sales_amount, commission, leads) values
  ('gracchu47@gmail.com', 28996, 17397.60, 7),
  ('medarrohini@gmail.com', 5997, 3598.20, 4),
  ('sanusanikap9@gmail.com', 5997, 3598.20, 3),
  ('ammureshma3045@gmail.com', 5997, 3598.20, 3),
  ('muktagouda817@gmail.com', 1999, 1199.40, 3),
  ('vaishzz003@gmail.com', 7497, 4498.20, 3),
  ('keerthanadkeerthana@gmail.com', 5498, 3298.80, 2),
  ('rachanag887@gmail.com', 0, 0, 2),
  ('rachanagracchu@gmail.com', 9498, 5698.80, 2),
  ('preethugowdapreethugowda09@gmail.com', 1999, 1199.40, 1),
  ('varnikahiremath2021@gmail.com', 0, 0, 1)
on conflict (email) do update set sales_amount = excluded.sales_amount, commission = excluded.commission, leads = excluded.leads;

-- Leaderboard keeps whole rupees for ranking; the exact amount stays in legacy_affiliates.
create or replace function public.leaderboard() returns table (slug text, name text, photo_path text, sales bigint, earned bigint, month bigint)
language sql stable security definer set search_path = public as $$
  select a.slug, a.full_name, a.photo_path,
         count(o.id),
         (coalesce(sum(o.commission), 0) + round(coalesce(max(la.commission), 0)))::bigint,
         coalesce(sum(o.commission) filter (where o.paid_at >= date_trunc('month', now())), 0)
  from affiliates a
  join profiles p on p.id = a.user_id
  left join legacy_affiliates la on la.email = p.email
  left join orders o on o.ref_slug = a.slug and o.status = 'paid'
  where a.status = 'approved' and (is_team() or my_affiliate_slug() is not null)
  group by a.slug, a.full_name, a.photo_path
  order by 5 desc, 4 desc
$$;
