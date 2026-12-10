-- Audit fixes (10 Dec)
-- 1. "Content Creation" has its 10 lessons uploaded, so it is live (it was still marked "coming soon").
update public.courses set status = 'live' where bundle = 'crafted-beauty-and-creation' and name = 'Content Creation';

-- 2. Commission is exactly 60% to the paisa (same as systeme.io), worked out by the database for every sale.
create or replace function public.order_commission() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.method is distinct from 'systeme.io' then
    new.commission := case when new.ref_slug is null then null else round(new.amount * 0.6, 2) end;
  end if;
  return new;
end $$;
drop trigger if exists order_commission on public.orders;
create trigger order_commission before insert or update of amount, ref_slug on public.orders
  for each row execute function public.order_commission();

-- 3. A failed or abandoned payment attempt never blocks a later successful payment on the same order:
--    such orders simply stay "created" (only paid / refund orders are ever shown), so a late Razorpay
--    capture is still recorded.
create or replace function public.keep_retryable() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status = 'failed' and old.status = 'created' then new.status := 'created'; end if;
  return new;
end $$;
drop trigger if exists keep_retryable on public.orders;
create trigger keep_retryable before update of status on public.orders
  for each row execute function public.keep_retryable();
update public.orders set status = 'created' where status = 'failed';

select (select status from courses where name = 'Content Creation') as content_creation,
       (select count(*) from pg_trigger where tgname in ('order_commission', 'keep_retryable')) as new_triggers;
