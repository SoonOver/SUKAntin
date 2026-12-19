-- SUKAntin: skema database awal (katalog, pesanan, rating, pembayaran)

create table if not exists public.stalls (
  id text primary key,
  name text not null,
  category text,
  tagline text,
  rating numeric,
  queue integer,
  estimate integer,
  color text,
  image text,
  emoji text,
  hours text
);

create table if not exists public.menu_items (
  id text primary key,
  stall text not null references public.stalls(id) on delete cascade,
  name text not null,
  description text,
  price integer not null,
  prep_minutes integer,
  available boolean not null default true,
  emoji text,
  image text,
  type text,
  popular boolean not null default false
);

create table if not exists public.orders (
  id text primary key,
  lines jsonb not null default '[]'::jsonb,
  stall_ids text[] not null default '{}',
  status text not null default 'DITERIMA',
  payment_method text,
  payment_status text,
  cash_payments jsonb not null default '{}'::jsonb,
  table_number integer,
  total integer not null default 0,
  created_at timestamptz not null default now(),
  history jsonb not null default '[]'::jsonb,
  cancellation_reason text
);

create table if not exists public.ratings (
  id bigserial primary key,
  order_id text,
  stall_id text,
  stars integer not null check (stars between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id text not null,
  provider text not null default 'midtrans',
  method text,
  gross_amount integer not null,
  status text not null default 'PENDING',
  snap_token text,
  redirect_url text,
  payment_type text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists payments_order_id_idx on public.payments (order_id);
create index if not exists ratings_order_stall_idx on public.ratings (order_id, stall_id);

-- RLS: katalog boleh dibaca semua; pesanan & rating boleh ditulis aplikasi (belum ada login).
-- Kolom pembayaran hanya boleh diubah oleh webhook (service role), bukan klien.
alter table public.stalls enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.ratings enable row level security;
alter table public.payments enable row level security;

drop policy if exists "stalls_read" on public.stalls;
create policy "stalls_read" on public.stalls for select to anon, authenticated using (true);

drop policy if exists "menu_items_read" on public.menu_items;
create policy "menu_items_read" on public.menu_items for select to anon, authenticated using (true);

drop policy if exists "orders_all" on public.orders;
create policy "orders_all" on public.orders for all to anon, authenticated using (true) with check (true);

drop policy if exists "ratings_read" on public.ratings;
create policy "ratings_read" on public.ratings for select to anon, authenticated using (true);

drop policy if exists "ratings_insert" on public.ratings;
create policy "ratings_insert" on public.ratings for insert to anon, authenticated with check (true);

drop policy if exists "payments_read" on public.payments;
create policy "payments_read" on public.payments for select to anon, authenticated using (true);

-- Realtime untuk sinkronisasi pesanan antara aplikasi pembeli dan penjual.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;
