-- Old systeme.io sales become real sales on this site, exactly as systeme.io recorded them
-- (date, buyer, bundle, amount, referring affiliate, 60% commission to the paisa).
-- When an old affiliate is approved here with the same email, those sales and commissions appear in their
-- dashboard and are paid through the normal 15-day payout. When an old buyer signs up with the same email,
-- the purchase becomes theirs.

-- 1. Money to the paisa
alter table public.orders alter column commission type numeric(12,2);
alter table public.payouts alter column amount type numeric(12,2);

-- 2. Sales from before this site have no account yet
alter table public.orders alter column user_id drop not null;
alter table public.orders
  add column if not exists legacy_email text,
  add column if not exists legacy_name text,
  add column if not exists legacy_phone text,
  add column if not exists legacy_ref_email text;
create index if not exists orders_legacy_email on public.orders (legacy_email) where legacy_email is not null;
create index if not exists orders_legacy_ref on public.orders (legacy_ref_email) where legacy_ref_email is not null;

insert into public.orders (id, user_id, bundle, list_price, amount, ref_slug, commission, status, method, created_at, paid_at,
                           legacy_email, legacy_name, legacy_phone, legacy_ref_email)
select 'SYS' || t.id, null, t.bundle, t.amt, t.amt, null, case when t.ref is not null then round(t.amt * 0.6, 2) end,
       'paid', 'systeme.io', t.at::timestamptz, t.at::timestamptz, t.email, t.name, t.phone, t.ref
from (values
('15986100','2026-12-09T10:55:23+01:00','thejashreed29@gmail.com','Teja D','6362584429','crafted-creators-studio',3499,'vaishzz003@gmail.com'),
('15984915','2026-12-09T07:35:22+01:00','kumarkarabari@gmail.com','Surekha Kumar karbari Surekha','7020270100','crafted-digital-commerce',1999,'medarrohini@gmail.com'),
('15967360','2026-12-07T14:14:29+01:00','kaveripujari404@gmail.com','Kaveri Hajare','9112941200','crafted-digital-commerce',1999,'ammureshma3045@gmail.com'),
('15963986','2026-12-07T06:30:04+01:00','anitapujari691@gmail.com','Borrawwa shivkumar Pujari','6363587033','crafted-digital-commerce',1999,'keerthanadkeerthana@gmail.com'),
('15958571','2026-12-06T17:10:51+01:00','parashuramhadimani78@gmail.com','Parashuram Hadimani','6363251074','crafted-digital-commerce',1999,'vaishzz003@gmail.com'),
('15954183','2026-12-06T07:39:29+01:00','anjuuua921@gmail.com','Anjali R B','7483760878','crafted-creators-studio',3499,'keerthanadkeerthana@gmail.com'),
('15948152','2026-12-05T13:57:01+01:00','avinashpujari4151@gmail.com','Shweth A','6363674479','crafted-digital-commerce',1999,'ammureshma3045@gmail.com'),
('15945743','2026-12-05T09:15:00+01:00','chandanganesh39@gmail.com','Chandramma Chandramma','9113692478','crafted-digital-commerce',1999,'medarrohini@gmail.com'),
('15945708','2026-12-05T09:09:16+01:00','avinashpujari4151@gmail.com','Shweta A','6363674479','crafted-digital-commerce',1999,null),
('15927803','2026-12-03T12:05:33+01:00','sangeetadhodamani@gmail.com','Sangeetha T','9164675643','crafted-digital-commerce',1999,'ammureshma3045@gmail.com'),
('15926466','2026-12-03T09:44:41+01:00','sangeetadhodamani@gmail.com','Sangeetha T','9164675643','crafted-digital-commerce',1999,null),
('15926303','2026-12-03T09:19:30+01:00','sowmyasowmyag53@gmail.com','Sowmya g Sowmya','9481162713','crafted-digital-commerce',1999,'vaishzz003@gmail.com'),
('15908734','2026-12-01T16:26:59+01:00','vinuthakt2006@gmail.com','Vinutha KT','9611227794','crafted-digital-commerce',1999,'sanusanikap9@gmail.com'),
('15908673','2026-12-01T16:21:19+01:00','ks7301981@gmail.com','Chaitra Kayarthadka','7907946816','crafted-digital-commerce',1999,'medarrohini@gmail.com'),
('15908474','2026-12-01T16:03:37+01:00','mcvinay522@gmail.com','Hemavathi MT','9900730308','crafted-passion',13499,'gracchu47@gmail.com'),
('15860941','2026-11-28T07:57:51+01:00','hgauthami13@gmail.com','Gauthami Harikrishna','9035094950','crafted-creators-studio',3499,'rachanagracchu@gmail.com'),
('15839815','2026-11-26T14:43:07+01:00','sangeethasangeetha4671@gmail.com','Sangeetha A S','8123176992','crafted-handmade-business',5999,'gracchu47@gmail.com'),
('15835877','2026-11-26T05:46:57+01:00','chandanachandanaks73@gmail.com','Chandana Ks','8088312855','crafted-digital-commerce',1999,'sanusanikap9@gmail.com'),
('15831002','2026-11-25T16:47:13+01:00','swatibhuyar57@gmail.com','Swati Bhuyar','9663263157','crafted-handmade-business',5999,'rachanagracchu@gmail.com'),
('15782534','2026-11-20T14:42:31+01:00','sudhahr052@gmail.com','Sudha HR','9986924305','crafted-digital-commerce',1999,'sanusanikap9@gmail.com'),
('15773364','2026-11-19T14:50:41+01:00','sanusanikap9@gmail.com','Sanika P','7259518835','crafted-digital-commerce',1999,'preethugowdapreethugowda09@gmail.com'),
('15773241','2026-11-19T14:35:48+01:00','lakshmiraviravimb@gmail.com','Lakshmi Lakshmi','7259585161','crafted-handmade-business',5999,'gracchu47@gmail.com'),
('15769332','2026-11-19T04:13:52+01:00','gowdashankar157@gmail.com','Chaitra Chaitra','8618326585','crafted-creators-studio',3499,'gracchu47@gmail.com'),
('15754183','2026-11-17T16:03:03+01:00','fennyrummy@gmail.com','Archana Ck','9036953103','crafted-digital-commerce',1999,'muktagouda817@gmail.com')
) as t(id, at, email, name, phone, bundle, amt, ref)
on conflict (id) do nothing;

