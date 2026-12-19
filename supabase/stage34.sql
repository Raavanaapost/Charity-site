-- Stage 34 (18 Dec 2026): a school can attach one document about itself when it registers
-- (for example a registration or teaching certificate). Only the school's owner and the Gurushishya admin can open it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('school-docs', 'school-docs', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

drop policy if exists "school docs: owner uploads" on storage.objects;
drop policy if exists "school docs: owner or admin opens" on storage.objects;
drop policy if exists "school docs: owner deletes" on storage.objects;
create policy "school docs: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'school-docs' and private.owns_group(((storage.foldername(name))[1])::uuid));
create policy "school docs: owner or admin opens" on storage.objects for select to authenticated
  using (bucket_id = 'school-docs' and (private.owns_group(((storage.foldername(name))[1])::uuid) or private.is_admin()));
create policy "school docs: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'school-docs' and private.owns_group(((storage.foldername(name))[1])::uuid));

-- Where the document is kept, beside the school's private phone number (owner writes, admin reads: existing rules).
alter table public.group_private add column if not exists doc_path text, add column if not exists doc_name text;
alter table public.group_private drop constraint if exists group_private_doc_path_check;
alter table public.group_private add constraint group_private_doc_path_check
  check (doc_path is null or (split_part(doc_path, '/', 1) = group_id::text and char_length(doc_path) <= 200));
alter table public.group_private drop constraint if exists group_private_doc_name_check;
alter table public.group_private add constraint group_private_doc_name_check check (doc_name is null or char_length(doc_name) <= 120);
