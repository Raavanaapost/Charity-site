-- Stage 47 (19 Dec 2026): the lead Gurushishya admin sees every waiting student request in every school, and can approve
-- or decline it on the teacher's behalf (SURESH: "as tier 1 admin I should have the overall view and approve").
-- Like a Google Workspace admin, who can see and manage every class's members. Each admin answer is written in admin_log.
create or replace function public.admin_join_requests()
returns table (id uuid, first_name text, is_adult boolean, class_name text, group_name text, teacher_name text,
               contact_name text, contact_email text, contact_phone text, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select s.id, s.first_name, s.is_adult, k.name, g.name,
         coalesce((select st.name from staff st where st.group_id = g.id and (st.id = k.teacher_staff or (k.teacher_staff is null and st.user_id = k.teacher_id)) and st.role = 'teacher' limit 1), g.teacher_name),
         s.contact_name, s.contact_email, s.contact_phone, s.created_at
  from students s join classes k on k.id = s.class_id join groups g on g.id = k.group_id
  where private.is_full_admin() and s.status = 'requested' and g.deleted_at is null
  order by s.created_at
$$;
revoke all on function public.admin_join_requests() from public, anon;
grant execute on function public.admin_join_requests() to authenticated;

create or replace function public.answer_join(student uuid, approve boolean)
returns void language plpgsql security definer set search_path = public
as $function$
declare k record; adm boolean := false; s record;
begin
  select st.id, st.first_name, st.class_id into s from students st where st.id = student and st.status = 'requested';
  if not found then raise exception 'This request is not there any more.'; end if;
  if not private.owns_class(s.class_id) then
    if private.is_full_admin() then adm := true;
    else raise exception 'Only this class''s teacher or the school can answer this request.'; end if;
  end if;
  if coalesce(approve, false) then
    select c.id, c.seats, c.group_id into k from classes c where c.id = s.class_id;
    if k.seats is not null and (select count(*) from students x where x.class_id = k.id and x.status = 'active') >= k.seats then
      raise exception 'All places are taken. Add more places to the workshop first.'; end if;
    update students set status = 'active', joined_at = now() where id = student;
  else
    select c.id, c.group_id into k from classes c where c.id = s.class_id;
    delete from students where id = student;
  end if;
  if adm then
    insert into admin_log (admin_id, action, group_id, note)
      values (auth.uid(), case when approve then 'approve student request (admin)' else 'decline student request (admin)' end, k.group_id, left(s.first_name, 80));
  end if;
end $function$;
