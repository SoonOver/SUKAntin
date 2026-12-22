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

-- payments.order_id merujuk orders.id. order_id yang dikirim ke Midtrans
-- adalah payments.id, supaya webhook bisa mengikat notifikasi ke baris yang tepat.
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
  if exists (
    select 1 from pg_publication
    where pubname = 'supabase_realtime' and not puballtables
  ) and not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;

-- ============================================================================
-- v2: akun, pesanan per kantin, RLS, dan RPC
-- Kontrak: docs/superpowers/specs/2026-12-20-auth-rls-pesanan-design.md
-- Bagian ini idempoten dan aman dijalankan ulang di atas database yang ada.
-- ============================================================================

-- Profil pengguna. Dibuat otomatis oleh trigger handle_new_user saat signup;
-- role penjual dan stall_id di-set oleh operator lewat service role.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'pembeli' check (role in ('pembeli', 'penjual')),
  display_name text,
  stall_id text references public.stalls(id),
  created_at timestamptz not null default now()
);

-- Kolom pesanan v2.
alter table public.orders
  add column if not exists buyer_id uuid references auth.users(id),
  add column if not exists stall_id text references public.stalls(id),
  add column if not exists group_id text,
  add column if not exists order_code text,
  add column if not exists access_token uuid not null default gen_random_uuid(),
  add column if not exists idempotency_key text,
  add column if not exists note text;

create unique index if not exists orders_order_code_idx
  on public.orders (order_code) where order_code is not null;
create unique index if not exists orders_idem_idx
  on public.orders (buyer_id, idempotency_key) where idempotency_key is not null;
create index if not exists orders_stall_created_idx
  on public.orders (stall_id, created_at desc);
-- Dipakai RLS pembeli (buyer_id = auth.uid()) dan riwayat pesanan pembeli.
create index if not exists orders_buyer_created_idx
  on public.orders (buyer_id, created_at desc);

-- Riwayat aksi pesanan (audit trail pembeli, penjual, dan sistem).
create table if not exists public.order_events (
  id bigserial primary key,
  order_id text not null references public.orders(id) on delete cascade,
  actor uuid,
  actor_role text,
  action text not null,
  status text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx
  on public.order_events (order_id, created_at);

-- Idempotensi webhook Midtrans di level database: satu event pembayaran per
-- status per pesanan. Dedupe dulu agar index bisa dibuat di database lama.
delete from public.order_events e
using public.order_events d
where e.action = 'pembayaran'
  and d.action = 'pembayaran'
  and e.order_id = d.order_id
  and e.status is not distinct from d.status
  and e.id > d.id;

create unique index if not exists order_events_payment_once_idx
  on public.order_events (order_id, status)
  where action = 'pembayaran';

-- ---------------------------------------------------------------------------
-- Trigger akun baru
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  insert into public.profiles (user_id, role, display_name)
  values (
    new.id,
    'pembeli',
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    )
  )
  on conflict (user_id) do nothing;
  return new;
end;
$fn$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profil untuk akun yang sudah ada sebelum bagian v2 dipasang.
insert into public.profiles (user_id, display_name)
select
  u.id,
  coalesce(
    u.raw_user_meta_data ->> 'display_name',
    u.raw_user_meta_data ->> 'full_name',
    u.raw_user_meta_data ->> 'name'
  )
from auth.users u
on conflict (user_id) do update
  set display_name = excluded.display_name
  where public.profiles.display_name is null
    and excluded.display_name is not null;

-- Backfill pesanan lama: access_token sudah terisi oleh default kolom.
-- stall_id hanya diturunkan bila pesanan lama jelas milik satu kantin.
update public.orders o
   set stall_id = o.stall_ids[1]
 where o.stall_id is null
   and coalesce(array_length(o.stall_ids, 1), 0) = 1
   and exists (select 1 from public.stalls s where s.id = o.stall_ids[1]);

