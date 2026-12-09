-- Security hardening after the full audit.

-- 1. People may edit only their own name and phone. Email and team flag can't be changed from the website.
revoke update on public.profiles from anon, authenticated;
grant update (name, phone) on public.profiles to authenticated;

-- 2. Internal functions can't be called from the website.
revoke execute on function public.claim_legacy(uuid) from public, anon, authenticated;
revoke execute on function public.on_profile_claim() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 3. Old systeme.io purchases unlock only for a confirmed email.
create or replace function public.claim_legacy(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r legacy_access; em text;
begin
  select lower(u.email) into em from auth.users u where u.id = p_user and u.email_confirmed_at is not null;
  if em is null then return; end if;
  for r in select * from legacy_access where email = em and claimed_by is null loop
    if not exists (select 1 from orders where user_id = p_user and bundle = r.bundle and status in ('paid', 'refund_requested')) then
      insert into orders (id, user_id, bundle, list_price, amount, status, method, created_at, paid_at)
      values ('SYS' || substr(md5(r.email || r.bundle), 1, 9), p_user, r.bundle, r.amount, r.amount, 'paid',
              case when r.amount > 0 then 'systeme.io' else 'enrolment' end, r.paid_at, r.paid_at)
      on conflict (id) do nothing;
    end if;
    update legacy_access set claimed_by = p_user where email = r.email and bundle = r.bundle;
  end loop;
end $$;
revoke execute on function public.claim_legacy(uuid) from public, anon, authenticated;

create or replace function public.on_email_confirmed() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.claim_legacy(new.id); return new; end $$;
revoke execute on function public.on_email_confirmed() from public, anon, authenticated;
drop trigger if exists claim_on_confirm on auth.users;
create trigger claim_on_confirm after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.on_email_confirmed();

-- 4. No commission when the buyer is the affiliate under a second account (same phone number).
create or replace function public.no_self_commission() returns trigger
language plpgsql security definer set search_path = public as $$
declare buyer text; seller text;
begin
  if new.ref_slug is null then return new; end if;
  select right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10) into buyer from profiles where id = new.user_id;
  select right(regexp_replace(coalesce(a.phone, ''), '\D', '', 'g'), 10) into seller from affiliates a where a.slug = new.ref_slug;
  if length(buyer) = 10 and buyer = seller then new.ref_slug := null; new.commission := null; end if;
  return new;
end $$;
revoke execute on function public.no_self_commission() from public, anon, authenticated;
drop trigger if exists orders_no_self_commission on public.orders;
create trigger orders_no_self_commission before insert on public.orders for each row execute function public.no_self_commission();

-- 5. Contact form: sensible sizes only.
alter table public.messages
  add constraint msg_sizes check (length(name) between 1 and 120 and length(email) between 3 and 200
    and length(coalesce(subject, '')) <= 200 and length(message) between 1 and 5000);

select 'hardened' as done;
