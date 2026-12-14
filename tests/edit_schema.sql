-- Minimal copy of the live tables, helper functions and access rules that editing posts touches
-- (copied from the live database on 13 Dec 2026). Used only by tests/edit_test.py on a local Postgres.
create extension if not exists pgcrypto;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create schema auth; create schema private;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.email() returns text language sql stable as $$ select email from auth.users where id = auth.uid() $$;
create table private.admins (user_id uuid primary key, tier int);
create table public.groups (id uuid primary key default gen_random_uuid(), owner_id uuid, name text, approved boolean default true, deleted_at timestamptz, suspended_at timestamptz);
create table public.classes (id uuid primary key default gen_random_uuid(), group_id uuid references public.groups(id) on delete cascade, name text, teacher_id uuid, teacher_staff uuid);
create table public.staff (id uuid primary key default gen_random_uuid(), group_id uuid, role text, class_id uuid, user_id uuid, confirmed boolean, ends_on date);
create table public.students (id uuid primary key default gen_random_uuid(), class_id uuid references public.classes(id) on delete cascade, guardian_id uuid, first_name text, status text);
create table public.chat_messages (id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade, class_id uuid references public.classes(id) on delete cascade,
  student_id uuid references public.students(id) on delete cascade, kind text not null default 'chat', from_teacher boolean not null default false,
  sender_id uuid references auth.users(id) on delete set null, body text not null, read_at timestamptz, created_at timestamptz not null default now(),
  check (char_length(body) between 1 and 2000), check (kind in ('chat','post','class_note','homework')),
  check ((kind = 'chat' and student_id is not null and class_id is null) or (kind <> 'chat' and class_id is not null and student_id is null and from_teacher)));
CREATE FUNCTION private.in_class(c uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  select exists (select 1 from students where class_id = c and guardian_id = auth.uid() and status <> 'requested') $f$;
CREATE FUNCTION private.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public', 'private' AS $f$
  select exists (select 1 from private.admins where user_id = auth.uid()) $f$;
CREATE FUNCTION private.is_full_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  select exists (select 1 from private.admins where user_id = auth.uid() and tier = 1) $f$;
CREATE FUNCTION private.my_student(s uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  select exists (select 1 from students where id = s and guardian_id = auth.uid() and status <> 'requested') $f$;
CREATE FUNCTION private.owns_class(c uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  select exists (
    select 1 from classes k join groups g on g.id = k.group_id
    where k.id = c and g.deleted_at is null and (
      g.owner_id = auth.uid()
      or (k.teacher_id = auth.uid() and exists (
            select 1 from staff s where s.group_id = k.group_id and s.user_id = auth.uid() and s.role = 'teacher' and s.confirmed))
      or exists (
            select 1 from staff s where s.class_id = k.id and s.user_id = auth.uid()
              and s.role in ('assistant', 'substitute') and s.confirmed and (s.ends_on is null or s.ends_on >= current_date)))) $f$;
CREATE FUNCTION private.owns_group(g uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  select exists (select 1 from groups where id = g and owner_id = auth.uid() and deleted_at is null) $f$;
CREATE FUNCTION private.teaches_student(s uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  select exists (select 1 from students st where st.id = s and private.owns_class(st.class_id)) $f$;
alter table public.chat_messages enable row level security;
create policy "admin reads all" on public.chat_messages for select using (private.is_full_admin());
create policy "teacher deletes" on public.chat_messages for delete using (private.owns_group(group_id) OR ((student_id IS NOT NULL) AND private.teaches_student(student_id)) OR ((class_id IS NOT NULL) AND private.owns_class(class_id)));
create policy "teacher, family or class can read" on public.chat_messages for select using (private.owns_group(group_id) OR ((student_id IS NOT NULL) AND (private.my_student(student_id) OR private.teaches_student(student_id))) OR ((student_id IS NULL) AND (class_id IS NOT NULL) AND (private.in_class(class_id) OR private.owns_class(class_id))));
grant usage on schema public, auth, private to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant execute on all functions in schema private, auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
create table public.admin_log (id uuid primary key default gen_random_uuid(), admin_id uuid references auth.users(id) on delete cascade, action text not null check (char_length(action) <= 60), group_id uuid references public.groups(id) on delete set null, at timestamptz default now(), note text check (char_length(note) <= 200));
alter table public.admin_log enable row level security;
create policy "admins read the log" on public.admin_log for select using (private.is_full_admin());