-- Harga menu tidak boleh negatif. NOT VALID agar database lama dengan data
-- aneh tetap bisa dimigrasikan; baris baru/update tetap diperiksa.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'menu_items_price_nonnegative'
      and conrelid = 'public.menu_items'::regclass
  ) then
    alter table public.menu_items
      add constraint menu_items_price_nonnegative check (price >= 0) not valid;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- RPC: create_orders
-- Klien tidak pernah mengirim harga; semua divalidasi dan dihitung di server.
-- ---------------------------------------------------------------------------

create or replace function public.create_orders(
  p_items jsonb,
  p_table_number integer,
  p_payment_method text,
  p_idempotency_key text default null,
  p_note text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_menu_id text;
  v_menu jsonb;
  v_qty integer;
  v_note text;
  v_order_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_pos integer;
  v_stall_pos integer;
  v_method text;
  v_idem text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_group_id text := gen_random_uuid()::text;
  v_existing_group text;
  v_item_ids text[] := '{}';
  v_item_qtys integer[] := '{}';
  v_item_notes text[] := '{}';
  v_menu_map jsonb := '{}'::jsonb;
  v_price bigint;
  v_stall text;
  v_stalls text[] := '{}';
  v_totals bigint[] := '{}';
  v_lines jsonb[] := '{}';
  v_order_id text;
  v_code text;
  v_order_ids text[] := '{}';
  v_first boolean := true;
  v_line jsonb;
  v_result jsonb;
  v_attempt integer;
begin
  if v_uid is null then
    raise exception 'TIDAK_TERAUTENTIKASI';
  end if;

  if v_order_note is not null and length(v_order_note) > 500 then
    raise exception 'CATATAN_TERLALU_PANJANG';
  end if;
  if v_idem is not null and length(v_idem) > 200 then
    raise exception 'IDEMPOTENSI_TIDAK_VALID';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'KERANJANG_KOSONG';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'KERANJANG_KOSONG';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'KERANJANG_TERLALU_BANYAK';
  end if;

  v_method := upper(coalesce(nullif(btrim(p_payment_method), ''), 'QRIS'));
  if v_method not in ('QRIS', 'TRANSFER_VA', 'TUNAI') then
    raise exception 'METODE_TIDAK_VALID';
  end if;

  -- Nomor meja opsional (ambil di kantin), tetapi harus masuk akal bila diisi.
  if p_table_number is not null and (p_table_number < 1 or p_table_number > 99) then
    raise exception 'MEJA_TIDAK_VALID';
  end if;

  -- Idempotensi: kunci per (buyer, key) dijaga advisory lock agar dua request
  -- bersamaan tidak membuat dua kelompok pesanan.
  if v_idem is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || v_idem, 0));
    select o.group_id into v_existing_group
      from public.orders o
     where o.buyer_id = v_uid and o.idempotency_key = v_idem
     limit 1;
    if found then
      select jsonb_build_object(
        'group_id', v_existing_group,
        'orders', coalesce(
          jsonb_agg(
            jsonb_build_object(
              'id', o.id,
              'stall_id', o.stall_id,
              'order_code', o.order_code,
              'access_token', o.access_token,
              'total', o.total
            ) order by o.created_at, o.id
          ),
          '[]'::jsonb
        )
      )
      into v_result
      from public.orders o
      where (v_existing_group is not null and o.group_id = v_existing_group)
         or (v_existing_group is null and o.buyer_id = v_uid and o.idempotency_key = v_idem);
      return v_result;
    end if;
  end if;

  -- Rate limit: maksimal 5 kelompok pesanan per pembeli per menit. Lock per
  -- pembeli agar dua request bersamaan tidak lolos bersamaan. Replay
  -- idempoten sudah kembali di atas dan tidak ikut dihitung.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));
  if (
    select count(distinct coalesce(o.group_id, o.id))
      from public.orders o
     where o.buyer_id = v_uid
       and o.created_at > now() - interval '1 minute'
  ) >= 5 then
    raise exception 'TERLALU_BANYAK_PERMINTAAN';
  end if;

  -- Pass 1: validasi bentuk baris dan gabungkan menu_id duplikat. Batas qty
  -- berlaku untuk total per menu, bukan hanya per baris.
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'ITEM_TIDAK_ADA';
    end if;

    v_menu_id := nullif(btrim(coalesce(v_item ->> 'menu_id', '')), '');
    if v_menu_id is null or length(v_menu_id) > 100 then
      raise exception 'ITEM_TIDAK_ADA';
    end if;

    if (v_item ->> 'qty') is null or (v_item ->> 'qty') !~ '^[0-9]{1,3}$' then
      raise exception 'QTY_TIDAK_VALID';
    end if;
    v_qty := (v_item ->> 'qty')::integer;
    if v_qty < 1 or v_qty > 20 then
      raise exception 'QTY_TIDAK_VALID';
    end if;

    v_note := nullif(btrim(coalesce(v_item ->> 'note', '')), '');
    if v_note is not null and length(v_note) > 200 then
      raise exception 'CATATAN_TERLALU_PANJANG';
    end if;

    v_pos := array_position(v_item_ids, v_menu_id);
    if v_pos is null then
      v_item_ids := v_item_ids || v_menu_id;
      v_item_qtys := v_item_qtys || v_qty;
      v_item_notes := v_item_notes || v_note;
    else
      if v_item_qtys[v_pos] + v_qty > 20 then
        raise exception 'QTY_TIDAK_VALID';
      end if;
      v_item_qtys[v_pos] := v_item_qtys[v_pos] + v_qty;
      if v_item_notes[v_pos] is null then
        v_item_notes[v_pos] := v_note;
      elsif v_note is not null and v_item_notes[v_pos] <> v_note then
        v_item_notes[v_pos] := left(v_item_notes[v_pos] || '; ' || v_note, 200);
      end if;
    end if;
  end loop;

  -- Pass 2: satu query untuk semua menu, bukan satu query per baris.
  select coalesce(
           jsonb_object_agg(m.id, jsonb_build_object(
             'stall', m.stall,
             'name', m.name,
             'price', m.price,
             'available', m.available
           )),
           '{}'::jsonb
         )
    into v_menu_map
    from public.menu_items m
   where m.id = any(v_item_ids);

  -- Kelompokkan per kantin; harga selalu dari menu_items.
  for v_pos in 1 .. array_length(v_item_ids, 1)
  loop
    v_menu := v_menu_map -> v_item_ids[v_pos];
    if v_menu is null then
      raise exception 'ITEM_TIDAK_ADA';
    end if;
    if not coalesce((v_menu ->> 'available')::boolean, false) then
      raise exception 'STOK_HABIS';
    end if;

    v_price := (v_menu ->> 'price')::bigint;
    if v_price is null or v_price < 0 then
      raise exception 'HARGA_TIDAK_VALID';
    end if;
    v_stall := v_menu ->> 'stall';

    v_line := jsonb_build_object(
      'itemId', v_item_ids[v_pos],
      'name', v_menu ->> 'name',
      'price', v_price,
      'qty', v_item_qtys[v_pos],
      'note', v_item_notes[v_pos],
      'stallId', v_stall
    );

    v_stall_pos := array_position(v_stalls, v_stall);
    if v_stall_pos is null then
      v_stalls := v_stalls || v_stall;
      v_totals := v_totals || (v_price * v_item_qtys[v_pos]);
      v_lines := v_lines || jsonb_build_array(v_line);
    else
      v_totals[v_stall_pos] := v_totals[v_stall_pos] + (v_price * v_item_qtys[v_pos]);
      v_lines[v_stall_pos] := v_lines[v_stall_pos] || jsonb_build_array(v_line);
    end if;
  end loop;

  -- Satu pesanan per kantin, semuanya dalam satu group_id.
  for v_stall_pos in 1 .. array_length(v_stalls, 1)
  loop
    if v_totals[v_stall_pos] > 2147483647 then
      raise exception 'TOTAL_TIDAK_VALID';
    end if;

    v_order_id := gen_random_uuid()::text;

    -- Kode acak bisa bentrok dengan transaksi lain; unique index order_code
    -- menjadi penjaga terakhir dan insert diulang dengan kode baru.
    for v_attempt in 1 .. 10
    loop
      v_code := 'SUKA-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));
      insert into public.orders (
        id, lines, stall_ids, status, payment_method, payment_status,
        table_number, total, history, buyer_id, stall_id, group_id,
        order_code, idempotency_key, note
      ) values (
        v_order_id,
        v_lines[v_stall_pos],
        array[v_stalls[v_stall_pos]],
        'MENUNGGU_PERSETUJUAN',
        v_method,
        'BELUM_LUNAS',
        p_table_number,
        v_totals[v_stall_pos]::integer,
        jsonb_build_array(jsonb_build_object(
          'status', 'MENUNGGU_PERSETUJUAN',
          'at', (extract(epoch from now()) * 1000)::bigint
        )),
        v_uid,
        v_stalls[v_stall_pos],
        v_group_id,
        v_code,
        case when v_first then v_idem else null end,
        v_order_note
      )
      on conflict (order_code) where order_code is not null do nothing;

      exit when found;
    end loop;

    if not found then
      raise exception 'KODE_PESANAN_GAGAL';
    end if;

    insert into public.order_events (order_id, actor, actor_role, action, status)
    values (v_order_id, v_uid, 'pembeli', 'create', 'MENUNGGU_PERSETUJUAN');

    v_order_ids := v_order_ids || v_order_id;
    v_first := false;
  end loop;

  select jsonb_build_object(
    'group_id', v_group_id,
    'orders', jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'stall_id', o.stall_id,
        'order_code', o.order_code,
        'access_token', o.access_token,
        'total', o.total
      ) order by o.created_at, o.id
    )
  )
  into v_result
  from public.orders o
  where o.id = any(v_order_ids);

  return v_result;
