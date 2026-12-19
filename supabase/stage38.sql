-- Stage 38 (19 Dec 2026): "Students join right away" switch for each class, like Google Classroom.
-- Off by default: the teacher approves each person who joins by link or code (as before).
-- On: people who join with the link or code are in the class straight away. If a workshop is full they still wait.
-- Only the lead Gurushishya admin (SURESH) can turn it on (SURESH, 19 Dec 2026: "All the approval has to go through me").
-- The school owner or admin, or the class's own teacher, can turn it off. Each change is recorded in admin_log.
-- Also (SURESH, 19 Dec 2026): a child's full name is allowed; the first-name-only rule is removed from joining and registering.
alter table public.classes add column if not exists auto_join boolean not null default false;
grant select (auto_join) on public.classes to anon, authenticated;

create or replace function public.set_class_auto_join(class uuid, turn_on boolean)
returns void language plpgsql security definer set search_path = public
as $$
declare k record;
begin
  select c.id, c.group_id, c.teacher_id, c.teacher_staff into k from classes c where c.id = class;
  if not found then raise exception 'This class is not there any more.'; end if;
  if coalesce(turn_on, false) and not private.is_full_admin() then
    raise exception 'Only Gurushishya can turn this on. Please ask us.'; end if;
  if not (private.is_full_admin() or private.owns_group(k.group_id)
          or (private.owns_class(k.id) and (k.teacher_id = auth.uid()
              or exists (select 1 from staff s where s.id = k.teacher_staff and s.user_id = auth.uid() and s.role = 'teacher')))) then
    raise exception 'Only the school or this class''s teacher can change this.'; end if;
  update classes set auto_join = coalesce(turn_on, false) where id = class;
  insert into admin_log (admin_id, action, group_id, note)
    values (auth.uid(), case when turn_on then 'class join right away on' else 'class join right away off' end, k.group_id, class::text);
end $$;
revoke all on function public.set_class_auto_join(uuid, boolean) from public;
grant execute on function public.set_class_auto_join(uuid, boolean) to authenticated;

-- The join page needs to know whether people join right away, to say so.
drop function if exists public.class_link_info(text);
create function public.class_link_info(code text)
returns table(class_name text, group_name text, teacher_name text, day_of_week smallint, start_time time, duration_min smallint, kind text,
              on_date date, end_date date, place text, details text, is_full boolean, is_over boolean, auto_join boolean)
language sql stable security definer set search_path = public
as $$
  select k.name, g.name, coalesce((select s.name from staff s where s.group_id = g.id and (s.id = k.teacher_staff or (k.teacher_staff is null and s.user_id = k.teacher_id)) and s.role = 'teacher' limit 1), g.teacher_name),
         k.day_of_week, k.start_time, k.duration_min, k.kind, k.on_date, k.end_date, k.place, k.details,
         k.seats is not null and (select count(*) from students s where s.class_id = k.id and s.status = 'active') >= k.seats,
         k.kind = 'workshop' and coalesce(k.end_date, k.on_date) < current_date,
         k.auto_join
  from classes k join groups g on g.id = k.group_id
  where length(coalesce(code, '')) >= 8 and k.join_code = code and g.approved and g.deleted_at is null and g.suspended_at is null
$$;
grant execute on function public.class_link_info(text) to anon, authenticated;

-- Joining by link or code: straight in when the class has "join right away" on and has room; otherwise the teacher approves.
create or replace function public.request_join(code text, kids text[], me text, parent_name text, agree boolean)
returns integer language plpgsql security definer set search_path = public
as $function$
declare k record; nm text; n integer := 0; em text := lower(auth.email()); pn text := left(trim(coalesce(parent_name, '')), 80); st text;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select c.id, c.group_id, c.auto_join, c.seats into k from classes c join groups g on g.id = c.group_id
    where length(coalesce(code, '')) >= 8 and c.join_code = code and g.approved and g.deleted_at is null and g.suspended_at is null;
  if not found then raise exception 'This class link is not working any more. Please ask the teacher for a new one.'; end if;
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

-- Registering from a teacher's invite link: a child's full name is allowed now.
create or replace function public.register_student(token text, student_name text, email text, phone text, agree boolean)
returns uuid language plpgsql security definer set search_path = public
as $function$
declare
  s record;
  nm text := regexp_replace(trim(coalesce(student_name, '')), '\s+', ' ', 'g');
  em text := nullif(lower(trim(coalesce(email, ''))), '');
  ph text := nullif(trim(coalesce(phone, '')), '');
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select st.* into s from students st join classes k on k.id = st.class_id join groups g on g.id = k.group_id
    where length(coalesce(token, '')) >= 24 and (st.consent_token = token or st.join_token = token) and g.approved
    for update of st;
  if not found then raise exception 'This link is not working. Please ask the teacher for a new one.'; end if;
  if s.status = 'active' then
    if s.guardian_id = auth.uid() then return s.id; end if;
    raise exception 'This link has already been used. Please ask the teacher for a new one.';
  end if;
  if s.status = 'declined' then raise exception 'This link was turned down. Please ask the teacher for a new one.'; end if;
  if not coalesce(agree, false) then raise exception 'Please tick the box to give consent.'; end if;
  if char_length(nm) < 1 or char_length(nm) > 40 then raise exception 'Please type the student''s name.'; end if;
  if em is null or char_length(em) > 120 or em !~* '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then
    raise exception 'Please check the email address.'; end if;
  if ph is not null and ph !~ '^[+]?[0-9 ().-]{7,20}$' then raise exception 'Please check the mobile number.'; end if;
  update students set
    first_name = nm, contact_email = em, contact_phone = coalesce(ph, s.contact_phone),
    status = 'active', guardian_id = auth.uid(), joined_at = now(),
    consent_at = coalesce(consent_at, now()),
    consent_by = left(case when s.is_adult then 'Adult student (self)'
                           else coalesce(nullif(s.consent_by, ''), 'Parent ' || em) end, 80)
  where id = s.id;
  return s.id;
end $function$;
