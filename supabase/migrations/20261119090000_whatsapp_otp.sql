-- OTP WhatsApp (Meta Cloud API): penyimpanan kode ter-hash + rate limit.
-- Semua tabel/fungsi hanya dapat diakses lewat service role (server).

create table if not exists public.phone_otps (
  phone text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.phone_otps enable row level security;

create table if not exists public.otp_rate_limits (
  key text primary key,
  hits integer not null default 0,
  window_start timestamptz not null default now()
);
alter table public.otp_rate_limits enable row level security;

-- Mengembalikan true jika permintaan masih di bawah batas pada jendela waktu itu.
create or replace function public.hit_otp_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_hits integer;
begin
  insert into public.otp_rate_limits as r (key, hits, window_start)
  values (p_key, 1, now())
  on conflict (key) do update
    set hits = case
          when r.window_start < now() - make_interval(secs => p_window_seconds)
            then 1 else r.hits + 1 end,
        window_start = case
          when r.window_start < now() - make_interval(secs => p_window_seconds)
            then now() else r.window_start end
  returning hits into current_hits;

  return current_hits <= p_limit;
end;
$$;

-- Hasil: 'ok' | 'invalid' | 'expired' | 'locked'
create or replace function public.verify_phone_otp(
  p_phone text,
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
  select * into rec from public.phone_otps where phone = p_phone for update;
  if not found then
    return 'expired';
  end if;

  if rec.expires_at < now() then
    delete from public.phone_otps where phone = p_phone;
    return 'expired';
  end if;

  if rec.attempts >= p_max_attempts then
    delete from public.phone_otps where phone = p_phone;
    return 'locked';
  end if;

  if rec.code_hash = p_code_hash then
    delete from public.phone_otps where phone = p_phone;
    return 'ok';
  end if;

  update public.phone_otps set attempts = attempts + 1 where phone = p_phone;
  return 'invalid';
end;
$$;

revoke execute on function public.hit_otp_rate_limit(text, integer, integer)
  from public, anon, authenticated;
revoke execute on function public.verify_phone_otp(text, text, integer)
  from public, anon, authenticated;
grant execute on function public.hit_otp_rate_limit(text, integer, integer)
  to service_role;
grant execute on function public.verify_phone_otp(text, text, integer)
  to service_role;
