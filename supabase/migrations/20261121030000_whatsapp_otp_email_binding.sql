-- JajanGuys: OTP WhatsApp terikat pada nomor telepon DAN email.
-- Jalankan di Supabase SQL Editor setelah migration phone_otps sebelumnya.

alter table public.phone_otps
  add column if not exists email text;

-- Data OTP lama tidak lagi kompatibel dengan format hash baru.
-- Hapus OTP yang sedang tersimpan agar tidak dapat diverifikasi dengan format lama.
delete from public.phone_otps;
alter table public.phone_otps alter column email set not null;

-- Ganti signature fungsi verifikasi lama.
drop function if exists public.verify_phone_otp(text, text, integer);

create or replace function public.verify_phone_otp(
  p_phone text,
  p_email text,
  p_code_hash text,
  p_max_attempts integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec public.phone_otps%rowtype;
begin
  select *
    into rec
    from public.phone_otps
    where phone = p_phone
    for update;

  if not found then
    return 'expired';
  end if;

  if rec.expires_at < now() then
    delete from public.phone_otps where phone = p_phone;
    return 'expired';
  end if;

  if lower(rec.email) <> lower(p_email) then
    return 'mismatch';
  end if;

  if rec.attempts >= p_max_attempts then
    delete from public.phone_otps where phone = p_phone;
    return 'locked';
  end if;

  if rec.code_hash = p_code_hash then
    delete from public.phone_otps where phone = p_phone;
    return 'ok';
  end if;

  update public.phone_otps
    set attempts = attempts + 1
    where phone = p_phone;
  return 'invalid';
end;
$$;

revoke execute on function public.verify_phone_otp(text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.verify_phone_otp(text, text, text, integer)
  to service_role;

-- Pastikan tabel OTP dan rate limit tidak dapat diakses langsung oleh client.
revoke all on table public.phone_otps from anon, authenticated;
revoke all on table public.otp_rate_limits from anon, authenticated;
grant select, insert, update, delete on table public.phone_otps to service_role;
grant select, insert, update, delete on table public.otp_rate_limits to service_role;

-- Pastikan bukti verifikasi hanya dapat diakses melalui server/service role.
create table if not exists public.phone_verifications (
  phone text primary key,
  email text not null,
  verified_at timestamptz not null
);
alter table public.phone_verifications enable row level security;
revoke all on table public.phone_verifications from anon, authenticated;
grant select, insert, update, delete on table public.phone_verifications to service_role;

-- Normalisasi nomor saat trigger pendaftaran memeriksa bukti verifikasi.
-- Menerima format 08..., 62..., atau +62... dari metadata pendaftaran.
create or replace function public.require_verified_signup_phone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw_phone text;
  verified_phone text;
begin
  raw_phone := regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    '[^0-9]', '', 'g'
  );

  if raw_phone like '0%' then
    verified_phone := '+62' || substring(raw_phone from 2);
  elsif raw_phone like '62%' then
    verified_phone := '+' || raw_phone;
  elsif raw_phone like '8%' then
    verified_phone := '+62' || raw_phone;
  else
    verified_phone := '';
  end if;

  if verified_phone !~ '^\+628[0-9]{8,11}$' then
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

  -- Bukti hanya boleh dipakai sekali. Transaksi insert auth.users dan delete ini atomik.
  delete from public.phone_verifications
    where phone = verified_phone
      and email = lower(coalesce(new.email, ''));

  return new;
end;
$$;

revoke execute on function public.require_verified_signup_phone() from public, anon, authenticated;

drop trigger if exists require_verified_signup_phone on auth.users;
create trigger require_verified_signup_phone
  before insert on auth.users
  for each row execute function public.require_verified_signup_phone();
