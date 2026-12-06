-- APPLIED Dec 6, 2026 as part of stage23.sql.
-- Stage 12: a school with several teachers (stage 10, corrected), teaching hours, and teacher references.
-- Applied as one change. Nothing existing is removed; one-teacher schools work exactly as before.

-- ===== Part 1: several teachers (from stage10.sql) =====
alter table public.classes add column teacher_id uuid references auth.users on delete set null;

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  role text not null check (role in ('teacher', 'assistant', 'substitute')),
  class_id uuid references public.classes on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  user_id uuid references auth.users on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  ends_on date,
  agreed_at timestamptz,
  confirmed boolean not null default false,     -- the owner confirms the person who joined before they get any class
  created_at timestamptz not null default now(),
  check ((role = 'teacher' and class_id is null) or (role <> 'teacher' and class_id is not null)),
  check (role <> 'substitute' or ends_on is not null)
);
create index staff_by_group on public.staff (group_id);
create index staff_by_user on public.staff (user_id);
alter table public.staff enable row level security;
create policy "owner manages staff" on public.staff for all
  using (private.owns_group(group_id)) with check (private.owns_group(group_id));
create policy "staff see own rows" on public.staff for select using (user_id = auth.uid());
revoke all on table public.staff from anon;

-- A current member of the school's staff (a substitute only until their last day)
create function private.is_staff(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff s where s.group_id = g and s.user_id = auth.uid()
                   and (s.ends_on is null or s.ends_on >= current_date))
$$;

create or replace function private.owns_class(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from classes k join groups g on g.id = k.group_id
    where k.id = c and (
      g.owner_id = auth.uid()
      or (k.teacher_id = auth.uid() and exists (
            select 1 from staff s where s.group_id = k.group_id and s.user_id = auth.uid() and s.role = 'teacher' and s.confirmed))
      or exists (
            select 1 from staff s where s.class_id = k.id and s.user_id = auth.uid()
              and s.role in ('assistant', 'substitute') and s.confirmed and (s.ends_on is null or s.ends_on >= current_date))))
$$;

create policy "staff see their school" on public.groups for select using (private.is_staff(id));
create policy "staff see their classes" on public.classes for select using (private.owns_class(id));

drop policy "teacher, family or class can read" on public.chat_messages;
create policy "teacher, family or class can read" on public.chat_messages for select using (
  private.owns_group(group_id)
  or (student_id is not null and (private.my_student(student_id) or private.teaches_student(student_id)))
  or (student_id is null and class_id is not null and (private.in_class(class_id) or private.owns_class(class_id))));
drop policy "teacher deletes" on public.chat_messages;
create policy "teacher deletes" on public.chat_messages for delete using (
  private.owns_group(group_id)
  or (student_id is not null and private.teaches_student(student_id))
  or (class_id is not null and private.owns_class(class_id)));

create function public.staff_info(token text)
returns table (role text, name text, group_name text, class_name text, owner_name text, ends_on date)
language sql stable security definer set search_path = public as $$
  select s.role, s.name, g.name, k.name, g.teacher_name, s.ends_on
  from staff s join groups g on g.id = s.group_id left join classes k on k.id = s.class_id
  where length(coalesce(staff_info.token, '')) >= 24 and s.token = staff_info.token and s.user_id is null
    and (s.ends_on is null or s.ends_on >= current_date)
$$;

create function public.staff_accept(token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv record;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select s.id, s.group_id, s.role, s.class_id, g.owner_id into inv
    from staff s join groups g on g.id = s.group_id
    where length(coalesce(staff_accept.token, '')) >= 24 and s.token = staff_accept.token and s.user_id is null
      and (s.ends_on is null or s.ends_on >= current_date);
  if not found then raise exception 'This invite is not working any more. Please ask the school for a new one.'; end if;
  if inv.owner_id = auth.uid() then raise exception 'This is your own school. Send this link to the teacher you are inviting.'; end if;
  if exists (select 1 from staff s where s.group_id = inv.group_id and s.user_id = auth.uid() and s.role = inv.role
               and s.class_id is not distinct from inv.class_id) then
    delete from staff where id = inv.id;
    return inv.group_id;
  end if;
  update staff set user_id = auth.uid(), agreed_at = now() where id = inv.id;
  return inv.group_id;
end $$;

revoke execute on function public.staff_info(text), public.staff_accept(text) from public;
grant execute on function public.staff_info(text) to anon, authenticated;
grant execute on function public.staff_accept(text) to authenticated;

-- The owner sees which email accepted each invite, so a forwarded link is caught before any class is given.
create function public.staff_members(g uuid) returns table (staff_id uuid, email text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.owns_group(g) then raise exception 'Only the school owner can see this.'; end if;
  return query select s.id, u.email::text from staff s join auth.users u on u.id = s.user_id where s.group_id = g;
end $$;
revoke execute on function public.staff_members(uuid) from public, anon;
grant execute on function public.staff_members(uuid) to authenticated;

-- TO DO before switching "Several teachers" on for a school: parents' email and mobile (students.contact_email,
-- contact_phone) must be visible to the school owner only, not to the school's other teachers. See TODO.md.

-- ===== Part 2: teaching hours =====
-- Each teacher logs the time they taught. The teacher sees their own; the school owner sees everyone's.
create table public.teaching_hours (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  teacher_id uuid not null default auth.uid() references auth.users on delete cascade,
  class_id uuid references public.classes on delete set null,
  day date not null,
  minutes integer not null check (minutes between 5 and 720),
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index hours_by_group on public.teaching_hours (group_id, day);
alter table public.teaching_hours enable row level security;
create policy "teacher logs own hours" on public.teaching_hours for insert with check (
  teacher_id = auth.uid() and (private.owns_group(group_id) or private.is_staff(group_id))
  and day <= current_date + 1 and day >= current_date - 62);
create policy "teacher or owner sees hours" on public.teaching_hours for select using (
  teacher_id = auth.uid() or private.owns_group(group_id));
create policy "teacher or owner removes hours" on public.teaching_hours for delete using (
  teacher_id = auth.uid() or private.owns_group(group_id));
revoke all on table public.teaching_hours from anon;

-- ===== Part 3: teacher references =====
-- The school owner records a referee for each teacher, as a safety check. Only the owner and the admin see it.
create table public.staff_refs (
  staff_id uuid primary key references public.staff on delete cascade,
  group_id uuid not null references public.groups on delete cascade,
  ref_name text check (char_length(ref_name) <= 80),
  ref_contact text check (char_length(ref_contact) <= 120),
  checked boolean not null default false,
  note text check (char_length(note) <= 500),
  updated_at timestamptz not null default now()
);
alter table public.staff_refs enable row level security;
create policy "owner or admin sees references" on public.staff_refs for select using (
  private.owns_group(group_id) or private.is_full_admin());
create policy "owner writes references" on public.staff_refs for all
  using (private.owns_group(group_id))
  with check (private.owns_group(group_id)
              and exists (select 1 from public.staff s where s.id = staff_id and s.group_id = staff_refs.group_id));
revoke all on table public.staff_refs from anon;
