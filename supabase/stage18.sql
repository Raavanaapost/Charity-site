-- APPLIED Dec 4, 2026.
-- Stage 18: practice recordings (students) and file attachments (teachers' posts).
--   Recordings  audio only; short (each class sets 30 s, 1, 2 or 3 min; 30 s by default); at most 3 a day per student;
--               only after the parent (or the adult student) allows recordings; only in schools with the
--               "recordings" switch on. The family and the class's teacher can hear and delete them; the teacher marks
--               them heard. Kept 90 days.
--   Attachments a teacher adds a PDF or a picture (up to 10 MB) to homework, class notes or an announcement. Everyone
--               in that class can open it. Removed with the post.
-- Files live in two private storage buckets; the database decides who can open each file.

-- ---------- settings and consent ----------
alter table public.classes add column rec_max_sec smallint not null default 30 check (rec_max_sec in (30, 60, 120, 180));
alter table public.students add column rec_ok_at timestamptz;

-- The family (or the adult student) allows or stops recordings for one student.
create function public.set_recording_ok(student uuid, allow boolean) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare t timestamptz := case when allow then now() else null end;
begin
  if not private.my_student(student) then raise exception 'This is not your student.'; end if;
  update students set rec_ok_at = t where id = student;
  return t;
end $$;

-- ---------- recordings ----------
create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students on delete cascade,
  class_id uuid not null references public.classes on delete cascade,
  group_id uuid not null references public.groups on delete cascade,
  path text not null unique,
  seconds smallint not null check (seconds between 1 and 185),
  mime text not null check (mime like 'audio/%'),
  created_at timestamptz not null default now(),
  heard_at timestamptz
);
create index recordings_by_student on public.recordings (student_id, created_at desc);
create index recordings_by_class on public.recordings (class_id, created_at desc);
alter table public.recordings enable row level security;
revoke all on table public.recordings from anon;

-- Checks on every new recording, with plain messages.
create function private.check_recording() returns trigger
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  select st.class_id, st.rec_ok_at, st.status, k.rec_max_sec, k.group_id, coalesce((g.features->>'recordings')::boolean, false) as on_
    into s from students st join classes k on k.id = st.class_id join groups g on g.id = k.group_id where st.id = new.student_id;
  if s is null or s.status <> 'active' then raise exception 'This student is not active.'; end if;
  if not s.on_ then raise exception 'Recordings are not switched on for this school.'; end if;
  if s.rec_ok_at is null then raise exception 'Recordings have not been allowed for this student yet.'; end if;
  if new.seconds > s.rec_max_sec + 5 then raise exception 'This recording is longer than the class allows.'; end if;
  if (select count(*) from recordings where student_id = new.student_id and created_at > now() - interval '1 day') >= 3 then
    raise exception 'You can send 3 recordings a day. Please try again tomorrow.';
  end if;
  if split_part(new.path, '/', 1) <> new.student_id::text then raise exception 'Wrong file place.'; end if;
  new.class_id := s.class_id; new.group_id := s.group_id; new.heard_at := null; new.created_at := now();
  return new;
end $$;
create trigger recordings_check before insert on public.recordings for each row execute function private.check_recording();

create policy "family sends recording" on public.recordings for insert with check (private.my_student(student_id));
create policy "family, teacher or lead admin hears" on public.recordings for select
  using (private.my_student(student_id) or private.teaches_student(student_id) or private.is_full_admin());
create policy "family or teacher deletes" on public.recordings for delete
  using (private.my_student(student_id) or private.teaches_student(student_id));

create function public.mark_recording_heard(rec uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare sid uuid; t timestamptz := now();
begin
  select student_id into sid from recordings where id = rec;
  if sid is null or not private.teaches_student(sid) then raise exception 'This is not your student.'; end if;
  update recordings set heard_at = coalesce(heard_at, t) where id = rec;
  return t;
end $$;

-- ---------- attachments on teachers' posts ----------
create table public.post_files (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages on delete cascade,
  class_id uuid not null references public.classes on delete cascade,
  path text not null unique,
  name text not null check (char_length(name) between 1 and 120),
  mime text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic')),
  size integer not null check (size between 1 and 10485760),
  created_at timestamptz not null default now()
);
create index post_files_by_message on public.post_files (message_id);
alter table public.post_files enable row level security;
revoke all on table public.post_files from anon;
create policy "teacher attaches to own post" on public.post_files for insert with check (
  private.owns_class(class_id)
  and exists (select 1 from chat_messages m where m.id = message_id and m.class_id = post_files.class_id and m.from_teacher)
  and split_part(path, '/', 1) = class_id::text);
create policy "class sees attachments" on public.post_files for select
  using (private.owns_class(class_id) or private.in_class(class_id) or private.is_full_admin());
create policy "teacher removes attachments" on public.post_files for delete using (private.owns_class(class_id));

-- ---------- storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('recordings', 'recordings', false, 5242880, array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/x-m4a']),
  ('class-files', 'class-files', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']);

-- Recording files sit under <student id>/...
create policy "rec: family uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'recordings' and private.my_student(((storage.foldername(name))[1])::uuid));
create policy "rec: family, teacher or lead admin opens" on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and (private.my_student(((storage.foldername(name))[1])::uuid)
         or private.teaches_student(((storage.foldername(name))[1])::uuid) or private.is_full_admin()));
create policy "rec: family or teacher deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'recordings' and (private.my_student(((storage.foldername(name))[1])::uuid)
         or private.teaches_student(((storage.foldername(name))[1])::uuid)));

-- Class files sit under <class id>/...
create policy "files: teacher uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'class-files' and private.owns_class(((storage.foldername(name))[1])::uuid));
create policy "files: class opens" on storage.objects for select to authenticated
  using (bucket_id = 'class-files' and (private.owns_class(((storage.foldername(name))[1])::uuid)
         or private.in_class(((storage.foldername(name))[1])::uuid) or private.is_full_admin()));
create policy "files: teacher deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'class-files' and private.owns_class(((storage.foldername(name))[1])::uuid));

revoke execute on function public.set_recording_ok(uuid, boolean), public.mark_recording_heard(uuid) from public, anon;
grant execute on function public.set_recording_ok(uuid, boolean), public.mark_recording_heard(uuid) to authenticated;