end;
$fn$;

-- ---------------------------------------------------------------------------
-- RPC: get_order_status
-- Akses publik memakai kode + token; tanpa keduanya tidak ada data terbuka.
-- ---------------------------------------------------------------------------

create or replace function public.get_order_status(p_code text, p_token uuid)
returns jsonb
language sql
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'id', o.id,
    'order_code', o.order_code,
    'stall_id', o.stall_id,
    'status', o.status,
    'payment_method', o.payment_method,
    'payment_status', o.payment_status,
    'total', o.total,
    'lines', o.lines,
    'table_number', o.table_number,
    'note', o.note,
    'cancellation_reason', o.cancellation_reason,
    'created_at', o.created_at,
    'events', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', e.id,
            'action', e.action,
            'status', e.status,
            'note', e.note,
            'actor_role', e.actor_role,
            'created_at', e.created_at
          ) order by e.created_at
        )
        from public.order_events e
        where e.order_id = o.id
      ),
      '[]'::jsonb
    )
  )
  from public.orders o
  where p_code is not null
    and p_token is not null
    and o.order_code = p_code
    and o.access_token = p_token
  limit 1;
$fn$;

-- ---------------------------------------------------------------------------
-- RPC: seller_update_order
-- Hanya penjual pemilik kantin yang boleh mengubah status pesanan.
-- ---------------------------------------------------------------------------

