-- Stage 48 (20 Dec 2026): lead admin sees one school in full from the Admin page: every class with its schedule and
-- teacher, every student with their last practice, and every teacher or helper (SURESH: "as tier 1 admin I don't see
-- class, student, teacher, schedules, what is missing"). Read-only; lead admin only.
create or replace function public.admin_school_detail(target uuid)
returns jsonb language plpgsql volatile security definer set search_path = public
as $$
declare r jsonb;
begin
  if not private.is_full_admin() then raise exception 'Only the Gurushishya admin can see this.'; end if;
  select jsonb_build_object(
    'classes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', k.id, 'name', k.name, 'kind', k.kind, 'day', k.day_of_week, 'time', k.start_time, 'mins', k.duration_min,
        'on_date', k.on_date, 'art', coalesce(k.art_type, g.art_type), 'art_other', k.art_other, 'seats', k.seats,
        'archived', k.archived_at is not null, 'created', k.created_at,
        'teacher', coalesce((select st.name from staff st where st.id = k.teacher_staff), case when k.teacher_staff is null then g.teacher_name end),
        'students', coalesce((select jsonb_agg(jsonb_build_object(
            'name', s.first_name, 'adult', s.is_adult, 'status', s.status, 'joined', s.joined_at,
            'last', (select max(p.day) from practice_logs p where p.student_id = s.id),
            'week', (select coalesce(sum(p.minutes), 0) from practice_logs p where p.student_id = s.id and p.day > current_date - 7))
          order by s.status desc, s.first_name) from students s where s.class_id = k.id), '[]'::jsonb))
      order by k.archived_at nulls first, k.created_at) from classes k where k.group_id = g.id), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(jsonb_build_object(
        'name', st.name, 'role', st.role, 'email', u.email, 'joined', st.user_id is not null, 'confirmed', st.confirmed,
        'ends_on', st.ends_on, 'since', st.created_at,
        'class', (select k.name from classes k where k.id = st.class_id)) order by st.created_at)
      from staff st left join auth.users u on u.id = st.user_id where st.group_id = g.id), '[]'::jsonb),
    'owner', jsonb_build_object('name', g.teacher_name, 'email', (select email from auth.users where id = g.owner_id),
      'last_sign_in', (select last_sign_in_at from auth.users where id = g.owner_id)),
    'about', jsonb_build_object('bio', g.bio is not null and length(g.bio) > 0, 'location', g.location, 'online', g.is_online))
  into r from groups g where g.id = target;
  if r is null then raise exception 'That school is not there.'; end if;
  insert into admin_log (admin_id, action, group_id) values (auth.uid(), 'viewed school details', target);
  return r;
end $$;
revoke all on function public.admin_school_detail(uuid) from public, anon;
grant execute on function public.admin_school_detail(uuid) to authenticated;
