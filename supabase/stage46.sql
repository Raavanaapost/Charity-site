-- Stage 46 (19 Dec 2026): a poster for each class, shown as its WhatsApp / email link preview (SURESH).
-- The teacher's app draws the poster (themed picture, Gurushishya logo, class name, teacher, day and time) and keeps it in
-- the public bucket class-posters at <class id>/<key>.jpg; a new key whenever the name, teacher, time or art changes.
-- The link preview uses it; until a poster exists it falls back to the themed picture.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('class-posters', 'class-posters', true, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "class posters: teacher uploads" on storage.objects;
drop policy if exists "class posters: teacher lists" on storage.objects;
drop policy if exists "class posters: teacher deletes" on storage.objects;
create policy "class posters: teacher uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'class-posters' and private.owns_class(((storage.foldername(name))[1])::uuid));
create policy "class posters: teacher lists" on storage.objects for select to authenticated
  using (bucket_id = 'class-posters' and private.owns_class(((storage.foldername(name))[1])::uuid));
create policy "class posters: teacher deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'class-posters' and private.owns_class(((storage.foldername(name))[1])::uuid));

alter table public.classes add column if not exists poster_key text;
alter table public.classes drop constraint if exists classes_poster_key_check;
alter table public.classes add constraint classes_poster_key_check check (poster_key is null or poster_key ~ '^[a-z0-9]{6,40}$');
grant select (poster_key) on public.classes to anon, authenticated;

create or replace function public.set_class_poster(class uuid, key text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not private.owns_class(class) then raise exception 'This is not your class.'; end if;
  if key is not null and key !~ '^[a-z0-9]{6,40}$' then raise exception 'Bad poster key.'; end if;
  update classes set poster_key = key where id = class;
end $$;
revoke all on function public.set_class_poster(uuid, text) from public, anon;
grant execute on function public.set_class_poster(uuid, text) to authenticated;

drop function if exists public.class_preview(text);
create function public.class_preview(code text)
returns table (class_name text, group_name text, teacher_name text, day_of_week smallint, start_time time, kind text, on_date date, art_type text, class_id uuid, poster_key text)
language sql stable security definer set search_path = public
as $$
  select k.name, g.name,
         coalesce((select s.name from staff s where s.group_id = g.id and (s.id = k.teacher_staff or (k.teacher_staff is null and s.user_id = k.teacher_id)) and s.role = 'teacher' limit 1), g.teacher_name),
         k.day_of_week, k.start_time, k.kind, k.on_date, coalesce(k.art_type, g.art_type), k.id, k.poster_key
  from classes k join groups g on g.id = k.group_id
  where length(coalesce(code, '')) >= 8 and lower(k.join_code) = lower(code) and k.archived_at is null and g.approved and g.deleted_at is null and g.suspended_at is null
$$;
revoke all on function public.class_preview(text) from public;
grant execute on function public.class_preview(text) to anon, authenticated;
