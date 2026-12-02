-- NOTE: never applied on its own. Its contents (corrected) are part of stage12.sql.
-- Stage 10: a school with several teachers.
--   School owner  -> invites teachers, creates classes, picks each class's teacher, sees the whole school.
--   Teacher       -> a member of the school; runs the classes the owner gave them.
--   Assistant     -> helps with one class, until removed.
--   Substitute    -> covers one class until a set date; access ends by itself after that date.
-- A school with one teacher works exactly as before: the owner still "owns" every class.
-- Everything here only adds; nothing that exists is removed or changed for current users.

alter table public.classes add column teacher_id uuid references auth.users on delete set null;

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  role text not null check (role in ('teacher', 'assistant', 'substitute')),
  class_id uuid references public.classes on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  user_id uuid references auth.users on delete cascade,          -- empty until the invite is accepted
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  ends_on date,                                                   -- substitutes: last day of access
  agreed_at timestamptz,                                          -- when they accepted the Teacher Agreement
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

-- Who may run a class: the school owner, the class's own teacher, or an assistant / substitute of that class.
create or replace function private.owns_class(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from classes k join groups g on g.id = k.group_id
    where k.id = c and (
      g.owner_id = auth.uid()
      or (k.teacher_id = auth.uid() and exists (
            select 1 from staff s where s.group_id = k.group_id and s.user_id = auth.uid() and s.role = 'teacher'))
      or exists (
            select 1 from staff s where s.class_id = k.id and s.user_id = auth.uid()
              and s.role in ('assistant', 'substitute') and (s.ends_on is null or s.ends_on >= current_date))))
$$;

-- Staff can see their school and their classes even before the school is approved.
create policy "staff see their school" on public.groups for select
  using (exists (select 1 from public.staff s where s.group_id = id and s.user_id = auth.uid()));
create policy "staff see their classes" on public.classes for select using (private.owns_class(id));

-- Chat and the class board: the class's teachers can read (and tidy) what belongs to their class.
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

-- What an invited person sees before accepting.
create function public.staff_info(token text)
returns table (role text, name text, group_name text, class_name text, owner_name text, ends_on date)
language sql stable security definer set search_path = public as $$
  select s.role, s.name, g.name, k.name, g.teacher_name, s.ends_on
  from staff s join groups g on g.id = s.group_id left join classes k on k.id = s.class_id
  where length(coalesce(staff_info.token, '')) >= 24 and s.token = staff_info.token and s.user_id is null
    and (s.ends_on is null or s.ends_on >= current_date)
$$;

-- Accept an invite: links the signed-in account to the school and records the agreement.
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
    delete from staff where id = inv.id;          -- already joined with another copy of the invite
    return inv.group_id;
  end if;
  update staff set user_id = auth.uid(), agreed_at = now() where id = inv.id;
  return inv.group_id;
end $$;

revoke execute on function public.staff_info(text), public.staff_accept(text) from public;
grant execute on function public.staff_info(text) to anon, authenticated;
grant execute on function public.staff_accept(text) to authenticated;