create or replace function public.seller_update_order(
  p_order_id text,
  p_action text,
  p_reason text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_order public.orders%rowtype;
  v_action text := lower(btrim(coalesce(p_action, '')));
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_next text;
  v_payment text;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if v_uid is null then
    raise exception 'TIDAK_TERAUTENTIKASI';
  end if;

  if v_reason is not null and length(v_reason) > 500 then
    raise exception 'ALASAN_TERLALU_PANJANG';
  end if;

  select * into v_profile from public.profiles where user_id = v_uid;
  if not found or v_profile.role <> 'penjual' then
    raise exception 'BUKAN_PENJUAL';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'PESANAN_TIDAK_ADA';
  end if;
  -- is distinct from: pesanan lama bisa punya stall_id null dan tidak boleh
  -- lolos hanya karena perbandingan null menghasilkan null.
  if v_profile.stall_id is null or v_order.stall_id is distinct from v_profile.stall_id then
    raise exception 'KANTIN_TIDAK_COCOK';
  end if;

  v_next := v_order.status;
  v_payment := v_order.payment_status;

  case v_action
    when 'terima' then
      if v_order.status <> 'MENUNGGU_PERSETUJUAN' then
        raise exception 'TRANSISI_TIDAK_VALID';
      end if;
      v_next := 'DITERIMA';
    when 'proses' then
      if v_order.status <> 'DITERIMA' then
        raise exception 'TRANSISI_TIDAK_VALID';
      end if;
      v_next := 'DIPROSES';
    when 'siap' then
      if v_order.status <> 'DIPROSES' then
        raise exception 'TRANSISI_TIDAK_VALID';
      end if;
      v_next := 'SIAP';
    when 'selesai' then
      if v_order.status <> 'SIAP' then
        raise exception 'TRANSISI_TIDAK_VALID';
      end if;
      v_next := 'SELESAI';
    when 'tolak', 'batal' then
      if v_order.status in ('SELESAI', 'DIBATALKAN') then
        raise exception 'TRANSISI_TIDAK_VALID';
      end if;
      -- Pesanan yang sudah lunas tidak boleh dibatalkan tanpa proses refund.
      if v_order.payment_status = 'LUNAS' then
        raise exception 'PESANAN_SUDAH_DIBAYAR';
      end if;
      -- Pembayaran digital yang masih berjalan bisa settle setelah dibatalkan;
      -- tolak dulu, atau tunggu notifikasi expire/failure dari Midtrans.
      if exists (
        select 1 from public.payments p
         where p.order_id = v_order.id and p.status = 'PENDING'
      ) then
        raise exception 'PESANAN_SEDANG_DIBAYAR';
      end if;
      if v_reason is null then
        raise exception 'ALASAN_WAJIB';
      end if;
      v_next := 'DIBATALKAN';
    when 'tunai_lunas' then
      if v_order.status = 'DIBATALKAN' then
        raise exception 'TRANSISI_TIDAK_VALID';
      end if;
      if v_order.payment_method is distinct from 'TUNAI' then
        raise exception 'BUKAN_PEMBAYARAN_TUNAI';
      end if;
      if v_order.payment_status = 'LUNAS' then
        return jsonb_build_object(
          'id', v_order.id,
          'order_code', v_order.order_code,
          'stall_id', v_order.stall_id,
          'status', v_order.status,
          'payment_status', v_order.payment_status,
          'action', v_action
        );
      end if;
      v_payment := 'LUNAS';
    else
      raise exception 'AKSI_TIDAK_VALID';
  end case;

  update public.orders
     set status = v_next,
         payment_status = v_payment,
         cancellation_reason = case when v_next = 'DIBATALKAN' then v_reason else cancellation_reason end,
         history = coalesce(history, '[]'::jsonb) || jsonb_build_array(
           jsonb_build_object('status', v_next, 'at', v_now)
           || case
                when v_reason is not null then jsonb_build_object('note', v_reason)
                else '{}'::jsonb
              end
         )
   where id = v_order.id;

  insert into public.order_events (order_id, actor, actor_role, action, status, note)
  values (v_order.id, v_uid, 'penjual', v_action, v_next, v_reason);

  return jsonb_build_object(
    'id', v_order.id,
    'order_code', v_order.order_code,
    'stall_id', v_order.stall_id,
    'status', v_next,
    'payment_status', v_payment,
    'action', v_action
  );
end;
$fn$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.order_events enable row level security;

-- Hapus policy terbuka dari versi awal.
drop policy if exists "orders_all" on public.orders;
drop policy if exists "ratings_insert" on public.ratings;
drop policy if exists "payments_read" on public.payments;

-- profiles: hanya baris sendiri.
drop policy if exists "profiles_read" on public.profiles;
create policy "profiles_read" on public.profiles
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- orders: pembeli pemilik atau penjual kantin terkait. Tidak ada policy
-- insert/update/delete; semua penulisan lewat RPC/service role.
-- Subquery profil tidak berkorelasi agar dievaluasi sekali (InitPlan), bukan
-- per baris orders.
drop policy if exists "orders_read" on public.orders;
create policy "orders_read" on public.orders
  for select to authenticated
  using (
    buyer_id = (select auth.uid())
    or stall_id = (
      select p.stall_id
      from public.profiles p
      where p.user_id = (select auth.uid())
        and p.role = 'penjual'
    )
  );

-- ratings: baca publik, tulis hanya untuk pesanan milik sendiri.
drop policy if exists "ratings_read" on public.ratings;
create policy "ratings_read" on public.ratings
  for select to anon, authenticated
  using (true);

drop policy if exists "ratings_insert" on public.ratings;
create policy "ratings_insert" on public.ratings
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.orders o
      where o.id = ratings.order_id
        and o.buyer_id = (select auth.uid())
        and o.stall_id = ratings.stall_id
    )
  );

