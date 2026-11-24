create table if not exists public.web_push_notification_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  event_key text not null check (length(event_key) between 1 and 200),
  event_type text not null
    check (event_type in ('order_created', 'order_cancelled', 'order_status')),
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'partial', 'failed')),
  sent_count integer not null default 0 check (sent_count >= 0),
  failed_count integer not null default 0 check (failed_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id, recipient_id, event_key)
);

create index if not exists web_push_notification_events_created_at_idx
  on public.web_push_notification_events (created_at desc);

alter table public.web_push_notification_events enable row level security;
revoke all on table public.web_push_notification_events
  from public, anon, authenticated;
grant select, insert, update, delete
  on table public.web_push_notification_events to service_role;

create or replace function public.get_active_push_role(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select profile.role
  from public.profiles as profile
  where profile.id = p_user_id
    and profile.status = 'Aktif'
    and profile.role in ('student', 'owner', 'admin')
  limit 1;
$$;

revoke all on function public.get_active_push_role(uuid)
  from public, anon, authenticated;
grant execute on function public.get_active_push_role(uuid) to service_role;
