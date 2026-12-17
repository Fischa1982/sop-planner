alter table public.products
  add column min_stock numeric not null default 0 check (min_stock >= 0),
  add column max_stock numeric check (max_stock is null or max_stock >= min_stock);