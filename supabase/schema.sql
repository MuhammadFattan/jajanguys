-- Baseline schema only. Apply migrations in timestamp order; see README.md.
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 100),
  username text not null unique check (username ~ '^[a-z0-9._-]{3,30}$'),
  phone text not null default '',
  role text not null default 'student'
    check (role in ('student', 'owner', 'admin')),
  status text not null default 'Aktif'
    check (status in ('Aktif', 'Nonaktif', 'Menunggu Verifikasi', 'Ditolak')),
  created_at timestamptz not null default now()
);

create table public.canteens (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  description text not null default '',
  location text not null check (length(trim(location)) between 2 and 180),
  image text not null default '/brand/image-placeholder.svg',
  status text not null default 'Tutup' check (status in ('Buka', 'Tutup')),
  hours text not null default '',
  created_at timestamptz not null default now()
);

create table public.owner_applications (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  products_list text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  canteen_id uuid not null references public.canteens (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 70),
  description text not null default '',
  category text not null check (category in ('makanan', 'minuman', 'lainnya')),
  price integer not null check (price between 500 and 500000),
  image text not null default '/brand/image-placeholder.svg',
  available boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  canteen_id uuid not null references public.canteens (id),
  customer_name text not null check (length(trim(customer_name)) between 2 and 100),
  phone text not null check (length(trim(phone)) between 8 and 30),
  note text not null default '',
  fulfillment_method text not null default 'pickup'
    check (fulfillment_method = 'pickup'),
  status text not null default 'Menunggu'
    check (status in ('Menunggu', 'Diproses', 'Siap Diambil', 'Selesai', 'Dibatalkan')),
  total integer not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 99),
  subtotal integer not null check (subtotal >= 0)
);

create index products_canteen_id_idx on public.products (canteen_id);
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_canteen_created_idx on public.orders (canteen_id, created_at desc);
create index order_items_order_id_idx on public.order_items (order_id);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid()) and role = 'admin' and status = 'Aktif'
  );
$$;

create or replace function public.is_active_owner(p_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = p_owner_id and role = 'owner' and status = 'Aktif'
  );
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := new.raw_user_meta_data;
  account_role text := 'student';
  account_status text := 'Aktif';
  canteen_id uuid;
  account_name text;
  account_username text;
begin
  if metadata ->> 'role' = 'owner' then
    if coalesce(trim(metadata ->> 'canteen_name'), '') = ''
      or coalesce(trim(metadata ->> 'location'), '') = ''
      or coalesce(trim(metadata ->> 'products_list'), '') = ''
      or length(trim(metadata ->> 'products_list')) > 2000 then
      raise exception 'Data pengajuan pemilik belum lengkap.';
    end if;
    account_role := 'owner';
    account_status := 'Menunggu Verifikasi';
  end if;

  -- Pastikan nama memenuhi batasan tabel walaupun akun dibuat dari Dashboard Auth.
  account_name := coalesce(
    nullif(trim(metadata ->> 'name'), ''),
    nullif(trim(split_part(coalesce(new.email, ''), '@', 1)), ''),
    'Pengguna'
  );

  if length(account_name) not between 2 and 100 then
    account_name := 'Pengguna';
  end if;

  -- Akun yang dibuat langsung dari Dashboard biasanya tidak memiliki metadata username.
  -- Berikan username cadangan yang memenuhi pola dan berdasarkan UUID pengguna.
  account_username := lower(trim(coalesce(metadata ->> 'username', '')));

  if account_username !~ '^[a-z0-9._-]{3,30}$' then
    account_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 12);
  end if;

  insert into public.profiles (id, name, username, phone, role, status)
  values (
    new.id,
    account_name,
    account_username,
    coalesce(trim(metadata ->> 'phone'), ''),
    account_role,
    account_status
  );

  if account_role = 'owner' then
    insert into public.canteens (owner_id, name, description, location)
    values (
      new.id,
      trim(metadata ->> 'canteen_name'),
      coalesce(trim(metadata ->> 'description'), ''),
      trim(metadata ->> 'location')
    )
    returning id into canteen_id;

    insert into public.owner_applications (owner_id, products_list)
    values (new.id, trim(metadata ->> 'products_list'));
  end if;

  return new;
end;
$$;