-- payments: baca untuk pembeli pemilik / penjual kantin terkait, tulis hanya
-- service role (webhook Midtrans).
drop policy if exists "payments_read" on public.payments;
create policy "payments_read" on public.payments
  for select to authenticated
  using (
    exists (
      select 1
      from public.orders o
      where o.id = payments.order_id
        and (
          o.buyer_id = (select auth.uid())
          or o.stall_id = (
            select p.stall_id
            from public.profiles p
            where p.user_id = (select auth.uid())
              and p.role = 'penjual'
          )
        )
    )
  );

-- order_events: baca untuk pembeli pemilik / penjual kantin terkait.
drop policy if exists "order_events_read" on public.order_events;
create policy "order_events_read" on public.order_events
  for select to authenticated
  using (
    exists (
      select 1
      from public.orders o
      where o.id = order_events.order_id
        and (
          o.buyer_id = (select auth.uid())
          or o.stall_id = (
            select p.stall_id
            from public.profiles p
            where p.user_id = (select auth.uid())
              and p.role = 'penjual'
          )
        )
    )
  );

-- menu_items: penjual hanya boleh mengubah menu kantinnya sendiri.
drop policy if exists "menu_items_seller_update" on public.menu_items;
create policy "menu_items_seller_update" on public.menu_items
  for update to authenticated
  using (
    stall = (
      select p.stall_id
      from public.profiles p
      where p.user_id = (select auth.uid())
        and p.role = 'penjual'
    )
  )
  with check (
    stall = (
      select p.stall_id
      from public.profiles p
      where p.user_id = (select auth.uid())
        and p.role = 'penjual'
    )
  );

