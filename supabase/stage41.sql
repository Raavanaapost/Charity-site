-- Stage 41 (19 Dec 2026): three gaps found against mainstream apps (SURESH picked 1, 5 and 4).
-- 1. Archive a class instead of deleting it (Google Classroom "Archive"): the class and its records are kept,
--    its link and code stop working, families see it under "Ended classes", and the school can restore it.
-- 5. "Joining closed" for a class (Google Classroom can switch a class code off): the link and code say the class
--    is not taking new students.
-- 4. Move a student to another class of the same school (music school apps such as My Music Staff): the practice
--    record stays with the student.
alter table public.classes add column if not exists archived_at timestamptz;
alter table public.classes add column if not exists join_closed boolean not null default false;
grant select (archived_at, join_closed) on public.classes to anon, authenticated;

drop function if exists public.class_link_info(text);
create function public.class_link_info(code text)
returns table(class_name text, group_name text, teacher_name text, day_of_week smallint, start_time time, duration_min smallint, kind text,
              on_date date, end_date date, place text, details text, is_full boolean, is_over boolean, auto_join boolean, is_closed boolean)
language sql stable security definer set search_path = public
as $$
  select k.name, g.name, coalesce((select s.name from staff s where s.group_id = g.id and (s.id = k.teacher_staff or (k.teacher_staff is null and s.user_id = k.teacher_id)) and s.role = 'teacher' limit 1), g.teacher_name),
         k.day_of_week, k.start_time, k.duration_min, k.kind, k.on_date, k.end_date, k.place, k.details,
         k.seats is not null and (select count(*) from students s where s.class_id = k.id and s.status = 'active') >= k.seats,
         k.kind = 'workshop' and coalesce(k.end_date, k.on_date) < current_date,
         k.auto_join,
         k.join_closed
  from classes k join groups g on g.id = k.group_id
  where length(coalesce(code, '')) >= 8 and k.join_code = code and k.archived_at is null and g.approved and g.deleted_at is null and g.suspended_at is null
$$;
grant execute on function public.class_link_info(text) to anon, authenticated;

create or replace function public.request_join(code text, kids text[], me text, parent_name text, agree boolean)
returns integer language plpgsql security definer set search_path = public
as $function$
declare k record; nm text; n integer := 0; em text := lower(auth.email()); pn text := left(trim(coalesce(parent_name, '')), 80); st text;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select c.id, c.group_id, c.auto_join, c.seats, c.join_closed into k from classes c join groups g on g.id = c.group_id
    where length(coalesce(code, '')) >= 8 and c.join_code = code and c.archived_at is null and g.approved and g.deleted_at is null and g.suspended_at is null;
  if not found then raise exception 'This class link is not working any more. Please ask the teacher for a new one.'; end if;
  if k.join_closed then raise exception 'This class is not taking new students right now. Please ask the teacher.'; end if;
  if not coalesce(agree, false) then raise exception 'Please tick the box to give consent.'; end if;
  if coalesce(array_length(kids, 1), 0) > 0 and char_length(pn) < 2 then raise exception 'Please type your name.'; end if;
  if coalesce(array_length(kids, 1), 0) = 0 and nullif(trim(coalesce(me, '')), '') is null then raise exception 'Please choose who is joining.'; end if;
  if (select count(*) from students where class_id = k.id and guardian_id = auth.uid() and status = 'requested') + coalesce(array_length(kids, 1), 0) > 8 then
    raise exception 'Too many requests for this class. Please wait for the teacher.'; end if;
  foreach nm in array coalesce(kids, '{}') loop
    nm := regexp_replace(trim(coalesce(nm, '')), '\s+', ' ', 'g');
    if char_length(nm) < 1 or char_length(nm) > 40 then raise exception 'Please type each child''s name.'; end if;
    if exists (select 1 from students where class_id = k.id and guardian_id = auth.uid() and lower(first_name) = lower(nm)
               and status in ('requested', 'active')) then continue; end if;
    st := case when k.auto_join and (k.seats is null or (select count(*) from students s where s.class_id = k.id and s.status = 'active') < k.seats) then 'active' else 'requested' end;
    insert into students (class_id, guardian_id, first_name, is_adult, status, joined_at, consent_at, consent_by, contact_name, contact_email)
      values (k.id, auth.uid(), nm, false, st, case when st = 'active' then now() end, now(), left('Parent ' || pn || ' (class link)', 80), pn, em);
    n := n + 1;
  end loop;
  nm := regexp_replace(trim(coalesce(me, '')), '\s+', ' ', 'g');
  if nm <> '' then
    if char_length(nm) > 40 then raise exception 'Please type your name.'; end if;
    if not exists (select 1 from students where class_id = k.id and guardian_id = auth.uid() and is_adult and status in ('requested', 'active')) then
      st := case when k.auto_join and (k.seats is null or (select count(*) from students s where s.class_id = k.id and s.status = 'active') < k.seats) then 'active' else 'requested' end;
      insert into students (class_id, guardian_id, first_name, is_adult, status, joined_at, consent_at, consent_by, contact_email)
        values (k.id, auth.uid(), nm, true, st, case when st = 'active' then now() end, now(), 'Adult student (self, class link)', em);
      n := n + 1;
    end if;
  end if;
  return n;