-- 3. Old buyers: paid sales now live in orders; free enrolments still come from legacy_access
create or replace function public.claim_legacy(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r legacy_access; em text;
begin
  select lower(u.email) into em from auth.users u where u.id = p_user and u.email_confirmed_at is not null;
  if em is null then return; end if;
  update orders set user_id = p_user where legacy_email = em and user_id is null;
  for r in select * from legacy_access where email = em and claimed_by is null and amount = 0 loop
    if not exists (select 1 from orders where user_id = p_user and bundle = r.bundle and status in ('paid', 'refund_requested')) then
      insert into orders (id, user_id, bundle, list_price, amount, status, method, created_at, paid_at)
      values ('SYS' || substr(md5(r.email || r.bundle), 1, 9), p_user, r.bundle, 0, 0, 'paid', 'enrolment', r.paid_at, r.paid_at)
      on conflict (id) do nothing;
    end if;
  end loop;
  update legacy_access set claimed_by = p_user where email = em and claimed_by is null;
end $$;
revoke execute on function public.claim_legacy(uuid) from public, anon, authenticated;

create or replace function public.claim_all_legacy() returns integer
language plpgsql security definer set search_path = public as $$
declare p record; n int := 0;
begin
  if not is_team() then raise exception 'Not allowed'; end if;
  for p in select distinct pr.id from profiles pr
           where exists (select 1 from legacy_access l where l.email = lower(pr.email) and l.claimed_by is null)
              or exists (select 1 from orders o where o.legacy_email = lower(pr.email) and o.user_id is null) loop
    perform claim_legacy(p.id); n := n + 1;
  end loop;
  -- old sales follow affiliates who are already approved
  update orders o set ref_slug = a.slug from affiliates a join profiles pr on pr.id = a.user_id
   where a.status = 'approved' and o.legacy_ref_email = lower(pr.email) and o.ref_slug is null;
  return n;
end $$;

-- 4. Approval links the affiliate's old systeme.io sales (same email) to their new link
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
  if p_approve then
    update orders o set ref_slug = a.slug from affiliates a join profiles pr on pr.id = a.user_id
     where a.user_id = p_user and a.status = 'approved' and o.legacy_ref_email = lower(pr.email) and o.ref_slug is null;
  end if;
end $$;

-- 5. Payouts: fixed cut-off so the amount always equals the sales marked paid; ₹500 minimum (as on systeme.io)
create or replace function public.mark_paid(p_slug text, p_utr text) returns uuid
language plpgsql security definer set search_path = public as $$
declare a affiliates; k affiliate_kyc; total numeric; pid uuid; cutoff timestamptz := now() - interval '24 hours'; ids text[];
begin
  if not is_team() then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_utr), '') = '' then raise exception 'Enter the payment reference.'; end if;
  select * into a from affiliates where slug = p_slug;
  select * into k from affiliate_kyc where user_id = a.user_id;
  perform 1 from orders where ref_slug = p_slug and status = 'paid' and payout_id is null for update;
  select array_agg(id), sum(commission) into ids, total from orders
   where ref_slug = p_slug and status = 'paid' and payout_id is null and commission > 0 and paid_at <= cutoff;
  if total is null then raise exception 'Nothing to pay.'; end if;
  if total < 500 then raise exception 'Minimum payout is ₹500. This affiliate has ₹% due.', total; end if;
  insert into payouts (affiliate, amount, utr, paid_to)
  values (a.user_id, total, trim(p_utr), coalesce(nullif(k.bank_upi, ''), 'A/c …' || right(coalesce(k.bank_account, ''), 4)))
  returning id into pid;
  update orders set payout_id = pid where id = any(ids);
  return pid;
