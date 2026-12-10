-- Rachana G and Vaishnavi CK are founders, not affiliates.
-- Their old systeme.io referrals stay as normal sales (revenue unchanged) but carry no commission
-- and are never linked to an affiliate account.
delete from public.legacy_affiliates
 where email in ('rachanagracchu@gmail.com', 'rachanag887@gmail.com', 'vaishzz003@gmail.com');
update public.orders
   set legacy_ref_email = null, commission = 0
 where legacy_ref_email in ('rachanagracchu@gmail.com', 'rachanag887@gmail.com', 'vaishzz003@gmail.com')
   and ref_slug is null;
select (select count(*) from public.legacy_affiliates) as affiliates,
       (select sum(sales_amount) from public.legacy_affiliates) as aff_sales,
       (select sum(commission) from public.legacy_affiliates) as aff_commission,
       (select count(*) from public.orders where method = 'systeme.io') as old_sales,
       (select sum(amount) from public.orders where method = 'systeme.io') as old_revenue,
       (select sum(commission) from public.orders where method = 'systeme.io') as old_commission;
