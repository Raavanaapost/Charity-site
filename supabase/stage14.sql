-- Stage 14: the Gurushishya admin can read everything (view only), and every time an admin opens a school it is recorded.
-- Admins still change only what they could before (approve, plan and features, delete). Schools keep control of their own data.
create policy "admin reads all" on public.groups for select using (private.is_admin());
create policy "admin reads all" on public.classes for select using (private.is_admin());
create policy "admin reads all" on public.class_links for select using (private.is_admin());
create policy "admin reads all" on public.students for select using (private.is_admin());
create policy "admin reads all" on public.practice_logs for select using (private.is_admin());
create policy "admin reads all" on public.practice_tasks for select using (private.is_admin());
create policy "admin reads all" on public.chat_messages for select using (private.is_admin());
create policy "admin reads all" on public.teacher_notes for select using (private.is_admin());
create policy "admin reads all" on public.enquiries for select using (private.is_admin());
create policy "admin reads all" on public.buddies for select using (private.is_admin());
create policy "admin reads all" on public.profiles for select using (private.is_admin());

-- Record of admin views, visible to every admin, so admins keep each other in check.
create table public.admin_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null default auth.uid() references auth.users on delete cascade,
  action text not null check (char_length(action) <= 60),
  group_id uuid references public.groups on delete set null,
  at timestamptz not null default now()
);
alter table public.admin_log enable row level security;
create policy "admins read the log" on public.admin_log for select using (private.is_admin());
revoke all on table public.admin_log from anon;

create function public.admin_note(action text, target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can do this.'; end if;
  insert into admin_log (admin_id, action, group_id) values (auth.uid(), left(admin_note.action, 60), target);
end $$;

create function public.admin_log_list() returns table (email text, action text, school text, at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can see this.'; end if;
  return query select u.email::text, l.action, g.name, l.at from admin_log l
    left join auth.users u on u.id = l.admin_id left join groups g on g.id = l.group_id
    order by l.at desc limit 50;
end $$;
revoke execute on function public.admin_note(text, uuid), public.admin_log_list() from public, anon;
grant execute on function public.admin_note(text, uuid), public.admin_log_list() to authenticated;