-- ---------------------------------------------------------------------------
-- Hak akses tabel
-- ---------------------------------------------------------------------------

-- Prinsip: cabut hak bawaan Supabase lalu beri minimum yang dipakai klien.
-- RLS tetap membatasi baris yang bisa dibaca/diubah.
-- stalls/menu_items: katalog publik; penjual boleh update menu kantinnya.
revoke all on public.stalls from anon, authenticated;
grant select on public.stalls to anon, authenticated;

revoke all on public.menu_items from anon, authenticated;
grant select on public.menu_items to anon, authenticated;
grant update on public.menu_items to authenticated;

-- profiles: klien hanya boleh membaca barisnya sendiri dan mengubah nama
-- tampilan; role/stall_id hanya bisa diubah operator lewat service role.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

-- orders: klien hanya membaca (dibatasi RLS); penulisan lewat RPC.
-- access_token tidak dicabut per kolom: klien pembeli memakai select('*') untuk
-- menyimpan struk {code, token}. RLS sudah membatasi baris ke pembeli pemilik
-- atau penjual kantin terkait, dan grant kolom tidak bisa berbeda per baris.
revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;

-- payments: klien hanya membaca; webhook memakai service role.
revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;

-- Satu baris payment PENDING aktif per pesanan: mencegah dua transaksi Midtrans
-- dibuat bersamaan untuk pesanan yang sama. Baris lama yang dobel ditandai
-- SUPERSEDED dulu agar index bisa dibuat.
update public.payments p
   set status = 'SUPERSEDED', updated_at = now()
 where p.status = 'PENDING'
   and exists (
     select 1 from public.payments q
      where q.order_id = p.order_id
        and q.status = 'PENDING'
        and (q.created_at, q.id) > (p.created_at, p.id)
   );
