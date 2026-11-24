alter table public.canteens
  add column if not exists rating_average numeric(3, 2) not null default 0,
  add column if not exists rating_count integer not null default 0;

alter table public.products
  add column if not exists rating_average numeric(3, 2) not null default 0,
  add column if not exists rating_count integer not null default 0;

alter table public.canteens
  alter column description set default '';

alter table public.products
  alter column description set default '';

update public.canteens
set image = '/brand/image-placeholder.svg'
where image in ('/menu/nasi-goreng.webp', '/menu/Nasi_goreng.webp');

update public.products
set image = '/brand/image-placeholder.svg'
where image in ('/menu/nasi-goreng.webp', '/menu/Nasi_goreng.webp');

do $$
declare
  function_definition text;
begin
  function_definition := pg_get_functiondef(
    'public.review_owner(uuid, boolean)'::regprocedure
  );
  function_definition := replace(
    function_definition,
    '/menu/nasi-goreng.webp',
    '/brand/image-placeholder.svg'
  );
  execute function_definition;
end;
$$;

alter table public.canteens
  alter column image set default '/brand/image-placeholder.svg';

alter table public.products
  alter column image set default '/brand/image-placeholder.svg';

create table if not exists public.canteen_ratings (
  id uuid primary key default gen_random_uuid(),
  canteen_id uuid not null references public.canteens (id) on delete cascade,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  created_at timestamptz not null default now()
);

create table if not exists public.product_ratings (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  unique (order_id, product_id)
);

create table if not exists public.customer_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('Kritik', 'Saran')),
  message text not null check (length(trim(message)) between 5 and 2000),
  status text not null default 'Baru'
    check (status in ('Baru', 'Ditinjau', 'Selesai')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists canteen_ratings_canteen_id_idx
  on public.canteen_ratings (canteen_id);
create index if not exists product_ratings_product_id_idx
  on public.product_ratings (product_id);
create index if not exists customer_feedback_created_at_idx
  on public.customer_feedback (created_at desc);
create index if not exists customer_feedback_user_id_idx
  on public.customer_feedback (user_id);

revoke insert, update on public.canteens from authenticated;
grant insert (owner_id, name, description, location, image, status, hours)
  on public.canteens to authenticated;
grant update (name, description, location, image, status, hours, qris_image)
  on public.canteens to authenticated;

revoke insert, update on public.products from authenticated;
grant insert (id, canteen_id, name, description, category, price, image, available)
  on public.products to authenticated;
grant update (name, description, category, price, image, available)
  on public.products to authenticated;

create or replace function public.update_canteen_rating_summary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  average_rating numeric(3, 2);
  total_ratings integer;
begin
  select round(avg(rating)::numeric, 2), count(*)::integer
    into average_rating, total_ratings
    from public.canteen_ratings
    where canteen_id = new.canteen_id;

  update public.canteens
  set rating_average = average_rating, rating_count = total_ratings
  where id = new.canteen_id;
  return new;
end;
$$;

create or replace function public.update_product_rating_summary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  average_rating numeric(3, 2);
  total_ratings integer;
begin
  select round(avg(rating)::numeric, 2), count(*)::integer
    into average_rating, total_ratings
    from public.product_ratings
    where product_id = new.product_id;

  update public.products
  set rating_average = average_rating, rating_count = total_ratings
  where id = new.product_id;
  return new;
end;
$$;

drop trigger if exists update_canteen_rating_summary
  on public.canteen_ratings;
create trigger update_canteen_rating_summary
  after insert on public.canteen_ratings
  for each row execute function public.update_canteen_rating_summary();

drop trigger if exists update_product_rating_summary
  on public.product_ratings;
create trigger update_product_rating_summary
  after insert on public.product_ratings
  for each row execute function public.update_product_rating_summary();

create or replace function public.cancel_customer_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'student' and status = 'Aktif'
  ) then
    raise exception 'Hanya pelanggan aktif yang dapat membatalkan pesanan.';
  end if;

  update public.orders
  set status = 'Dibatalkan', updated_at = now()
  where id = p_order_id
    and user_id = auth.uid()
    and status = 'Menunggu';

  if not found then
    raise exception 'Pesanan tidak ditemukan atau sudah tidak dapat dibatalkan.';
  end if;
