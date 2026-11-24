-- Tambah status 'no_devices' pada web_push_notification_events untuk kasus
-- semua perangkat penerima sudah kedaluwarsa (bukan kegagalan).
-- Juga memastikan kolom updated_at ada, karena dipakai untuk mendeteksi
-- klaim 'pending' yang macet.

alter table public.web_push_notification_events
  add column if not exists updated_at timestamptz not null default now();

do $$
declare
  status_type text;
  status_udt  text;
  con         record;
begin
  select a.atttypid::regtype::text, t.typtype::text
    into status_type, status_udt
  from pg_attribute a
  join pg_type t on t.oid = a.atttypid
  where a.attrelid = 'public.web_push_notification_events'::regclass
    and a.attname = 'status'
    and not a.attisdropped;

  if status_type is null then
    raise exception 'Kolom status tidak ditemukan di web_push_notification_events';
  end if;

  if status_udt = 'e' then
    -- status memakai tipe enum: tambahkan nilai baru
    execute format(
      'alter type %s add value if not exists %L',
      status_type, 'no_devices'
    );
  else
    -- status memakai text + check constraint: ganti check yang menyebut status
    for con in
      select conname
      from pg_constraint
      where conrelid = 'public.web_push_notification_events'::regclass
        and contype = 'c'
        and pg_get_constraintdef(oid) ilike '%status%'
    loop
      execute format(
        'alter table public.web_push_notification_events drop constraint %I',
        con.conname
      );
    end loop;

    alter table public.web_push_notification_events
      add constraint web_push_notification_events_status_check
      check (status in ('pending', 'sent', 'partial', 'failed', 'no_devices'));
  end if;
end $$;
