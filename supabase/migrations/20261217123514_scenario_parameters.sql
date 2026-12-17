-- Parameter pro Szenario
create table public.scenario_products (
  scenario_id uuid not null references public.scenarios (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  opening_stock numeric not null default 0 check (opening_stock >= 0),
  min_stock numeric not null default 0 check (min_stock >= 0),
  max_stock numeric check (max_stock is null or max_stock >= min_stock),
  primary key (scenario_id, product_id)
);
create index scenario_products_product_idx on public.scenario_products (product_id);

alter table public.scenario_products enable row level security;

create policy "own rows" on public.scenario_products for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.scenario_products to authenticated;

-- Bestehende Szenarien bekommen die heutigen Produktwerte
insert into public.scenario_products (scenario_id, product_id, owner_id, opening_stock, min_stock, max_stock)
select s.id, p.id, s.owner_id, p.opening_stock, p.min_stock, p.max_stock
from public.scenarios s
join public.products p on p.owner_id = s.owner_id;

-- Szenario anlegen, optional mit Übernahme aus einem bestehenden
create or replace function public.create_scenario(p_name text, p_copy_from uuid default null)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  new_id uuid;
begin
  insert into public.scenarios (name) values (p_name) returning id into new_id;

  if p_copy_from is not null then
    insert into public.scenario_products (scenario_id, product_id, opening_stock, min_stock, max_stock)
    select new_id, product_id, opening_stock, min_stock, max_stock
    from public.scenario_products
    where scenario_id = p_copy_from;

    insert into public.plan_entries (scenario_id, product_id, month, discipline, quantity)
    select new_id, product_id, month, discipline, quantity
    from public.plan_entries
    where scenario_id = p_copy_from;
  end if;

  -- Produkte ohne Parameterzeile mit den Standardwerten initialisieren
  insert into public.scenario_products (scenario_id, product_id, opening_stock, min_stock, max_stock)
  select new_id, p.id, p.opening_stock, p.min_stock, p.max_stock
  from public.products p
  where not exists (
    select 1 from public.scenario_products sp
    where sp.scenario_id = new_id and sp.product_id = p.id
  );

  return new_id;
end;
$$;

revoke all on function public.create_scenario(text, uuid) from public, anon;
grant execute on function public.create_scenario(text, uuid) to authenticated;