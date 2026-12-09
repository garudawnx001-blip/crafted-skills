-- Crafted Skills backend (Supabase / Postgres)
-- Learners buy bundles only through an approved affiliate's link. Affiliates earn 60% of what the buyer pays.
-- The Crafted Skills team (founders) see everything. Aadhaar and bank details are readable only by the team.


-- ---------- people ----------
create table public.team_emails (email text primary key);
insert into public.team_emails values ('hello.craftedskills@gmail.com');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  email text not null default '',
  phone text not null default '',
  is_team boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.is_team() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_team from profiles where id = auth.uid()), false)
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name, email, phone, is_team)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'full_name', ''),
          lower(coalesce(new.email, '')),
          coalesce(new.raw_user_meta_data->>'phone', ''),
          exists (select 1 from team_emails where email = lower(new.email)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- catalogue (prices stay on the server) ----------
create table public.bundles (
  slug text primary key,
  name text not null,
  price integer not null check (price > 0), -- rupees
  active boolean not null default true
);
insert into public.bundles (slug, name, price) values
  ('crafted-digital-commerce', 'Crafted Digital Commerce', 1999),
  ('crafted-creators-studio', 'Crafted Creators Studio', 3499),
  ('crafted-handmade-business', 'Crafted Handmade Business', 5999),
  ('crafted-venture', 'Crafted Venture', 8499),
  ('crafted-career-and-finance', 'Crafted Career and Finance', 10999),
  ('crafted-passion', 'Crafted Passion', 13499),
  ('crafted-beauty-and-creation', 'Crafted Beauty and Creation', 14999);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  bundle text not null references bundles,
  course text not null,          -- e.g. 'Graphic Designing'
  title text not null,
  position integer not null default 0,
  video_id text,                 -- VdoCipher video id (useless without a server-issued OTP)
  minutes integer
);
create index on public.lessons (bundle, course, position);

-- ---------- affiliates ----------
create type public.aff_status as enum ('pending', 'approved', 'rejected', 'blocked');

create table public.affiliates (
  user_id uuid primary key references profiles on delete cascade,
  status aff_status not null default 'pending',
  full_name text not null,
  age integer not null check (age between 15 and 100),
  phone text not null,
  city text not null,
  photo_path text not null,      -- storage: avatars/<user_id>/...
  guardian_name text,            -- applicants aged 15–17 apply with a parent's Aadhaar
  guardian_relation text,
  slug text unique,              -- name link: craftedskills.in/r/<slug>, set on approval
  reason text,
  submitted_at timestamptz not null default now(),
  decided_at timestamptz,
  check (age >= 18 or guardian_name is not null)
);

