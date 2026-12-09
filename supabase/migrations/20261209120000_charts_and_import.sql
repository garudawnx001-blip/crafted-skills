-- Charts for affiliates + everything brought over from the old systeme.io site

-- Commission paid out to all affiliates per month (last 6 months), for the leaderboard chart
create or replace function public.monthly_totals() returns table (m date, v bigint)
language sql stable security definer set search_path = public as $$
  select d::date, coalesce((select sum(commission) from orders where status = 'paid' and ref_slug is not null
                            and paid_at >= d and paid_at < d + interval '1 month'), 0)
  from generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') d
  where is_team() or my_affiliate_slug() is not null
  order by 1
$$;

-- ---------- systeme.io import ----------
-- Students who bought on the old site. When they sign up / log in with the same email, their bundles unlock.
create table public.legacy_access (
  email text not null,
  bundle text not null references bundles,
  amount integer not null default 0,
  paid_at timestamptz not null default now(),
  name text,
  phone text,
  source text not null default 'systeme.io',
  claimed_by uuid references profiles,
  primary key (email, bundle)
);
-- Old affiliates and what they earned there (shown in their all-time total once they are approved here)
create table public.legacy_affiliates (
  email text primary key,
  sales_amount integer not null default 0,
  commission integer not null default 0,
  leads integer not null default 0
);
-- Leads / contacts from the old site, for follow-up
create table public.legacy_contacts (
  email text primary key,
  name text,
  phone text,
  tags text,
  created_at timestamptz
);
alter table public.legacy_access enable row level security;
alter table public.legacy_affiliates enable row level security;
alter table public.legacy_contacts enable row level security;
create policy "team" on public.legacy_access for all using (is_team()) with check (is_team());
create policy "team" on public.legacy_affiliates for all using (is_team()) with check (is_team());
create policy "team" on public.legacy_contacts for all using (is_team()) with check (is_team());

-- Give a person the bundles they bought on the old site
create or replace function public.claim_legacy(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r legacy_access; em text;
begin
  select email into em from profiles where id = p_user;
  for r in select * from legacy_access where email = em and claimed_by is null loop
    if not exists (select 1 from orders where user_id = p_user and bundle = r.bundle and status in ('paid', 'refund_requested')) then
      insert into orders (id, user_id, bundle, list_price, amount, status, method, created_at, paid_at)
      values ('SYS' || substr(md5(r.email || r.bundle), 1, 9), p_user, r.bundle, r.amount, r.amount, 'paid', 'systeme.io', r.paid_at, r.paid_at)
      on conflict (id) do nothing;
    end if;
    update legacy_access set claimed_by = p_user where email = r.email and bundle = r.bundle;
  end loop;
end $$;

create or replace function public.claim_my_legacy() returns void
language sql security definer set search_path = public as $$ select claim_legacy(auth.uid()) $$;

create or replace function public.on_profile_claim() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform claim_legacy(new.id); return new; end $$;
create trigger profile_claim_legacy after insert on public.profiles for each row execute function public.on_profile_claim();

-- After an import, unlock for people who already have accounts
create or replace function public.claim_all_legacy() returns integer
language plpgsql security definer set search_path = public as $$
declare p record; n int := 0;
begin
  if not is_team() then raise exception 'Not allowed'; end if;
  for p in select distinct pr.id from profiles pr join legacy_access l on l.email = pr.email where l.claimed_by is null loop
    perform claim_legacy(p.id); n := n + 1;
  end loop;
  return n;
end $$;

-- Leaderboard now includes what affiliates earned on the old site
create or replace function public.leaderboard() returns table (slug text, name text, photo_path text, sales bigint, earned bigint, month bigint)
language sql stable security definer set search_path = public as $$
  select a.slug, a.full_name, a.photo_path,
         count(o.id),
         coalesce(sum(o.commission), 0) + coalesce(max(la.commission), 0),
         coalesce(sum(o.commission) filter (where o.paid_at >= date_trunc('month', now())), 0)
  from affiliates a
  join profiles p on p.id = a.user_id
  left join legacy_affiliates la on la.email = p.email
  left join orders o on o.ref_slug = a.slug and o.status = 'paid'
  where a.status = 'approved' and (is_team() or my_affiliate_slug() is not null)
  group by a.slug, a.full_name, a.photo_path
  order by 5 desc, 4 desc
$$;
