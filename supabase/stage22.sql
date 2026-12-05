-- APPLIED Dec 5, 2026.
-- Stage 22: parents approve a child inside the app.
-- When a teacher adds a child with the parent's email, and that email already has a family account,
-- the child shows up in the parent's app as "Approval needed". Approving = giving consent (same as opening the link).
-- A school's own account cannot approve (two-email rule).
create function public.my_pending_children()
returns table (id uuid, first_name text, class_name text, group_name text, teacher_name text, day_of_week smallint, start_time time)
language sql stable security definer set search_path = public as $$
  select s.id, s.first_name, k.name, g.name, g.teacher_name, k.day_of_week, k.start_time
  from students s join classes k on k.id = s.class_id join groups g on g.id = k.group_id
  where auth.uid() is not null and not s.is_adult and s.guardian_id is null
    and s.status in ('waiting_consent', 'consented', 'invited')
    and lower(s.contact_email) = lower(auth.email())
    and g.approved and g.deleted_at is null
  order by s.created_at
$$;

create function public.approve_child(student uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare s record; em text := lower(auth.email());
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if exists (select 1 from groups g where g.owner_id = auth.uid() and g.deleted_at is null) then
    raise exception 'This is a school account. Please use your personal email for your children.';
  end if;
  select st.* into s from students st join classes k on k.id = st.class_id join groups g on g.id = k.group_id
    where st.id = student and not st.is_adult and st.guardian_id is null
      and st.status in ('waiting_consent', 'consented', 'invited') and lower(st.contact_email) = em
      and g.approved and g.deleted_at is null
    for update of st;
  if not found then raise exception 'This request is not available any more. Please ask the teacher.'; end if;
  update students set status = 'active', guardian_id = auth.uid(), joined_at = now(),
    consent_at = coalesce(consent_at, now()), consent_by = left('Parent ' || em || ' (approved in app)', 80)
  where id = s.id;
  return s.id;
end $$;

revoke execute on function public.my_pending_children(), public.approve_child(uuid) from public, anon;
grant execute on function public.my_pending_children(), public.approve_child(uuid) to authenticated;
