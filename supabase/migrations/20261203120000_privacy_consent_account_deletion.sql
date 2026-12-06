create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  policy_key text not null check (policy_key in ('terms', 'privacy', 'checkout', 'age')),
  policy_version text not null,
  consented boolean not null,
  consented_at timestamptz not null default now()
);

create index if not exists consent_records_user_created_idx
  on public.consent_records (user_id, consented_at desc);

alter table public.consent_records enable row level security;

drop policy if exists "Users read their consent records" on public.consent_records;
create policy "Users read their consent records"
  on public.consent_records for select
  to authenticated
  using (auth.uid() = user_id);

revoke all on table public.consent_records from public, anon, authenticated;
grant select on table public.consent_records to authenticated;

create or replace function public.record_signup_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := new.raw_user_meta_data;
begin
  if coalesce(metadata ->> 'terms_accepted', '') = 'true'
    and coalesce(metadata ->> 'privacy_accepted', '') = 'true'
    and coalesce(metadata ->> 'age_confirmed', '') = 'true'
  then
    insert into public.consent_records (user_id, policy_key, policy_version, consented)
    values
      (new.id, 'terms', coalesce(metadata ->> 'terms_version', '1.0'), true),
      (new.id, 'privacy', coalesce(metadata ->> 'privacy_version', '1.0'), true),
      (new.id, 'age', coalesce(metadata ->> 'age_version', '1.0'), true);
  end if;
  return new;
end;
$$;

drop trigger if exists z_on_auth_user_consent on auth.users;
create trigger z_on_auth_user_consent
  after insert on auth.users
  for each row execute function public.record_signup_consent();

alter table public.orders
  drop constraint if exists orders_user_id_fkey;

alter table public.orders
  alter column user_id drop not null;

alter table public.orders
  add constraint orders_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete set null;

alter table public.canteens
  drop constraint if exists canteens_owner_id_fkey;

alter table public.canteens
  alter column owner_id drop not null;

alter table public.canteens
  add constraint canteens_owner_id_fkey
  foreign key (owner_id) references public.profiles (id) on delete set null;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user uuid := auth.uid();
begin
  if target_user is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  delete from public.web_push_subscriptions where user_id = target_user;
  delete from public.device_push_tokens where user_id = target_user;
  delete from public.customer_feedback where user_id = target_user;
  delete from public.canteen_ratings where user_id = target_user;
  delete from public.product_ratings where user_id = target_user;
  delete from public.consent_records where user_id = target_user;

  update public.orders
  set customer_name = 'Pengguna yang menghapus akun',
      phone = '[dihapus]',
      note = case
        when length(trim(coalesce(note, ''))) = 0 then note
        else left(note, 240)
      end,
      updated_at = now()
  where user_id = target_user;

  update public.orders
  set user_id = null
  where user_id = target_user;

  update public.canteens
  set owner_id = null,
      name = 'Usaha dihapus',
      description = '',
      location = 'Tidak tersedia',
      status = 'Tutup',
      image = '/brand/image-placeholder.svg',
      qris_image = ''
  where owner_id = target_user;

  delete from public.owner_applications where owner_id = target_user;

  delete from public.profiles where id = target_user;
end;
$$;

grant execute on function public.delete_my_account() to authenticated;
revoke execute on function public.delete_my_account() from public, anon;

drop function if exists public.place_order(jsonb, text, text, text, text);
create or replace function public.place_order(
  p_items jsonb,
  p_customer_name text,
  p_phone text,
  p_note text default '',
  p_payment_method text default 'cash',
  p_checkout_consent boolean default false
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

  if p_checkout_consent is distinct from true then
    raise exception 'Persetujuan ringkasan pesanan diperlukan.';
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

  insert into public.consent_records (user_id, policy_key, policy_version, consented)
  values (user_id, 'checkout', '1.0', true);

  return order_id;
end;
$$;

grant execute on function public.place_order(jsonb, text, text, text, text, boolean) to authenticated;
revoke execute on function public.place_order(jsonb, text, text, text, text, boolean) from public, anon;
