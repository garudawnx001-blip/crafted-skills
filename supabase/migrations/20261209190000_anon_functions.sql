-- Logged-out visitors may only record link clicks, check coupons and read course names (is_team is used by the security rules).
do $$ declare f text; begin
  foreach f in array array['affiliate_numbers(text)','claim_all_legacy()','claim_my_legacy()','decide_application(uuid,boolean,text)','set_blocked(uuid,boolean)','mark_paid(text,text)','resolve_refund(text,boolean)','request_refund(text)','my_sales()','my_payout_account()','submit_application(text,integer,text,text,text,text,text,text,text,text,text,text,text,text)','rename_course(uuid,text)','leaderboard()','monthly_totals()','owns_bundle(text)','my_affiliate_slug()','make_slug(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;
