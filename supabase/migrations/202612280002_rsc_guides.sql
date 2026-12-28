begin;
create table if not exists public.rsc_guides (
 slug text primary key check(length(slug) between 1 and 100 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 title text not null check(length(title) between 1 and 160),
 summary text not null check(length(summary) between 1 and 400),
 category text not null check(length(category) between 1 and 80),
 body text not null check(length(body) between 1 and 100000),
 published boolean not null default false,
 revision integer not null default 1 check(revision > 0),
 updated_at timestamptz not null default now()
);
alter table public.rsc_guides enable row level security;
revoke all on public.rsc_guides from public,anon,authenticated;
grant select on public.rsc_guides to anon,authenticated;
grant all on public.rsc_guides to service_role;
drop policy if exists rsc_read_published_guides on public.rsc_guides;
create policy rsc_read_published_guides on public.rsc_guides for select to anon,authenticated using (published);
create or replace function public.rsc_save_guide(p_slug text,p_title text,p_summary text,p_category text,p_body text,p_published boolean,p_revision integer,p_actor_id text,p_actor_name text)
returns setof public.rsc_guides
language plpgsql security invoker set search_path=public as $func$
declare changed public.rsc_guides%rowtype;
begin
 if p_revision=0 then
  insert into public.rsc_guides(slug,title,summary,category,body,published)
  values(p_slug,p_title,p_summary,p_category,p_body,p_published)
  on conflict(slug) do nothing returning * into changed;
 else
  update public.rsc_guides g set title=p_title,summary=p_summary,category=p_category,body=p_body,published=p_published,revision=g.revision+1,updated_at=now()
  where g.slug=p_slug and g.revision=p_revision returning g.* into changed;
 end if;
 if not found then return; end if;
 insert into public.rsc_audit(actor_id,actor_name,action,target) values(p_actor_id,p_actor_name,case when p_revision=0 then 'create guide' else 'update guide' end,p_slug);
 return next changed;
end $func$;
revoke all on function public.rsc_save_guide(text,text,text,text,text,boolean,integer,text,text) from public,anon,authenticated;
grant execute on function public.rsc_save_guide(text,text,text,text,text,boolean,integer,text,text) to service_role;
-- Starter guides: editable examples, not a claim about exact city-specific controls.
insert into public.rsc_guides(slug,title,summary,category,body,published) values
('how-to-service-a-vehicle','How to service a vehicle','A standard checklist for routine vehicle servicing.','Vehicle servicing',$md$
> Starter procedure — confirm the exact city-specific mechanic menu and servicing requirements with management.

## Before starting

1. Greet the customer and confirm which vehicle needs servicing.
2. Ask which service they are requesting and inspect the vehicle.
3. Verify the applicable price and any eligible discount in the invoice builder.
4. Explain the proposed work and obtain approval.

## Complete the service

- Open the vehicle service interface and review the available service items.
- Complete only the agreed maintenance items.
- Verify that each completed service is reflected in the vehicle's condition.
- If additional work is required, confirm it with the customer before proceeding.

## Finish up

- [ ] Confirm all requested service items were completed.
- [ ] Prepare the invoice using the correct quantities and discount.
- [ ] Record any required membership work in the appropriate log.
- [ ] Return the vehicle and thank the customer.

For billing instructions, see [How to use the billing desk](/guides/how-to-use-the-billing-desk).
$md$,true),
('how-to-use-the-billing-desk','How to use the billing desk','Build an itemized invoice and transfer its service names and prices.','Billing',$md$
## Open the invoice builder

1. Open the [Invoice Builder](/).
2. Select the category that matches the requested work.
3. Tick each completed service or item.
4. Set the correct quantity where applicable.

## Apply discounts

- Select the applicable discount from the invoice controls.
- Check that the customer qualifies for the discount before applying it.
- Items marked **Excluded** are not eligible for the selected discount.
- A zero-cost item is shown as **FREE**.

## Enter the bill

1. Review the current invoice and confirm the total.
2. For each line, use **Copy name** and **Copy price** to transfer the item and final price into the city's billing interface.
3. Confirm the entered items and total match the invoice before submitting the bill.

## After billing

Clear or reset the current invoice before serving the next customer.

> Confirm the exact city billing interface controls and any labor or membership rules with management.
$md$,true),
('how-to-fully-repair-a-vehicle','How to fully repair a vehicle','Inspect, complete and verify repairs before billing the customer.','Vehicle repairs',$md$
> Starter procedure — validate the exact repair menu, materials and city mechanics with management.

## Inspect the vehicle

1. Confirm the customer wants a full repair.
2. Review the vehicle condition, damage and any maintenance issues.
3. Identify the repair work and materials required.
4. Quote the customer and obtain approval before performing work.

## Complete the repair

- Use the available mechanic interface to perform the agreed repairs.
- Verify all required repair items have been completed.
- Recheck the vehicle condition after the work. If further work remains, confirm the next step with the customer.

## Final checklist

- [ ] Requested repairs are complete.
- [ ] Vehicle condition has been checked.
- [ ] Correct repairs and materials are listed on the invoice.
- [ ] The applicable discount or membership benefit has been verified.
- [ ] Any required membership work log has been updated.

Use the [Invoice Builder](/) and the [billing guide](/guides/how-to-use-the-billing-desk) for the final bill.
$md$,true)
on conflict(slug) do nothing;
commit;
