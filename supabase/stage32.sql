-- Stage 32 (18 Dec 2026): class links stay private.
-- Before: anyone could read every weekly class's join code from the public timetable, and so send join requests.
-- Now: join_code can't be read directly by visitors or signed-in people. It comes only from class_codes():
--   the school owner, a class's teacher or helper, the school's office admin, and the Gurushishya admin get their classes' codes;
--   workshop codes stay public (they go on posters). Everything else in classes reads as before.
revoke select on public.classes from anon, authenticated;
grant select (id, group_id, name, day_of_week, start_time, duration_min, created_at, rec_max_sec, teacher_id, teacher_staff,
              kind, on_date, end_date, place, details, seats) on public.classes to anon, authenticated;

create or replace function public.class_codes(gid uuid)
returns table (id uuid, join_code text)
language sql stable security definer set search_path = public
as $$
  select c.id, c.join_code from classes c join groups g on g.id = c.group_id
  where c.group_id = gid and g.deleted_at is null and (
        private.owns_class(c.id)
     or private.is_full_admin()
     or exists (select 1 from staff s where s.group_id = c.group_id and s.user_id = auth.uid() and s.role = 'admin' and s.confirmed
                  and (s.ends_on is null or s.ends_on >= current_date))
     or (c.kind = 'workshop' and g.approved and g.suspended_at is null))
$$;
revoke all on function public.class_codes(uuid) from public;
grant execute on function public.class_codes(uuid) to anon, authenticated;
