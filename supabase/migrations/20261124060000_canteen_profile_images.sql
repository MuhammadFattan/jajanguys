insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'canteen-images',
  'canteen-images',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read canteen profile images" on storage.objects;
create policy "Public can read canteen profile images"
  on storage.objects for select
  using (bucket_id = 'canteen-images');

drop policy if exists "Owners manage their canteen profile images" on storage.objects;
create policy "Owners manage their canteen profile images"
  on storage.objects for all
  using (
    bucket_id = 'canteen-images'
    and exists (
      select 1 from public.canteens
      where id::text = split_part(name, '/', 1)
        and owner_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'canteen-images'
    and exists (
      select 1 from public.canteens
      where id::text = split_part(name, '/', 1)
        and owner_id = (select auth.uid())
    )
  );
