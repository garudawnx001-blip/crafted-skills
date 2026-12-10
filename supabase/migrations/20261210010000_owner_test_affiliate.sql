-- Owner's test affiliate account: v.tejachar@gmail.com is approved as soon as the application is sent,
-- so the affiliate dashboard can be reviewed without waiting for the team. Remove after handover:
--   drop trigger affiliates_owner_test on public.affiliates; drop function public.owner_test_approve();
create or replace function public.owner_test_approve() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' and exists (select 1 from profiles where id = new.user_id and email = 'v.tejachar@gmail.com') then
    new.status := 'approved'; new.decided_at := now(); new.reason := null;
    new.slug := coalesce(new.slug, make_slug(new.full_name));
  end if;
  return new;
end $$;
revoke execute on function public.owner_test_approve() from public, anon, authenticated;
drop trigger if exists affiliates_owner_test on public.affiliates;
create trigger affiliates_owner_test before insert or update on public.affiliates for each row execute function public.owner_test_approve();