create unique index if not exists payments_pending_order_idx
  on public.payments (order_id) where status = 'PENDING';

-- prepare_payment: get-or-create atomik satu baris payment PENDING per pesanan.
-- Hanya untuk service role (dipanggil Edge Function midtrans-create), bukan klien.
-- Lock per pesanan membuat dua request bersamaan memakai baris payment yang sama.
create or replace function public.prepare_payment(
  p_order_id text,
  p_method text,
  p_gross_amount integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended('payment:' || p_order_id, 0));

  -- Kunci baris: bersaing dengan seller_update_order (batal) dan webhook.
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'PESANAN_TIDAK_ADA';
  end if;
  if v_order.payment_status = 'LUNAS' then
    raise exception 'SUDAH_LUNAS';
  end if;
  if v_order.status = 'DIBATALKAN' then
    raise exception 'PESANAN_DIBATALKAN';
  end if;
  if v_order.payment_method = 'TUNAI' then
    raise exception 'BUKAN_PEMBAYARAN_DIGITAL';
  end if;
  if p_gross_amount is null or p_gross_amount < 1 then
    raise exception 'NOMINAL_TIDAK_VALID';
  end if;
  -- Nominal tidak boleh dipercaya dari pemanggil, walau saat ini hanya Edge
  -- Function yang memanggil.
  if p_gross_amount <> v_order.total then
    raise exception 'NOMINAL_TIDAK_COCOK';
  end if;

  select * into v_payment
    from public.payments
   where order_id = p_order_id and status = 'PENDING'
   order by created_at desc, id desc
   limit 1;

  if found then
    -- Token lama dipakai ulang: Midtrans menolak order_id yang sama untuk
    -- transaksi baru, jadi retry harus mengembalikan transaksi yang sudah ada.
    if v_payment.snap_token is null then
      update public.payments
         set method = p_method,
             gross_amount = p_gross_amount,
             updated_at = now()
       where id = v_payment.id
      returning * into v_payment;
    end if;
  else
    insert into public.payments (order_id, provider, method, gross_amount, status)
    values (p_order_id, 'midtrans', p_method, p_gross_amount, 'PENDING')
    returning * into v_payment;
  end if;

  return jsonb_build_object(
    'id', v_payment.id,
    'status', v_payment.status,
    'gross_amount', v_payment.gross_amount,
    'snap_token', v_payment.snap_token,
    'redirect_url', v_payment.redirect_url
  );
end;
$fn$;