end $function$;

create or replace function public.find_class(code text)
returns text language plpgsql security definer set search_path = public
as $$
declare c text := lower(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g')); r text;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if (select count(*) from private.code_tries t where t.user_id = auth.uid() and not t.ok and t.at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many wrong codes. Please try again in an hour, or ask your teacher for the class link.'; end if;
  delete from private.code_tries t where t.user_id = auth.uid() and t.at < now() - interval '1 day';
  if char_length(c) >= 8 then
    select k.join_code into r from classes k join groups g on g.id = k.group_id
      where lower(k.join_code) = c and k.archived_at is null and g.approved and g.deleted_at is null and g.suspended_at is null;
  end if;
  insert into private.code_tries (user_id, ok) values (auth.uid(), r is not null);
  return r;
end $$;
revoke all on function public.find_class(text) from public, anon;
grant execute on function public.find_class(text) to authenticated;

create or replace function public.class_preview(code text)
returns table (class_name text, group_name text, teacher_name text, day_of_week smallint, start_time time, kind text, on_date date, art_type text)
language sql stable security definer set search_path = public
as $$
  select k.name, g.name,
         coalesce((select s.name from staff s where s.group_id = g.id and (s.id = k.teacher_staff or (k.teacher_staff is null and s.user_id = k.teacher_id)) and s.role = 'teacher' limit 1), g.teacher_name),
         k.day_of_week, k.start_time, k.kind, k.on_date, coalesce(k.art_type, g.art_type)
  from classes k join groups g on g.id = k.group_id
  where length(coalesce(code, '')) >= 8 and lower(k.join_code) = lower(code) and k.archived_at is null and g.approved and g.deleted_at is null and g.suspended_at is null
$$;
revoke all on function public.class_preview(text) from public;
grant execute on function public.class_preview(text) to anon, authenticated;

-- Move a student to another class in the same school. The school owner or admin, or a teacher of both classes.
create or replace function public.move_student(student uuid, to_class uuid)
returns void language plpgsql security definer set search_path = public
as $$
declare s record; a record; b record;
begin
  select st.id, st.class_id, st.first_name into s from students st where st.id = student and st.status in ('active', 'requested', 'invited', 'consented', 'waiting_consent');
  if not found then raise exception 'This student is not there any more.'; end if;
  select id, group_id, archived_at into a from classes where id = s.class_id;
  if not private.owns_class(a.id) then raise exception 'Only the school or the teacher of both classes can move a student.'; end if;
  select id, group_id, archived_at, kind into b from classes where id = to_class;
  if b.id is null or b.group_id <> a.group_id then raise exception 'Please pick a class in the same school.'; end if;
  if b.archived_at is not null then raise exception 'That class is archived.'; end if;
  if b.id = a.id then raise exception 'The student is already in that class.'; end if;
  if not (private.owns_class(a.id) and private.owns_class(b.id)) then raise exception 'Only the school or the teacher of both classes can move a student.'; end if;
  if exists (select 1 from students x where x.class_id = b.id and x.guardian_id = (select guardian_id from students where id = student)
             and lower(x.first_name) = lower(s.first_name) and x.status in ('active', 'requested') and x.id <> student) then
    raise exception 'This student is already in that class.'; end if;
  update students set class_id = b.id where id = student;
  insert into admin_log (admin_id, action, group_id, note) values (auth.uid(), 'move student', a.group_id, s.first_name || ': ' || a.id || ' to ' || b.id);
end $$;
revoke all on function public.move_student(uuid, uuid) from public;
grant execute on function public.move_student(uuid, uuid) to authenticated;