end $$;

-- 6. Functions that return money now return paise too
drop function if exists public.affiliate_numbers(text);
create function public.affiliate_numbers(p_slug text) returns table (clicks bigint, sales bigint, earned numeric, paid numeric, hold numeric, due numeric)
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

drop function if exists public.my_sales();
create function public.my_sales() returns table (id text, at timestamptz, buyer text, bundle text, commission numeric, paid boolean)
language sql stable security definer set search_path = public as $$
  select o.id, o.paid_at,
         split_part(coalesce(p.name, o.legacy_name, ''), ' ', 1) || coalesce(' ' || left(nullif(split_part(coalesce(p.name, o.legacy_name, ''), ' ', 2), ''), 1) || '.', ''),
         o.bundle, o.commission, o.payout_id is not null
  from orders o left join profiles p on p.id = o.user_id
  where o.ref_slug = my_affiliate_slug() and o.status = 'paid' order by o.paid_at desc
$$;

-- Old sales are real orders now, so the leaderboard no longer adds the old totals on top
drop function if exists public.leaderboard();
create function public.leaderboard() returns table (slug text, name text, photo_path text, sales bigint, earned numeric, month numeric)
language sql stable security definer set search_path = public as $$
  select a.slug, a.full_name, a.photo_path,
         count(o.id), coalesce(sum(o.commission), 0),
         coalesce(sum(o.commission) filter (where o.paid_at >= date_trunc('month', now())), 0)
  from affiliates a
  left join orders o on o.ref_slug = a.slug and o.status = 'paid'
  where a.status = 'approved' and (is_team() or my_affiliate_slug() is not null)
  group by a.slug, a.full_name, a.photo_path
  order by 5 desc, 4 desc
$$;

drop function if exists public.monthly_totals();
create function public.monthly_totals() returns table (m date, v numeric)
language sql stable security definer set search_path = public as $$
  select d::date, coalesce((select sum(commission) from orders where status = 'paid' and ref_slug is not null
                            and paid_at >= d and paid_at < d + interval '1 month'), 0)
  from generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') d
  where is_team() or my_affiliate_slug() is not null
  order by 1
$$;

do $$ declare f text; begin
  foreach f in array array['affiliate_numbers(text)','my_sales()','leaderboard()','monthly_totals()','mark_paid(text,text)','decide_application(uuid,boolean,text)','claim_all_legacy()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;

-- 7. Checkouts that were opened but never paid: a new checkout by the same person closes their older open ones
create or replace function public.close_stale_orders() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'failed' where user_id = new.user_id and status = 'created' and created_at < now() - interval '30 minutes';
  return new;
end $$;
revoke execute on function public.close_stale_orders() from public, anon, authenticated;
drop trigger if exists orders_close_stale on public.orders;
create trigger orders_close_stale before insert on public.orders for each row when (new.status = 'created') execute function public.close_stale_orders();

select count(*) as old_sales, sum(amount) as revenue, sum(commission) as commission from public.orders where method = 'systeme.io';