-- ---------------------------------------------------------------------------
-- Integritas data tambahan
-- NOT VALID: baris lama tetap bisa dimigrasikan, baris baru tetap diperiksa.
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payments_order_id_fkey' and conrelid = 'public.payments'::regclass) then
    alter table public.payments add constraint payments_order_id_fkey
      foreign key (order_id) references public.orders(id) on delete cascade not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ratings_order_id_fkey' and conrelid = 'public.ratings'::regclass) then
    alter table public.ratings add constraint ratings_order_id_fkey
      foreign key (order_id) references public.orders(id) on delete cascade not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ratings_stall_id_fkey' and conrelid = 'public.ratings'::regclass) then
    alter table public.ratings add constraint ratings_stall_id_fkey
      foreign key (stall_id) references public.stalls(id) on delete cascade not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_total_nonnegative' and conrelid = 'public.orders'::regclass) then
    alter table public.orders add constraint orders_total_nonnegative check (total >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_status_valid' and conrelid = 'public.orders'::regclass) then
    alter table public.orders add constraint orders_status_valid check (status in ('MENUNGGU_PERSETUJUAN', 'DITERIMA', 'DIPROSES', 'SIAP', 'SELESAI', 'DIBATALKAN')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'payments_gross_amount_nonnegative' and conrelid = 'public.payments'::regclass) then
    alter table public.payments add constraint payments_gross_amount_nonnegative check (gross_amount >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'payments_status_valid' and conrelid = 'public.payments'::regclass) then
    alter table public.payments add constraint payments_status_valid check (status in ('PENDING', 'PAID', 'FAILED', 'REFUNDED', 'PARTIAL_REFUND', 'SUPERSEDED')) not valid;
  end if;
end $$;

-- Satu rating per pesanan per kantin. Dedupe dulu (simpan id terbaru) agar
-- index unik bisa dibuat di database lama.
delete from public.ratings r
using public.ratings d
where r.order_id = d.order_id
  and r.stall_id = d.stall_id
  and r.id < d.id;
create unique index if not exists ratings_order_stall_unique_idx
  on public.ratings (order_id, stall_id);

-- Pesanan baru dari RPC selalu menunggu persetujuan kantin; default lama
-- ('DITERIMA') menyesatkan bila ada insert service role tanpa status eksplisit.
alter table public.orders alter column status set default 'MENUNGGU_PERSETUJUAN';

-- order_events: klien hanya membaca; RPC/service role yang menulis.
revoke all on public.order_events from anon, authenticated;
grant select on public.order_events to authenticated;

-- ratings: baca publik, insert hanya lewat policy di atas.
revoke all on public.ratings from anon, authenticated;
grant select on public.ratings to anon, authenticated;
grant insert on public.ratings to authenticated;
revoke all on sequence public.ratings_id_seq from anon, authenticated;
grant usage on sequence public.ratings_id_seq to authenticated;

-- ---------------------------------------------------------------------------
-- Hak akses fungsi
-- ---------------------------------------------------------------------------

revoke all on function public.handle_new_user() from public, anon, authenticated;

revoke all on function public.create_orders(jsonb, integer, text, text, text) from public;
revoke all on function public.create_orders(jsonb, integer, text, text, text) from anon;
grant execute on function public.create_orders(jsonb, integer, text, text, text) to authenticated;

revoke all on function public.get_order_status(text, uuid) from public;
grant execute on function public.get_order_status(text, uuid) to anon, authenticated;

revoke all on function public.seller_update_order(text, text, text) from public;
revoke all on function public.seller_update_order(text, text, text) from anon;
grant execute on function public.seller_update_order(text, text, text) to authenticated;

revoke all on function public.prepare_payment(text, text, integer) from public, anon, authenticated;
grant execute on function public.prepare_payment(text, text, integer) to service_role;

-- Realtime juga untuk riwayat pesanan (dipakai dashboard penjual).
do $$
begin
  if exists (
    select 1 from pg_publication
    where pubname = 'supabase_realtime' and not puballtables
  ) and not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'order_events'
  ) then
    alter publication supabase_realtime add table public.order_events;
  end if;
end $$;

-- Katalog dan profil juga realtime: dashboard admin mengubahnya dan aplikasi
-- pembeli/penjual harus melihat perubahan tanpa reload.
do $$
begin
  if exists (
    select 1 from pg_publication
    where pubname = 'supabase_realtime' and not puballtables
  ) then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stalls') then
      alter publication supabase_realtime add table public.stalls;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'menu_items') then
      alter publication supabase_realtime add table public.menu_items;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles') then
      alter publication supabase_realtime add table public.profiles;
    end if;
  end if;
end $$;
