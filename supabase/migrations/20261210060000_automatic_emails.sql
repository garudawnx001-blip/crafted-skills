-- Automatic emails: the database tells the "notify" server function whenever something happens.
-- notify reads the row itself and sends each email once (notifications_sent).
create extension if not exists pg_net with schema extensions;

create table if not exists public.notifications_sent (key text primary key, at timestamptz not null default now());
alter table public.notifications_sent enable row level security;   -- no policies: only the server function uses it
create policy "team reads" on public.notifications_sent for select using (is_team());

create or replace function public.notify_event() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare k text; i text;
begin
  if tg_table_name = 'affiliates' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
    k := 'application'; i := new.user_id::text;
  elsif tg_table_name = 'orders' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;
    if new.status not in ('paid', 'refund_requested', 'refunded') then return new; end if;
    k := 'order'; i := new.id;
  elsif tg_table_name = 'payouts' then k := 'payout'; i := new.id::text;
  elsif tg_table_name = 'messages' then k := 'message'; i := new.id::text;
  else return new; end if;
  perform net.http_post(
    url := 'https://ezucrcqmgvywneqpoewe.supabase.co/functions/v1/notify',
    body := jsonb_build_object('kind', k, 'id', i),
    headers := '{"Content-Type": "application/json"}'::jsonb);
  return new;
exception when others then
  return new;   -- an email problem must never block a sale, approval or payout
end $$;
revoke execute on function public.notify_event() from public, anon, authenticated;

drop trigger if exists notify_affiliates on public.affiliates;
create trigger notify_affiliates after insert or update of status on public.affiliates for each row execute function public.notify_event();
drop trigger if exists notify_orders on public.orders;
create trigger notify_orders after insert or update of status on public.orders for each row execute function public.notify_event();
drop trigger if exists notify_payouts on public.payouts;
create trigger notify_payouts after insert on public.payouts for each row execute function public.notify_event();
drop trigger if exists notify_messages on public.messages;
create trigger notify_messages after insert on public.messages for each row execute function public.notify_event();

-- Contact form: keep messages to a sensible size (stops junk floods).
alter table public.messages drop constraint if exists messages_sizes;
alter table public.messages add constraint messages_sizes check (
  char_length(name) between 1 and 120 and char_length(email) between 3 and 200
  and char_length(coalesce(subject, '')) <= 200 and char_length(message) between 1 and 5000) not valid;

select count(*) as email_triggers from pg_trigger where tgname like 'notify_%';
