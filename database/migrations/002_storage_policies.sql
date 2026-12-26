-- AgriSense AI - Optional Supabase Storage Bucket & Policies for Leaf Images

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'leaf-images',
  'leaf-images',
  false,
  5242880,
  array['image/jpeg', 'image/png']
)
on conflict (id) do nothing;

-- Users can upload leaf images only under their own userId folder: <user_id>/<filename>
create policy "Users can upload own leaf images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'leaf-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can view own leaf images"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'leaf-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete own leaf images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'leaf-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
