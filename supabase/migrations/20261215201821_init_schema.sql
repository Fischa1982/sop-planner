-- Produkte (Stammdaten)
create table public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  number text not null,
  name text not null,
  type text not null check (type in ('finished_good', 'assembly', 'raw_material')),
  unit text not null,
  opening_stock numeric not null default 0 check (opening_stock >= 0),
  created_at timestamptz not null default now(),
  unique (owner_id, number)
);

-- Szenarien
create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

-- Pläne: Menge pro Szenario, Produkt, Monat und Disziplin
create table public.plan_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  scenario_id uuid not null references public.scenarios (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  discipline text not null check (discipline in ('demand', 'production', 'supply', 'finance')),
  quantity numeric not null check (quantity >= 0),
  unique (scenario_id, product_id, month, discipline)
);
create index plan_entries_product_idx on public.plan_entries (product_id);

-- Stückliste (zunächst leer)
create table public.bom (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid not null references public.products (id) on delete cascade,
  child_id uuid not null references public.products (id) on delete cascade,
  quantity_per numeric not null check (quantity_per > 0),
  unique (parent_id, child_id),
  check (parent_id <> child_id)
);
create index bom_child_idx on public.bom (child_id);

-- Row Level Security: jeder sieht und ändert nur seine eigenen Zeilen
alter table public.products enable row level security;
alter table public.scenarios enable row level security;
alter table public.plan_entries enable row level security;
alter table public.bom enable row level security;

create policy "own rows" on public.products for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "own rows" on public.scenarios for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "own rows" on public.plan_entries for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "own rows" on public.bom for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

-- Zugriff nur für angemeldete Nutzer, nicht für anonyme
grant select, insert, update, delete
  on public.products, public.scenarios, public.plan_entries, public.bom
  to authenticated;