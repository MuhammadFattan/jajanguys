-- Pastikan setiap subscription punya bentuk yang dibutuhkan library web-push:
-- endpoint, keys.p256dh, dan keys.auth.

-- Baris yang bentuknya rusak tidak bisa dipakai mengirim push. Hapus dulu
-- supaya constraint bisa dipasang; pengguna tinggal mengaktifkan ulang.
delete from public.web_push_subscriptions
where not (
  jsonb_typeof(subscription) = 'object'
  and subscription ? 'endpoint'
  and jsonb_typeof(subscription -> 'keys') = 'object'
  and subscription -> 'keys' ? 'p256dh'
  and subscription -> 'keys' ? 'auth'
);

alter table public.web_push_subscriptions
  drop constraint if exists web_push_subscriptions_shape_check;

alter table public.web_push_subscriptions
  add constraint web_push_subscriptions_shape_check
  check (
    subscription ? 'endpoint'
    and jsonb_typeof(subscription -> 'keys') = 'object'
    and subscription -> 'keys' ? 'p256dh'
    and subscription -> 'keys' ? 'auth'
  );
