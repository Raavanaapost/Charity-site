-- Stage 13: the Gurushishya admin can see practice for every school (who practised, which days, how long).
create function public.admin_practice(target uuid, since date)
returns table (student_id uuid, first_name text, class_name text, is_adult boolean, status text, day date, minutes integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can see this.'; end if;
  return query
    select s.id, s.first_name, k.name, s.is_adult, s.status, l.day, coalesce(l.minutes, 0)::int
    from students s join classes k on k.id = s.class_id
    left join practice_logs l on l.student_id = s.id and l.day >= since
    where k.group_id = target
    order by s.first_name, l.day;
end $$;
revoke execute on function public.admin_practice(uuid, date) from public, anon;
grant execute on function public.admin_practice(uuid, date) to authenticated;
