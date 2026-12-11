-- Restore Rachana G and Vaishnavi CK as old-site affiliates (owner asked to bring them back).
-- Puts back their 3 + 2 referred sales and 60% commission exactly as on systeme.io.
insert into public.legacy_affiliates (email, sales_amount, commission, leads) values
  ('vaishzz003@gmail.com', 7497, 4498.20, 3),
  ('rachanag887@gmail.com', 0, 0, 2),
  ('rachanagracchu@gmail.com', 9498, 5698.80, 2)
on conflict (email) do update set sales_amount = excluded.sales_amount,
  commission = excluded.commission, leads = excluded.leads;
update public.orders o set legacy_ref_email = v.ref, commission = round(o.amount * 0.6, 2)
  from (values ('15986100','vaishzz003@gmail.com'), ('15958571','vaishzz003@gmail.com'),
               ('15926303','vaishzz003@gmail.com'), ('15860941','rachanagracchu@gmail.com'),
               ('15831002','rachanagracchu@gmail.com')) as v(id, ref)
 where o.id = 'SYS' || v.id and o.method = 'systeme.io';
select (select count(*) from public.legacy_affiliates) as affiliates,
       (select sum(commission) from public.legacy_affiliates) as aff_commission,
       (select count(*) from public.orders where legacy_ref_email is not null) as ref_sales,
       (select sum(commission) from public.orders where method = 'systeme.io') as old_commission,
       (select sum(amount) from public.orders where method = 'systeme.io') as old_revenue;
