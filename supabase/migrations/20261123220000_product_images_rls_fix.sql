drop policy if exists "Owners and admins manage product images" on storage.objects;
create policy "Owners and admins manage product images"
  on storage.objects for all
  using (
    bucket_id = 'product-images'
    and (
      split_part(name, '/', 1) = (select auth.uid())::text
      or (select public.is_admin())
    )
  )
  with check (
    bucket_id = 'product-images'
    and (
      split_part(name, '/', 1) = (select auth.uid())::text
      or (select public.is_admin())
    )
  );