-- Private: only the team can read these
create table public.affiliate_kyc (
  user_id uuid primary key references affiliates on delete cascade,
  id_type text not null,
  id_front_path text not null,   -- storage: kyc/<user_id>/...
  id_back_path text not null,
  bank_holder text not null,
  bank_account text not null check (bank_account ~ '^[0-9]{9,18}$'),
  bank_ifsc text not null check (bank_ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_upi text not null
);

create or replace function public.my_affiliate_slug() returns text
language sql stable security definer set search_path = public as $$
  select slug from affiliates where user_id = auth.uid() and status = 'approved'
$$;

-- Submit or re-submit (after rejection) the Become-an-Affiliate form
create or replace function public.submit_application(
  p_full_name text, p_age int, p_phone text, p_city text, p_photo_path text,
  p_guardian_name text, p_guardian_relation text,
  p_id_type text, p_id_front text, p_id_back text,
  p_holder text, p_account text, p_ifsc text, p_upi text
) returns void language plpgsql security definer set search_path = public as $$
declare cur aff_status;
begin
  if auth.uid() is null then raise exception 'Please log in again.'; end if;
  select status into cur from affiliates where user_id = auth.uid();
  if cur in ('approved', 'blocked') then raise exception 'You already have an affiliate account.'; end if;
  if p_age < 15 then raise exception 'You need to be 15 or older.'; end if;
  if p_age < 18 and coalesce(trim(p_guardian_name), '') = '' then raise exception 'Under 18: add your parent''s name and Aadhaar card.'; end if;
  if p_photo_path not like auth.uid()::text || '/%' or p_id_front not like auth.uid()::text || '/%' or p_id_back not like auth.uid()::text || '/%' then
    raise exception 'Upload the files again.';
  end if;
  insert into affiliates (user_id, status, full_name, age, phone, city, photo_path, guardian_name, guardian_relation, submitted_at, reason, decided_at)
  values (auth.uid(), 'pending', trim(p_full_name), p_age, p_phone, trim(p_city), p_photo_path,
          case when p_age < 18 then nullif(trim(p_guardian_name), '') end,
          case when p_age < 18 then p_guardian_relation end, now(), null, null)
  on conflict (user_id) do update set status = 'pending', full_name = excluded.full_name, age = excluded.age, phone = excluded.phone,
    city = excluded.city, photo_path = excluded.photo_path, guardian_name = excluded.guardian_name,
    guardian_relation = excluded.guardian_relation, submitted_at = now(), reason = null, decided_at = null;
  insert into affiliate_kyc values (auth.uid(), p_id_type, p_id_front, p_id_back, trim(p_holder), p_account, upper(p_ifsc), lower(trim(p_upi)))
  on conflict (user_id) do update set id_type = excluded.id_type, id_front_path = excluded.id_front_path, id_back_path = excluded.id_back_path,
    bank_holder = excluded.bank_holder, bank_account = excluded.bank_account, bank_ifsc = excluded.bank_ifsc, bank_upi = excluded.bank_upi;
  update profiles set phone = p_phone where id = auth.uid() and phone = '';
end $$;

-- What an affiliate may see about their own payout account (masked)
create or replace function public.my_payout_account() returns table (holder text, account text, ifsc text, upi text)
language sql stable security definer set search_path = public as $$
  select bank_holder, repeat('•', 8) || right(bank_account, 4), bank_ifsc, bank_upi from affiliate_kyc where user_id = auth.uid()
$$;

create or replace function public.make_slug(p_name text) returns text
language plpgsql set search_path = public as $$
declare base text; s text; n int := 2;
begin
  base := coalesce(nullif(array_to_string((regexp_split_to_array(trim(regexp_replace(lower(p_name), '[^a-z0-9 ]', '', 'g')), '\s+'))[1:2], '-'), ''), 'partner');
  s := base;
  while exists (select 1 from affiliates where slug = s) loop s := base || '-' || n; n := n + 1; end loop;
  return s;
end $$;

create or replace function public.decide_application(p_user uuid, p_approve boolean, p_reason text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_team() then raise exception 'Not allowed'; end if;
  update affiliates set
    status = case when p_approve then 'approved'::aff_status else 'rejected'::aff_status end,
    reason = case when p_approve then null else nullif(trim(p_reason), '') end,
    slug = case when p_approve then coalesce(slug, make_slug(full_name)) else slug end,
    decided_at = now()
  where user_id = p_user and status in ('pending', 'rejected');
end $$;

create or replace function public.set_blocked(p_user uuid, p_block boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_team() then raise exception 'Not allowed'; end if;
  update affiliates set status = case when p_block then 'blocked'::aff_status else 'approved'::aff_status end, decided_at = now()
  where user_id = p_user and status in ('approved', 'blocked');
end $$;

-- ---------- link visits ----------
create table public.clicks (
  id bigint generated always as identity primary key,
  slug text not null,
  path text,
  at timestamptz not null default now()
);
create index on public.clicks (slug, at);

create or replace function public.record_click(p_slug text, p_path text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from affiliates where slug = lower(p_slug) and status = 'approved') then return false; end if;
  insert into clicks (slug, path) values (lower(p_slug), left(p_path, 200));
  return true;
end $$;

-- ---------- coupons ----------
create table public.coupons (
  code text primary key check (code ~ '^[A-Z0-9]{3,20}$'),
  kind text not null check (kind in ('pct', 'flat')),
  value integer not null check (value > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind <> 'pct' or value <= 90)
);

-- Buyers see only "10% off", never a price
create or replace function public.check_coupon(p_code text) returns table (code text, label text)
language sql stable security definer set search_path = public as $$
  select code, case when kind = 'pct' then value || '% off' else '₹' || value || ' off' end
  from coupons where active and code = upper(trim(p_code))
$$;

-- ---------- orders, commission, payouts ----------
create type public.order_status as enum ('created', 'paid', 'refund_requested', 'refunded', 'failed');

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  affiliate uuid not null references affiliates,
  amount integer not null,
  utr text not null,
  paid_to text not null,
  at timestamptz not null default now()
);

create table public.orders (
  id text primary key,                       -- CS + digits, shown on receipts
  user_id uuid not null references profiles,
  bundle text not null references bundles,
  list_price integer not null,
  amount integer not null,                   -- rupees actually paid
  coupon text references coupons,
  ref_slug text,                             -- affiliate whose link was used (null = own purchase)
  commission integer,                        -- 60% of amount, only when ref_slug is set
  status order_status not null default 'created',
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  method text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  payout_id uuid references payouts
);
create index on public.orders (user_id);
create index on public.orders (ref_slug, status);

create or replace function public.owns_bundle(p_bundle text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from orders where user_id = auth.uid() and bundle = p_bundle and status in ('paid', 'refund_requested'))
$$;

create or replace function public.request_refund(p_order text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'refund_requested'
  where id = p_order and user_id = auth.uid() and status = 'paid' and paid_at > now() - interval '24 hours';
  if not found then raise exception 'Refunds can be requested only within 24 hours of payment.'; end if;
end $$;

-- The team resolves refunds (the money itself is refunded from the Razorpay dashboard)
create or replace function public.resolve_refund(p_order text, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_team() then raise exception 'Not allowed'; end if;
  update orders set status = case when p_approve then 'refunded'::order_status else 'paid'::order_status end
  where id = p_order and status = 'refund_requested' and payout_id is null;
end $$;

-- Affiliate numbers. Commission is payable after the 24-hour refund window.
create or replace function public.affiliate_numbers(p_slug text) returns table (clicks bigint, sales bigint, earned bigint, paid bigint, hold bigint, due bigint)
language sql stable security definer set search_path = public as $$
  with s as (select * from orders where ref_slug = p_slug and status = 'paid')
  select (select count(*) from clicks where slug = p_slug),
         (select count(*) from s),
         coalesce((select sum(commission) from s), 0),
         coalesce((select sum(commission) from s where payout_id is not null), 0),
         coalesce((select sum(commission) from s where payout_id is null and paid_at > now() - interval '24 hours'), 0),
         coalesce((select sum(commission) from s where payout_id is null and paid_at <= now() - interval '24 hours'), 0)
  where is_team() or p_slug = my_affiliate_slug()
$$;

create or replace function public.my_sales() returns table (id text, at timestamptz, buyer text, bundle text, commission integer, paid boolean)
language sql stable security definer set search_path = public as $$
  select o.id, o.paid_at, split_part(p.name, ' ', 1) || coalesce(' ' || left(nullif(split_part(p.name, ' ', 2), ''), 1) || '.', ''),
         o.bundle, o.commission, o.payout_id is not null
  from orders o join profiles p on p.id = o.user_id
  where o.ref_slug = my_affiliate_slug() and o.status = 'paid' order by o.paid_at desc
$$;

-- Everyone on the board sees name, photo, rank and earnings (client's choice). Only affiliates and the team can call it.
create or replace function public.leaderboard() returns table (slug text, name text, photo_path text, sales bigint, earned bigint, month bigint)
language sql stable security definer set search_path = public as $$
  select a.slug, a.full_name, a.photo_path,
         count(o.id), coalesce(sum(o.commission), 0),
         coalesce(sum(o.commission) filter (where o.paid_at >= date_trunc('month', now())), 0)
  from affiliates a left join orders o on o.ref_slug = a.slug and o.status = 'paid'
  where a.status = 'approved' and (is_team() or my_affiliate_slug() is not null)
  group by a.slug, a.full_name, a.photo_path
  order by 5 desc, 4 desc
$$;

-- Team records a bank/UPI transfer (every 15 days)
create or replace function public.mark_paid(p_slug text, p_utr text) returns uuid
language plpgsql security definer set search_path = public as $$
declare a affiliates; k affiliate_kyc; total int; pid uuid;
begin
  if not is_team() then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_utr), '') = '' then raise exception 'Enter the payment reference.'; end if;
  select * into a from affiliates where slug = p_slug;
  select * into k from affiliate_kyc where user_id = a.user_id;
  select sum(commission) into total from orders
   where ref_slug = p_slug and status = 'paid' and payout_id is null and commission > 0 and paid_at <= now() - interval '24 hours';
  if total is null then raise exception 'Nothing to pay.'; end if;
  insert into payouts (affiliate, amount, utr, paid_to) values (a.user_id, total, trim(p_utr), coalesce(nullif(k.bank_upi, ''), 'A/c …' || right(k.bank_account, 4)))
  returning id into pid;
  update orders set payout_id = pid
   where ref_slug = p_slug and status = 'paid' and payout_id is null and commission > 0 and paid_at <= now() - interval '24 hours';
  return pid;
end $$;

-- ---------- learning ----------
create table public.progress (
  user_id uuid not null references profiles on delete cascade,
  course text not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  note text,
  primary key (user_id, course)
);

create table public.messages (
  id bigint generated always as identity primary key,
  name text not null, email text not null, subject text, message text not null,
  at timestamptz not null default now()
);

-- ---------- row-level security ----------
alter table public.team_emails enable row level security;
alter table public.profiles enable row level security;
alter table public.bundles enable row level security;
alter table public.lessons enable row level security;
alter table public.affiliates enable row level security;
alter table public.affiliate_kyc enable row level security;
alter table public.clicks enable row level security;
alter table public.coupons enable row level security;
alter table public.payouts enable row level security;
alter table public.orders enable row level security;
alter table public.progress enable row level security;
alter table public.messages enable row level security;

create policy "own or team" on public.profiles for select using (id = auth.uid() or is_team());
create policy "own update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid() and is_team = public.is_team());

create policy "team" on public.bundles for all using (is_team()) with check (is_team());
create policy "read titles" on public.lessons for select using (true);
create policy "team" on public.lessons for all using (is_team()) with check (is_team());

create policy "own or team" on public.affiliates for select using (user_id = auth.uid() or is_team());
create policy "team only" on public.affiliate_kyc for select using (is_team());
create policy "team" on public.clicks for select using (is_team());
create policy "team" on public.coupons for all using (is_team()) with check (is_team());
create policy "own or team" on public.payouts for select using (affiliate = auth.uid() or is_team());
create policy "own or team" on public.orders for select using (user_id = auth.uid() or is_team());
create policy "own" on public.progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "team" on public.progress for select using (is_team());
create policy "anyone can send" on public.messages for insert with check (true);
create policy "team" on public.messages for select using (is_team());
-- orders, payouts, affiliates and kyc are written only by the functions above or by server code (service role)

-- ---------- storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('kyc', 'kyc', false, 2097152, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('avatars', 'avatars', true, 524288, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "upload own kyc" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "team reads kyc" on storage.objects for select
  using (bucket_id = 'kyc' and public.is_team());
create policy "upload own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