-- Hapus trigger lama jika schema pernah dijalankan sebelumnya.
drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.place_order(
  p_items jsonb,
  p_customer_name text,
  p_phone text,
  p_note text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_id uuid := auth.uid();
  item jsonb;
  selected_product public.products%rowtype;
  selected_canteen_id uuid;
  order_id uuid;
  order_total integer := 0;
  item_quantity integer;
begin
  if user_id is null or not exists (
    select 1 from public.profiles
    where id = user_id and role = 'student' and status = 'Aktif'
  ) then
    raise exception 'Masuk dengan akun pembeli yang aktif untuk memesan.';
  end if;

  if jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) < 1
    or jsonb_array_length(p_items) > 30 then
    raise exception 'Keranjang pesanan tidak valid.';
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    item_quantity := (item ->> 'quantity')::integer;
    if item_quantity < 1 or item_quantity > 99 then
      raise exception 'Jumlah produk tidak valid.';
    end if;

    select product.*
      into selected_product
      from public.products as product
      join public.canteens as canteen on canteen.id = product.canteen_id
      join public.profiles as owner on owner.id = canteen.owner_id
      where product.id = (item ->> 'productId')::uuid
        and product.available
        and canteen.status = 'Buka'
        and owner.status = 'Aktif'
      for share of product, canteen, owner;

    if not found then
      raise exception 'Salah satu produk sudah tidak tersedia.';
    end if;

    if selected_canteen_id is null then
      selected_canteen_id := selected_product.canteen_id;
    elsif selected_canteen_id <> selected_product.canteen_id then
      raise exception 'Satu pesanan hanya dapat berisi produk dari satu kantin.';
    end if;

      order_total := order_total + (selected_product.price * item_quantity);
  end loop;

  if coalesce(length(trim(p_customer_name)), 0) not between 2 and 100
    or coalesce(length(trim(p_phone)), 0) not between 8 and 30 then
    raise exception 'Nama atau nomor telepon pemesan tidak valid.';
  end if;

  insert into public.orders (
    user_id, canteen_id, customer_name, phone, note, total
  )
  values (
    user_id, selected_canteen_id, trim(p_customer_name), trim(p_phone),
    left(coalesce(p_note, ''), 240), order_total
  )
  returning id into order_id;

  for item in select value from jsonb_array_elements(p_items)
  loop
    item_quantity := (item ->> 'quantity')::integer;
    select * into selected_product
      from public.products
      where id = (item ->> 'productId')::uuid;

    insert into public.order_items (
      order_id, product_id, product_name, unit_price, quantity, subtotal
    )
    values (
      order_id, selected_product.id, selected_product.name,
      selected_product.price, item_quantity,
      selected_product.price * item_quantity
    );
  end loop;

  return order_id;
end;
$$;

