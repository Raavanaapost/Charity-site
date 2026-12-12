-- APPLIED Dec 11, 2026.
-- Stage 26 (Dec 11, 2026): a school can give a class to a teacher it has invited, even before they join.
-- classes.teacher_staff = the teacher's row in staff (invited or joined). When they accept the invite,
-- the class becomes theirs (teacher_id). Removing a teacher hands their classes back to the owner.

alter table public.classes add column teacher_staff uuid references public.staff on delete set null;
update public.classes k set teacher_staff = s.id from public.staff s
  where s.group_id = k.group_id and s.user_id = k.teacher_id and s.role = 'teacher' and k.teacher_id is not null;

create or replace function public.staff_accept(token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv record; keep uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select s.id, s.group_id, s.role, s.class_id, g.owner_id into inv
    from staff s join groups g on g.id = s.group_id
    where length(coalesce(staff_accept.token, '')) >= 24 and s.token = staff_accept.token and s.user_id is null
      and (s.ends_on is null or s.ends_on >= current_date);
  if not found then raise exception 'This invite is not working any more. Please ask the school for a new one.'; end if;
  if inv.owner_id = auth.uid() then raise exception 'This is your own school. Send this link to the teacher you are inviting.'; end if;
  select s.id into keep from staff s where s.group_id = inv.group_id and s.user_id = auth.uid() and s.role = inv.role
    and s.class_id is not distinct from inv.class_id;
  if keep is not null then
    update classes set teacher_staff = keep, teacher_id = auth.uid() where teacher_staff = inv.id;
    delete from staff where id = inv.id;
    return inv.group_id;
  end if;
  update staff set user_id = auth.uid(), agreed_at = now() where id = inv.id;
  if inv.role = 'teacher' then update classes set teacher_id = auth.uid() where teacher_staff = inv.id; end if;
  return inv.group_id;
end $$;

-- A teacher removed by the school: their classes go back to the owner.
create function private.staff_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'teacher' and old.user_id is not null then
    update classes set teacher_id = null where group_id = old.group_id and teacher_id = old.user_id;
  end if;
  return old;
end $$;
create trigger staff_gone after delete on public.staff for each row execute function private.staff_gone();
