-- APPLIED Dec 6, 2026 (includes stage12 and stage21).
-- Stage 23: several teachers (stage 12), "class cancelled" days (stage 21), and one class link with teacher approval.
-- Applied as one change. Nothing existing is removed; schools and students already set up keep working as before.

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
    where k.id = c and g.deleted_at is null and (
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


-- ===== Part 3b: class cancelled days (stage 21) =====
-- Stage 21: "Class cancelled" days.
-- The school owner (or the class's teacher) marks a date as cancelled, so it is not counted in teaching hours.
-- Nothing existing changes. Families in the class may read the dates (so a later "no class this week" note is possible),
-- but nothing in the app shows it to them yet.

create table public.class_cancellations (
  class_id uuid not null references public.classes on delete cascade,
  day date not null,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  primary key (class_id, day)
);
alter table public.class_cancellations enable row level security;

create policy "class owner or family sees cancelled days" on public.class_cancellations for select using (
  private.owns_class(class_id) or private.in_class(class_id) or private.is_admin());
create policy "class owner marks a day cancelled" on public.class_cancellations for insert with check (
  private.owns_class(class_id) and day between current_date - 62 and current_date + 120);
create policy "class owner removes a cancelled day" on public.class_cancellations for delete using (
  private.owns_class(class_id));

revoke all on table public.class_cancellations from anon;
grant select, insert, delete on table public.class_cancellations to authenticated;

-- ===== Part 4 (stage 23): one class link, families ask to join, the teacher approves =====
-- Satheejan's case: the school lists its classes and gives each one a teacher (himself, by his personal email).
-- The teacher shares ONE link per class in WhatsApp or by email. A parent opens it, signs in with their personal
-- email, picks or types each child's first name, gives consent and sends. The class's teacher (or the owner)
-- approves; then the child is in the class. A teacher may also be a parent with the same personal email;
-- only a school OWNER's email is kept apart from families.

alter table public.students drop constraint students_status_check;
alter table public.students add constraint students_status_check
  check (status in ('waiting_consent', 'consented', 'invited', 'active', 'declined', 'withdrawn', 'requested'));

-- A request that is still waiting gives the family nothing in the class yet.
create or replace function private.in_class(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from students where class_id = c and guardian_id = auth.uid() and status <> 'requested') $$;
create or replace function private.my_student(s uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from students where id = s and guardian_id = auth.uid() and status <> 'requested') $$;

-- Every class already has a link code (classes.join_code, made when the class was added, unused until now).

-- What the link page shows before anyone signs in.
create function public.class_link_info(code text)
returns table (class_name text, group_name text, teacher_name text, day_of_week smallint, start_time time, duration_min smallint)
language sql stable security definer set search_path = public as $$
  select k.name, g.name, coalesce((select s.name from staff s where s.group_id = g.id and s.user_id = k.teacher_id and s.role = 'teacher' limit 1), g.teacher_name),
         k.day_of_week, k.start_time, k.duration_min
  from classes k join groups g on g.id = k.group_id
  where length(coalesce(code, '')) >= 8 and k.join_code = code and g.approved and g.deleted_at is null and g.suspended_at is null
$$;

-- The signed-in parent (or adult) asks to join. kids = first names; me = the adult joins as a student.
create function public.request_join(code text, kids text[], me text, parent_name text, agree boolean)
returns integer
language plpgsql security definer set search_path = public as $$
declare k record; nm text; n integer := 0; em text := lower(auth.email()); pn text := left(trim(coalesce(parent_name, '')), 80);
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select c.id, c.group_id into k from classes c join groups g on g.id = c.group_id
    where length(coalesce(code, '')) >= 8 and c.join_code = code and g.approved and g.deleted_at is null and g.suspended_at is null;
  if not found then raise exception 'This class link is not working any more. Please ask the teacher for a new one.'; end if;
  if exists (select 1 from groups g where g.owner_id = auth.uid() and g.deleted_at is null) then
    raise exception 'This is a school account. Please use your personal email for your children or yourself.';
  end if;
  if not coalesce(agree, false) then raise exception 'Please tick the box to give consent.'; end if;
  if coalesce(array_length(kids, 1), 0) > 0 and char_length(pn) < 2 then raise exception 'Please type your name.'; end if;
  if coalesce(array_length(kids, 1), 0) = 0 and nullif(trim(coalesce(me, '')), '') is null then raise exception 'Please choose who is joining.'; end if;
  if (select count(*) from students where class_id = k.id and guardian_id = auth.uid() and status = 'requested') + coalesce(array_length(kids, 1), 0) > 8 then
    raise exception 'Too many requests for this class. Please wait for the teacher.'; end if;
  foreach nm in array coalesce(kids, '{}') loop
    nm := regexp_replace(trim(coalesce(nm, '')), '\s+', ' ', 'g');
    if char_length(nm) < 1 or char_length(nm) > 40 then raise exception 'Please type each child''s first name.'; end if;
    if position(' ' in nm) > 0 then raise exception 'Please type the first name only.'; end if;
    if exists (select 1 from students where class_id = k.id and guardian_id = auth.uid() and lower(first_name) = lower(nm)
               and status in ('requested', 'active')) then continue; end if;
    insert into students (class_id, guardian_id, first_name, is_adult, status, consent_at, consent_by, contact_name, contact_email)
      values (k.id, auth.uid(), nm, false, 'requested', now(), left('Parent ' || pn || ' (class link)', 80), pn, em);
    n := n + 1;
  end loop;
  nm := regexp_replace(trim(coalesce(me, '')), '\s+', ' ', 'g');
  if nm <> '' then
    if char_length(nm) > 40 then raise exception 'Please type your first name.'; end if;
    if not exists (select 1 from students where class_id = k.id and guardian_id = auth.uid() and is_adult and status in ('requested', 'active')) then
      insert into students (class_id, guardian_id, first_name, is_adult, status, consent_at, consent_by, contact_email)
        values (k.id, auth.uid(), nm, true, 'requested', now(), 'Adult student (self, class link)', em);
      n := n + 1;
    end if;
  end if;
  return n;
end $$;

-- The class's teacher (or the owner) answers a request. Decline removes it.
create function public.answer_join(student uuid, approve boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from students s where s.id = student and s.status = 'requested') then
    raise exception 'This request is not there any more.'; end if;
  if not exists (select 1 from students s where s.id = student and private.owns_class(s.class_id)) then
    raise exception 'Only this class''s teacher or the school can answer this request.'; end if;
  if coalesce(approve, false) then
    update students set status = 'active', joined_at = now() where id = student;
  else
    delete from students where id = student;
  end if;
end $$;

-- A fresh link for a class; the old one stops working.
create function public.new_class_link(class uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
begin
  if not private.owns_class(class) then raise exception 'This is not your class.'; end if;
  update classes set join_code = c where id = class;
  return c;
end $$;

revoke execute on function public.class_link_info(text), public.request_join(text, text[], text, text, boolean),
  public.answer_join(uuid, boolean), public.new_class_link(uuid) from public;
grant execute on function public.class_link_info(text) to anon, authenticated;
grant execute on function public.request_join(text, text[], text, text, boolean), public.answer_join(uuid, boolean),
  public.new_class_link(uuid) to authenticated;

-- The admin's "needs attention": requests waiting more than 2 days.
create or replace function public.admin_attention()
returns table (level text, what text, user_id uuid)
language plpgsql stable security definer set search_path = public as $f$
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can see this.'; end if;
  return query
  select * from (
    select 'new'::text, 'New school: "' || g.name || '" (' || coalesce(u.email::text, '') || ')', g.owner_id
      from groups g left join auth.users u on u.id = g.owner_id where g.created_at > now() - interval '1 day' and g.deleted_at is null
    union all select 'stuck', coalesce(a.name, u.email::text) || ' registered ' || to_char(a.created_at at time zone 'America/Toronto', 'Mon DD') || ' but has not set up a school', a.user_id
      from applicants a join auth.users u on u.id = a.user_id
      where a.status = 'approved' and a.created_at < now() - interval '1 day' and not exists (select 1 from groups g where g.owner_id = a.user_id and g.deleted_at is null)
    union all select 'stuck', u.email::text || ' signed up but never confirmed the email', u.id
      from auth.users u where u.email_confirmed_at is null and u.created_at < now() - interval '1 day'
    union all select 'stuck', '"' || g.name || '" has no classes yet', g.owner_id
      from groups g where g.deleted_at is null and g.created_at < now() - interval '1 day' and not exists (select 1 from classes k where k.group_id = g.id)
    union all select 'stuck', '"' || g.name || '": class "' || k.name || '" has no students yet', g.owner_id
      from classes k join groups g on g.id = k.group_id where g.deleted_at is null and k.created_at < now() - interval '2 days'
        and not exists (select 1 from students s where s.class_id = k.id)
    union all select 'wait', '"' || g.name || '": ' || count(*) || ' student' || case when count(*) = 1 then '' else 's' end || ' waiting more than 3 days for the parent', g.owner_id
      from students s join classes k on k.id = s.class_id join groups g on g.id = k.group_id
      where g.deleted_at is null and s.status in ('waiting_consent', 'consented', 'invited') and s.created_at < now() - interval '3 days' group by g.id, g.name, g.owner_id
    union all select 'wait', '"' || g.name || '": ' || count(*) || ' famil' || case when count(*) = 1 then 'y' else 'ies' end || ' asked to join more than 2 days ago, not answered yet', g.owner_id
      from students s join classes k on k.id = s.class_id join groups g on g.id = k.group_id
      where g.deleted_at is null and s.status = 'requested' and s.created_at < now() - interval '2 days' group by g.id, g.name, g.owner_id
    union all select 'odd', '"' || g.name || '" added ' || count(*) || ' students in one day', g.owner_id
      from students s join classes k on k.id = s.class_id join groups g on g.id = k.group_id
      where s.created_at > now() - interval '7 days' group by g.id, g.name, g.owner_id, s.created_at::date having count(*) > 20
    union all select 'paused', '"' || g.name || '" is paused', g.owner_id from groups g where g.suspended_at is not null and g.deleted_at is null
  ) t;
end $f$;