end;
$$;

create or replace function public.submit_order_ratings(
  p_order_id uuid,
  p_canteen_rating integer,
  p_product_ratings jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_order public.orders%rowtype;
  rating_entry jsonb;
  selected_product_id uuid;
  expected_products integer;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'student' and status = 'Aktif'
  ) then
    raise exception 'Hanya pelanggan aktif yang dapat memberi rating.';
  end if;

  if p_canteen_rating is null or p_canteen_rating not between 1 and 5 then
    raise exception 'Rating kantin harus antara 1 dan 5.';
  end if;

  select * into selected_order
  from public.orders
  where id = p_order_id and user_id = auth.uid() and status = 'Selesai'
  for share;

  if not found then
    raise exception 'Rating hanya dapat diberikan pada pesanan selesai milik Anda.';
  end if;

  select count(distinct product_id) into expected_products
  from public.order_items
  where order_id = p_order_id and product_id is not null;

  if p_product_ratings is null
    or jsonb_typeof(p_product_ratings) <> 'array' then
    raise exception 'Data rating produk tidak valid.';
  end if;
  if jsonb_array_length(p_product_ratings) <> expected_products then
    raise exception 'Berikan rating untuk setiap produk pada pesanan.';
  end if;

  insert into public.canteen_ratings (canteen_id, order_id, user_id, rating)
  values (
    selected_order.canteen_id,
    p_order_id,
    auth.uid(),
    p_canteen_rating
  );

  for rating_entry in
    select value from jsonb_array_elements(p_product_ratings)
  loop
    selected_product_id := (rating_entry ->> 'productId')::uuid;
    if rating_entry ->> 'rating' is null
      or (rating_entry ->> 'rating')::integer not between 1 and 5
      or not exists (
        select 1
        from public.order_items
        where order_id = p_order_id
          and product_id = selected_product_id
      ) then
      raise exception 'Rating produk pada pesanan tidak valid.';
    end if;

    insert into public.product_ratings (
      product_id, order_id, user_id, rating
    )
    values (
      selected_product_id,
      p_order_id,
      auth.uid(),
      (rating_entry ->> 'rating')::integer
    );
  end loop;
end;
$$;

alter table public.canteen_ratings enable row level security;
alter table public.product_ratings enable row level security;
alter table public.customer_feedback enable row level security;

drop policy if exists "Customers and admins read canteen ratings"
  on public.canteen_ratings;
create policy "Customers and admins read canteen ratings"
  on public.canteen_ratings for select
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Customers and admins read product ratings"
  on public.product_ratings;
create policy "Customers and admins read product ratings"
  on public.product_ratings for select
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Customers create feedback"
  on public.customer_feedback;
create policy "Customers create feedback"
  on public.customer_feedback for insert
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid())
        and role = 'student' and status = 'Aktif'
    )
  );

drop policy if exists "Customers and admins read feedback"
  on public.customer_feedback;
create policy "Customers and admins read feedback"
  on public.customer_feedback for select
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Admins manage feedback"
  on public.customer_feedback;
create policy "Admins manage feedback"
  on public.customer_feedback for update
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

grant select on public.canteen_ratings, public.product_ratings to authenticated;
grant select, insert on public.customer_feedback to authenticated;
grant update on public.customer_feedback to authenticated;
grant execute on function public.cancel_customer_order(uuid) to authenticated;
grant execute on function public.submit_order_ratings(uuid, integer, jsonb)
  to authenticated;

revoke execute on function public.cancel_customer_order(uuid)
  from public, anon;
revoke execute on function public.submit_order_ratings(uuid, integer, jsonb)
  from public, anon;
revoke execute on function public.update_canteen_rating_summary()
  from public, anon, authenticated;
revoke execute on function public.update_product_rating_summary()
  from public, anon, authenticated;

do $$
declare
  table_name text;
begin
  if not exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    raise exception 'Publication supabase_realtime tidak ditemukan.';
  end if;

  foreach table_name in array array[
    'profiles', 'owner_applications', 'canteens', 'products', 'orders',
    'order_items', 'canteen_ratings', 'product_ratings', 'customer_feedback'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format(
        'alter publication supabase_realtime add table public.%I',
        table_name
      );
    end if;
  end loop;
end;
$$;
