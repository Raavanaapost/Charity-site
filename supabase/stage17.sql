-- APPLIED Dec 4, 2026.
-- Stage 17: Decline a registration; Suspend, Delete (restorable for 30 days) and Restore a school.
--   Decline        any admin. The person sees "not approved"; the record is kept.
--   Suspend/Resume lead admin only. The school's page and registration links stop; nothing is lost.
--   Delete         lead admin only, after typing the school's name. Hidden from everyone (the owner too)
--                  for 30 days and restorable, then deleted for good with its classes, students and practice.
-- Every school action is written to the admin log with the school's name.

alter table public.applicants add column decline_note text check (char_length(decline_note) <= 300);
alter table public.groups add column suspended_at timestamptz, add column deleted_at timestamptz;
alter table public.admin_log add column note text check (char_length(note) <= 200);

-- Owners cannot approve, unsuspend or undelete their own school.
create or replace function private.keep_approval() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(), '') in ('authenticated', 'anon') and not private.is_admin() then
    new.approved := old.approved; new.suspended_at := old.suspended_at; new.deleted_at := old.deleted_at;
  end if;
  return new;
end $$;

-- A deleted school is out of the owner's reach (and everyone else's) while it waits to be purged.
create or replace function private.owns_group(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from groups where id = g and owner_id = auth.uid() and deleted_at is null)
$$;
create or replace function private.owns_class(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from classes k join groups g on g.id = k.group_id
                 where k.id = c and g.owner_id = auth.uid() and g.deleted_at is null)
$$;
drop policy "public sees approved groups" on public.groups;
create policy "public sees approved groups" on public.groups for select
  using ((approved or owner_id = auth.uid()) and deleted_at is null);
drop policy "teacher edits own group" on public.groups;
create policy "teacher edits own group" on public.groups for update
  using (owner_id = auth.uid() and deleted_at is null) with check (owner_id = auth.uid());
drop policy "teacher deletes own group" on public.groups;
create policy "teacher deletes own group" on public.groups for delete
  using (owner_id = auth.uid() and deleted_at is null);
drop policy "public sees timetable of approved groups" on public.classes;
create policy "public sees timetable of approved groups" on public.classes for select using (
  exists (select 1 from groups g where g.id = classes.group_id and (g.approved or g.owner_id = auth.uid()) and g.deleted_at is null)
  or private.in_class(id));

-- ---------- Registrations ----------
create or replace function public.admin_set_applicant(target uuid, approve boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can do this.'; end if;
  update applicants set status = case when approve then 'approved' else 'pending' end, decline_note = null, decided_at = now()
    where user_id = target;
  if not found then raise exception 'That registration was not found.'; end if;
  return true;
end $$;

create function public.admin_decline_applicant(target uuid, note text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can do this.'; end if;
  update applicants set status = 'declined', decline_note = left(nullif(trim(coalesce(note, '')), ''), 300), decided_at = now()
    where user_id = target;
  if not found then raise exception 'That registration was not found.'; end if;
  return true;
end $$;

drop function public.admin_applicants();
create function public.admin_applicants()
returns table (user_id uuid, name text, email text, phone text, status text, created_at timestamptz, schools integer, decline_note text, decided_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can see this.'; end if;
  return query select a.user_id, a.name, u.email::text, a.phone, a.status, a.created_at,
      (select count(*)::int from groups g where g.owner_id = a.user_id and g.deleted_at is null), a.decline_note, a.decided_at
    from applicants a join auth.users u on u.id = a.user_id
    order by (a.status = 'pending') desc, a.created_at desc;
end $$;

-- ---------- Schools ----------
create function public.admin_suspend_school(target uuid, suspend boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can do this.'; end if;
  update groups set suspended_at = case when suspend then now() else null end, approved = not suspend
    where id = target and deleted_at is null returning name into nm;
  if nm is null then raise exception 'That school was not found.'; end if;
  insert into admin_log (admin_id, action, group_id, note)
    values (auth.uid(), case when suspend then 'suspend school' else 'resume school' end, target, left(nm, 200));
  return suspend;
end $$;

create function public.admin_delete_school(target uuid, confirm_name text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can do this.'; end if;
  select name into nm from groups where id = target and deleted_at is null;
  if nm is null then raise exception 'That school was not found.'; end if;
  if lower(trim(coalesce(confirm_name, ''))) <> lower(trim(nm)) then
    raise exception 'The name you typed does not match the school''s name.';
  end if;
  update groups set deleted_at = now(), approved = false, suspended_at = coalesce(suspended_at, now()) where id = target;
  insert into admin_log (admin_id, action, group_id, note) values (auth.uid(), 'delete school', target, left(nm, 200));
  return now() + interval '30 days';
end $$;

-- Restoring brings the school back suspended, so the admin resumes it on purpose.
create function public.admin_restore_school(target uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can do this.'; end if;
  update groups set deleted_at = null where id = target and deleted_at is not null returning name into nm;
  if nm is null then raise exception 'That school was not found.'; end if;
  insert into admin_log (admin_id, action, group_id, note) values (auth.uid(), 'restore school', target, left(nm, 200));
  return true;
end $$;

-- Permanently removes schools deleted more than 30 days ago. Runs when the lead admin opens the admin page.
create function public.admin_purge_deleted() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  if not private.is_full_admin() then return 0; end if;
  for r in select id, name from groups where deleted_at < now() - interval '30 days' loop
    insert into admin_log (admin_id, action, group_id, note) values (auth.uid(), 'purged school', null, left(r.name, 200));
    delete from groups where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

drop function public.admin_groups();
create function public.admin_groups()
returns table (id uuid, name text, slug text, art_type text, teacher_name text, owner_email text, approved boolean,
               created_at timestamptz, classes integer, students integer, plan text, features jsonb, phone text,
               suspended_at timestamptz, deleted_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can see this.'; end if;
  return query
    select g.id, g.name, g.slug, g.art_type, g.teacher_name, u.email::text, g.approved, g.created_at,
           (select count(*)::int from classes k where k.group_id = g.id),
           (select count(*)::int from students s join classes k on k.id = s.class_id where k.group_id = g.id),
           g.plan, g.features, p.phone, g.suspended_at, g.deleted_at
    from groups g left join auth.users u on u.id = g.owner_id left join group_private p on p.group_id = g.id
    order by g.approved, g.created_at desc;
end $$;

revoke execute on function public.admin_applicants(), public.admin_decline_applicant(uuid, text), public.admin_suspend_school(uuid, boolean),
  public.admin_delete_school(uuid, text), public.admin_restore_school(uuid), public.admin_purge_deleted(), public.admin_groups() from public, anon;
grant execute on function public.admin_applicants(), public.admin_decline_applicant(uuid, text), public.admin_suspend_school(uuid, boolean),
  public.admin_delete_school(uuid, text), public.admin_restore_school(uuid), public.admin_purge_deleted(), public.admin_groups() to authenticated;

-- The log shows the school's name even after the school is gone.
create or replace function public.admin_log_list()
returns table (email text, action text, school text, at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_full_admin() then raise exception 'Only the Gurushishya admin can see this.'; end if;
  return query select u.email::text, l.action, coalesce(g.name, l.note), l.at from admin_log l
    left join auth.users u on u.id = l.admin_id left join groups g on g.id = l.group_id
    order by l.at desc limit 50;
end $$;