create or replace function public.transition_order(p_order_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
  order_canteen_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  select status, canteen_id into current_status, order_canteen_id
    from public.orders where id = p_order_id for update;

  if not found then
    raise exception 'Pesanan tidak ditemukan.';
  end if;

  if not public.is_admin() and not exists (
    select 1 from public.canteens
    where id = order_canteen_id and owner_id = auth.uid()
  ) then
    raise exception 'Tidak memiliki akses untuk mengubah pesanan ini.';
  end if;

  if not (
    (current_status = 'Menunggu' and p_status in ('Diproses', 'Dibatalkan'))
    or (current_status = 'Diproses' and p_status in ('Siap Diambil', 'Dibatalkan'))
    or (current_status = 'Siap Diambil' and p_status in ('Selesai', 'Dibatalkan'))
  ) then
    raise exception 'Perubahan status pesanan tidak valid.';
  end if;

  update public.orders
    set status = p_status, updated_at = now()
    where id = p_order_id;
end;
$$;

create or replace function public.review_owner(p_owner_id uuid, p_approved boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat memverifikasi pemilik.';
  end if;

  update public.profiles
    set status = case when p_approved then 'Aktif' else 'Ditolak' end
    where id = p_owner_id and role = 'owner'
      and status = 'Menunggu Verifikasi';

  if not found then
    raise exception 'Pengajuan pemilik tidak ditemukan atau sudah diputuskan.';
  end if;

  update public.canteens
    set status = case when p_approved then 'Buka' else 'Tutup' end
    where owner_id = p_owner_id;

  update public.owner_applications
    set reviewed_at = now()
    where owner_id = p_owner_id;

  if p_approved then
    insert into public.products (
      canteen_id, name, description, category, price, image, available
    )
    select
      canteen.id,
      trim(parsed.parts[1]),
      'Menu yang diajukan saat pendaftaran usaha.',
      'makanan',
      regexp_replace(parsed.parts[2], '[^0-9]', '', 'g')::numeric,
      '/brand/image-placeholder.svg',
      true
    from public.owner_applications as application
    join public.canteens as canteen on canteen.owner_id = application.owner_id
    cross join lateral (
      select regexp_match(
        line,
        '^\s*(.+?)\s*[-–—]\s*([0-9][0-9.]*)\s*$'
      ) as parts
      from regexp_split_to_table(application.products_list, E'\n') as line
    ) as parsed
    where application.owner_id = p_owner_id
      and parsed.parts is not null
      and length(trim(parsed.parts[1])) between 2 and 70
      and regexp_replace(parsed.parts[2], '[^0-9]', '', 'g')::numeric
        between 500 and 500000;
  end if;
end;
$$;

create or replace function public.update_owner_details(
  p_owner_id uuid,
  p_name text,
  p_username text,
  p_phone text,
  p_canteen_name text,
  p_location text,
  p_description text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengubah data pemilik.';
  end if;

  update public.profiles
    set name = trim(p_name),
        username = lower(trim(p_username)),
        phone = trim(p_phone)
    where id = p_owner_id and role = 'owner';

  if not found then
    raise exception 'Akun pemilik tidak ditemukan.';
  end if;

  update public.canteens
    set name = trim(p_canteen_name),
        location = trim(p_location),
        description = trim(p_description)
    where owner_id = p_owner_id;

  if not found then
    raise exception 'Kantin pemilik tidak ditemukan.';
  end if;
end;
$$;

alter table public.profiles enable row level security;
alter table public.canteens enable row level security;
alter table public.owner_applications enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "profiles are visible to their owner and admins"
  on public.profiles for select
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "admins manage profiles"
  on public.profiles for update
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "approved canteens are public"
  on public.canteens for select
  using (
    owner_id = (select auth.uid())
    or (select public.is_admin())
    or (
      status in ('Buka', 'Tutup')
      and (select public.is_active_owner(owner_id))
    )
  );
create policy "owners and admins manage canteens"
  on public.canteens for all
  using (
    owner_id = (select auth.uid())
    or (select public.is_admin())
  )
  with check (
    owner_id = (select auth.uid())
    or (select public.is_admin())
  );

create policy "applications are visible to applicant and admins"
  on public.owner_applications for select
  using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy "admins update applications"
  on public.owner_applications for update
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "available products are public"
  on public.products for select
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.canteens
      where id = canteen_id
        and (
          owner_id = (select auth.uid())
          or (
            status in ('Buka', 'Tutup')
            and (select public.is_active_owner(owner_id))
          )
        )
    )
  );
create policy "owners manage their products"
  on public.products for all
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.canteens
      where id = canteen_id and owner_id = (select auth.uid())
    )
  )
  with check (
    (select public.is_admin())
    or exists (
      select 1 from public.canteens
      where id = canteen_id and owner_id = (select auth.uid())
    )
  );

create policy "customers owners and admins read orders"
  on public.orders for select
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1 from public.canteens
      where id = canteen_id and owner_id = (select auth.uid())
    )
  );

create policy "visible orders include their line items"
  on public.order_items for select
  using (
    exists (
      select 1 from public.orders
      where id = order_id
        and (
          user_id = (select auth.uid())
          or (select public.is_admin())
          or exists (
            select 1 from public.canteens
            where id = canteen_id and owner_id = (select auth.uid())
          )
        )
    )
  );

grant usage on schema public to anon, authenticated;
grant select on public.canteens, public.products to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.canteens, public.products to authenticated;
grant select on public.owner_applications, public.orders, public.order_items to authenticated;
grant update on public.owner_applications to authenticated;
grant execute on function public.place_order(jsonb, text, text, text) to authenticated;
grant execute on function public.transition_order(uuid, text) to authenticated;
grant execute on function public.review_owner(uuid, boolean) to authenticated;
grant execute on function public.update_owner_details(uuid, text, text, text, text, text, text) to authenticated;
grant execute on function public.is_active_owner(uuid) to anon, authenticated;

revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;
revoke execute on function public.place_order(jsonb, text, text, text) from public, anon;
revoke execute on function public.transition_order(uuid, text) from public, anon;
revoke execute on function public.review_owner(uuid, boolean) from public, anon;
revoke execute on function public.update_owner_details(uuid, text, text, text, text, text, text) from public, anon;