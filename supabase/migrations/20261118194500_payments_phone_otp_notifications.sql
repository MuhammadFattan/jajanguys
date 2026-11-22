alter table public.canteens
  add column if not exists qris_image text not null default '';

alter table public.orders
  add column if not exists payment_method text not null default 'cash'
    check (payment_method in ('cash', 'qris')),
  add column if not exists payment_status text not null default 'Bayar di Tempat'
    check (payment_status in ('Bayar di Tempat', 'Menunggu Pembayaran', 'Menunggu Verifikasi', 'Terverifikasi')),
  add column if not exists payment_proof_path text;

create table if not exists public.phone_verifications (
  phone text primary key,
  email text not null,
  verified_at timestamptz not null
);
alter table public.phone_verifications enable row level security;

create or replace function public.require_verified_signup_phone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  verified_phone text;
begin
  verified_phone := regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    '[^0-9+]', '', 'g'
  );
  if verified_phone = '' then
    raise exception 'Nomor telepon harus diverifikasi dengan OTP sebelum mendaftar.';
  end if;

  if not exists (
    select 1
    from public.phone_verifications
    where phone = verified_phone
      and email = lower(coalesce(new.email, ''))
      and verified_at > now() - interval '10 minutes'
  ) then
    raise exception 'Nomor telepon harus diverifikasi dengan OTP sebelum mendaftar.';
  end if;

  delete from public.phone_verifications where phone = verified_phone;
  return new;
end;
$$;

drop trigger if exists require_verified_signup_phone on auth.users;
create trigger require_verified_signup_phone
  before insert on auth.users
  for each row execute function public.require_verified_signup_phone();

drop function if exists public.place_order(jsonb, text, text, text);
create function public.place_order(
  p_items jsonb,
  p_customer_name text,
  p_phone text,
  p_note text default '',
  p_payment_method text default 'cash'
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

  if p_payment_method not in ('cash', 'qris') then
    raise exception 'Metode pembayaran tidak valid.';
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

  if p_payment_method = 'qris' and not exists (
    select 1 from public.canteens
    where id = selected_canteen_id and qris_image <> ''
  ) then
    raise exception 'Kantin ini belum menyediakan pembayaran QRIS.';
  end if;

  if coalesce(length(trim(p_customer_name)), 0) not between 2 and 100
    or coalesce(length(trim(p_phone)), 0) not between 8 and 30 then
    raise exception 'Nama atau nomor telepon pemesan tidak valid.';
  end if;

  insert into public.orders (
    user_id, canteen_id, customer_name, phone, note, total,
    payment_method, payment_status
  )
  values (
    user_id, selected_canteen_id, trim(p_customer_name), trim(p_phone),
    left(coalesce(p_note, ''), 240), order_total, p_payment_method,
    case when p_payment_method = 'qris'
      then 'Menunggu Pembayaran' else 'Bayar di Tempat' end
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

create or replace function public.submit_payment_proof(
  p_order_id uuid,
  p_path text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_record public.orders%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  select * into order_record
  from public.orders
  where id = p_order_id and user_id = auth.uid()
  for update;
  if not found then
    raise exception 'Pesanan tidak ditemukan.';
  end if;
  if order_record.payment_method <> 'qris'
    or order_record.status <> 'Menunggu' then
    raise exception 'Bukti pembayaran tidak dapat dikirim untuk pesanan ini.';
  end if;
  if p_path not like auth.uid()::text || '/' || p_order_id::text || '.%'
    or not exists (
      select 1 from storage.objects
      where bucket_id = 'payment-proofs' and name = p_path
    ) then
    raise exception 'Berkas bukti pembayaran tidak valid.';
  end if;

  update public.orders
    set payment_proof_path = p_path,
        payment_status = 'Menunggu Verifikasi',
        updated_at = now()
    where id = p_order_id;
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
  order_payment_method text;
  order_payment_proof text;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  select status, canteen_id, payment_method, payment_proof_path
    into current_status, order_canteen_id, order_payment_method, order_payment_proof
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

  if current_status = 'Menunggu' and p_status = 'Diproses'
    and order_payment_method = 'qris'
    and order_payment_proof is null then
    raise exception 'Pembeli harus mengunggah bukti pembayaran QRIS terlebih dahulu.';
  end if;

  if not (
    (current_status = 'Menunggu' and p_status in ('Diproses', 'Dibatalkan'))
    or (current_status = 'Diproses' and p_status in ('Siap Diambil', 'Dibatalkan'))
    or (current_status = 'Siap Diambil' and p_status in ('Selesai', 'Dibatalkan'))
  ) then
    raise exception 'Perubahan status pesanan tidak valid.';
  end if;

  update public.orders
    set status = p_status,
        payment_status = case
          when p_status = 'Diproses' and order_payment_method = 'qris'
            then 'Terverifikasi'
          else payment_status
        end,
        updated_at = now()
    where id = p_order_id;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('canteen-qris', 'canteen-qris', true, 5242880, array['image/png', 'image/jpeg', 'image/webp']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read canteen QRIS" on storage.objects;
create policy "Public can read canteen QRIS"
  on storage.objects for select
  using (bucket_id = 'canteen-qris');

drop policy if exists "Owners manage their canteen QRIS" on storage.objects;
create policy "Owners manage their canteen QRIS"
  on storage.objects for all
  using (
    bucket_id = 'canteen-qris'
    and exists (
      select 1 from public.canteens
      where id::text = split_part(name, '/', 1)
        and owner_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'canteen-qris'
    and exists (
      select 1 from public.canteens
      where id::text = split_part(name, '/', 1)
        and owner_id = (select auth.uid())
    )
  );

drop policy if exists "Customers and owners read payment proofs" on storage.objects;
create policy "Customers and owners read payment proofs"
  on storage.objects for select
  using (
    bucket_id = 'payment-proofs'
    and exists (
      select 1
      from public.orders as order_row
      where order_row.id::text = left(split_part(name, '/', 2), 36)
        and (
          order_row.user_id = (select auth.uid())
          or exists (
            select 1 from public.canteens
            where id = order_row.canteen_id
              and owner_id = (select auth.uid())
          )
          or (select public.is_admin())
        )
    )
  );

drop policy if exists "Customers upload their QRIS payment proofs" on storage.objects;
create policy "Customers upload their QRIS payment proofs"
  on storage.objects for insert
  with check (
    bucket_id = 'payment-proofs'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and exists (
      select 1 from public.orders
      where id::text = left(split_part(name, '/', 2), 36)
        and user_id = (select auth.uid())
        and payment_method = 'qris'
        and status = 'Menunggu'
    )
  );

drop policy if exists "Customers replace their QRIS payment proofs" on storage.objects;
create policy "Customers replace their QRIS payment proofs"
  on storage.objects for update
  using (
    bucket_id = 'payment-proofs'
    and split_part(name, '/', 1) = (select auth.uid())::text
  )
  with check (
    bucket_id = 'payment-proofs'
    and split_part(name, '/', 1) = (select auth.uid())::text
  );

grant execute on function public.place_order(jsonb, text, text, text, text) to authenticated;
grant execute on function public.submit_payment_proof(uuid, text) to authenticated;
grant execute on function public.transition_order(uuid, text) to authenticated;
revoke execute on function public.require_verified_signup_phone() from public, anon, authenticated;
revoke execute on function public.place_order(jsonb, text, text, text, text) from public, anon;
revoke execute on function public.submit_payment_proof(uuid, text) from public, anon;
revoke execute on function public.transition_order(uuid, text) from public, anon;
