-- Stage 15: admin tiers, and a private phone number for each school.
--   Tier 1 (full admin): sees everything (view only), sets plans and features, sees who has signed up.
--   Tier 2 (approver):   sees the list of schools with the owner's email and phone, and approves them. Nothing else.
alter table private.admins add column tier smallint not null default 2 check (tier in (1, 2));
update private.admins set tier = 1 where user_id = (select id from auth.users where email = 'sure.ganes@gmail.com');

create function private.is_full_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from private.admins where user_id = auth.uid() and tier = 1)
$$;

create function public.admin_tier() returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((select tier::int from private.admins where user_id = auth.uid()), 0)
$$;
revoke execute on function public.admin_tier() from public, anon;
grant execute on function public.admin_tier() to authenticated;

-- Reading everything is for the full admin only.
alter policy "admin reads all" on public.groups using (private.is_full_admin());
alter policy "admin reads all" on public.classes using (private.is_full_admin());
alter policy "admin reads all" on public.class_links using (private.is_full_admin());
alter policy "admin reads all" on public.students using (private.is_full_admin());
alter policy "admin reads all" on public.practice_logs using (private.is_full_admin());
alter policy "admin reads all" on public.practice_tasks using (private.is_full_admin());
alter policy "admin reads all" on public.chat_messages using (private.is_full_admin());
alter policy "admin reads all" on public.teacher_notes using (private.is_full_admin());
alter policy "admin reads all" on public.enquiries using (private.is_full_admin());
alter policy "admin reads all" on public.buddies using (private.is_full_admin());
alter policy "admin reads all" on public.profiles using (private.is_full_admin());
alter policy "admins read the log" on public.admin_log using (private.is_full_admin());

-- These admin functions become full-admin only (same code, stricter check).
do $$
declare f regprocedure;
begin
  foreach f in array array[
    'public.admin_accounts()'::regprocedure, 'public.admin_students()'::regprocedure,
    'public.admin_practice(uuid,date)'::regprocedure, 'public.admin_log_list()'::regprocedure,
    'public.admin_note(text,uuid)'::regprocedure, 'public.admin_set_school(uuid,text,jsonb)'::regprocedure,
    'private.keep_plan()'::regprocedure]
  loop
    execute replace(pg_get_functiondef(f), 'private.is_admin()', 'private.is_full_admin()');
  end loop;
end $$;

-- A school's phone number, kept out of the public school record. The owner and the admins can see it.
create table public.group_private (
  group_id uuid primary key references public.groups on delete cascade,
  phone text check (phone ~ '^[+]?[0-9 ().-]{7,20}$'),
  updated_at timestamptz not null default now()
);
alter table public.group_private enable row level security;
create policy "owner keeps school phone" on public.group_private for all
  using (private.owns_group(group_id)) with check (private.owns_group(group_id));
create policy "admins see school phone" on public.group_private for select using (private.is_admin());
revoke all on table public.group_private from anon;

drop function public.admin_groups();
create function public.admin_groups()
returns table (id uuid, name text, slug text, art_type text, teacher_name text, owner_email text, approved boolean,
               created_at timestamptz, classes integer, students integer, plan text, features jsonb, phone text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can see this.'; end if;
  return query
    select g.id, g.name, g.slug, g.art_type, g.teacher_name, u.email::text, g.approved, g.created_at,
           (select count(*)::int from classes k where k.group_id = g.id),
           (select count(*)::int from students s join classes k on k.id = s.class_id where k.group_id = g.id),
           g.plan, g.features, p.phone
    from groups g left join auth.users u on u.id = g.owner_id left join group_private p on p.group_id = g.id
    order by g.approved, g.created_at desc;
end $$;
revoke execute on function public.admin_groups() from public, anon;
grant execute on function public.admin_groups() to authenticated;
