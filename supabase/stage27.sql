-- APPLIED Dec 11, 2026.
-- Stage 27 (Dec 11, 2026): Workshops. A school lists one-off workshops beside its weekly classes.
-- A workshop is a row in classes with kind = 'workshop': a date (and an end date if it runs several days),
-- a start time and length, a place, details and an optional number of places. People sign up with the
-- workshop's link (the same class link and consent as classes) and the school or the workshop's teacher approves.

alter table public.classes add column kind text not null default 'class' check (kind in ('class', 'workshop'));
alter table public.classes add column on_date date;
alter table public.classes add column end_date date;
alter table public.classes add column place text check (place is null or char_length(place) <= 160);
alter table public.classes add column details text check (details is null or char_length(details) <= 2000);
alter table public.classes add column seats smallint check (seats is null or seats between 1 and 1000);
alter table public.classes add constraint classes_workshop_dates check (
  kind = 'class' or (on_date is not null and (end_date is null or end_date >= on_date)));
-- Workshops can run longer than a class (up to 12 hours a day).
alter table public.classes drop constraint classes_duration_min_check;
alter table public.classes add constraint classes_duration_min_check check (duration_min between 10 and 720);

-- The link page shows a workshop's date, place and details.
drop function if exists public.class_link_info(text);
create function public.class_link_info(code text)
returns table (class_name text, group_name text, teacher_name text, day_of_week smallint, start_time time, duration_min smallint,
               kind text, on_date date, end_date date, place text, details text, is_full boolean, is_over boolean)
language sql stable security definer set search_path = public as $$
  select k.name, g.name, coalesce((select s.name from staff s where s.group_id = g.id and (s.id = k.teacher_staff or (k.teacher_staff is null and s.user_id = k.teacher_id)) and s.role = 'teacher' limit 1), g.teacher_name),
         k.day_of_week, k.start_time, k.duration_min, k.kind, k.on_date, k.end_date, k.place, k.details,
         k.seats is not null and (select count(*) from students s where s.class_id = k.id and s.status = 'active') >= k.seats,
         k.kind = 'workshop' and coalesce(k.end_date, k.on_date) < current_date
  from classes k join groups g on g.id = k.group_id
  where length(coalesce(code, '')) >= 8 and k.join_code = code and g.approved and g.deleted_at is null and g.suspended_at is null
$$;
revoke execute on function public.class_link_info(text) from public;
grant execute on function public.class_link_info(text) to anon, authenticated;

-- No sign-ups after a workshop has finished.
create function private.workshop_open() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'requested' and exists (select 1 from classes k where k.id = new.class_id and k.kind = 'workshop'
       and coalesce(k.end_date, k.on_date) < current_date) then
    raise exception 'This workshop has already finished.';
  end if;
  return new;
end $$;
create trigger students_workshop_open before insert on public.students for each row execute function private.workshop_open();

-- Approving: a workshop with a number of places stops when it is full.
create or replace function public.answer_join(student uuid, approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare k record;
begin
  if not exists (select 1 from students s where s.id = student and s.status = 'requested') then
    raise exception 'This request is not there any more.'; end if;
  if not exists (select 1 from students s where s.id = student and private.owns_class(s.class_id)) then
    raise exception 'Only this class''s teacher or the school can answer this request.'; end if;
  if coalesce(approve, false) then
    select c.id, c.seats into k from classes c join students s on s.class_id = c.id where s.id = student;
    if k.seats is not null and (select count(*) from students s where s.class_id = k.id and s.status = 'active') >= k.seats then
      raise exception 'All places are taken. Add more places to the workshop first.'; end if;
    update students set status = 'active', joined_at = now() where id = student;
  else
    delete from students where id = student;
  end if;
end $$;
