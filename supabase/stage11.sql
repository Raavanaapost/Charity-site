-- Stage 11: per-school plan and feature switches, set only by the Gurushishya admin.
--   plan      free / trial / paid (a label for now; payments come later)
--   features  on/off switches, e.g. {"buddies": false, "team": true}. A switch that is not set uses the app's default,
--             so every school keeps working exactly as before until the admin changes something.
-- Only adds; nothing existing changes.

alter table public.groups add column plan text not null default 'free' check (plan in ('free', 'trial', 'paid'));
alter table public.groups add column features jsonb not null default '{}'::jsonb check (jsonb_typeof(features) = 'object');

-- Teachers cannot change their own plan or switches; only the admin can.
create function private.keep_plan() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(), '') in ('authenticated', 'anon') and not private.is_admin() then
    if tg_op = 'INSERT' then
      new.plan := 'free'; new.features := '{}'::jsonb;
    else
      new.plan := old.plan; new.features := old.features;
    end if;
  end if;
  return new;
end $$;
create trigger groups_keep_plan before insert or update on public.groups
  for each row execute function private.keep_plan();

-- The admin list now also returns each school's plan and switches.
drop function public.admin_groups();
create function public.admin_groups()
returns table (id uuid, name text, slug text, art_type text, teacher_name text, owner_email text, approved boolean,
               created_at timestamptz, classes integer, students integer, plan text, features jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can see this.'; end if;
  return query
    select g.id, g.name, g.slug, g.art_type, g.teacher_name, u.email::text, g.approved, g.created_at,
           (select count(*)::int from classes k where k.group_id = g.id),
           (select count(*)::int from students s join classes k on k.id = s.class_id where k.group_id = g.id),
           g.plan, g.features
    from groups g left join auth.users u on u.id = g.owner_id
    order by g.approved, g.created_at desc;
end $$;

create function public.admin_set_school(group_id uuid, plan text, features jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can do this.'; end if;
  if plan not in ('free', 'trial', 'paid') then raise exception 'Unknown plan.'; end if;
  if jsonb_typeof(features) <> 'object' then raise exception 'Switches must be a list of names.'; end if;
  update groups g set plan = admin_set_school.plan, features = admin_set_school.features where g.id = admin_set_school.group_id;
  if not found then raise exception 'That school was not found.'; end if;
  return true;
end $$;

revoke execute on function public.admin_groups(), public.admin_set_school(uuid, text, jsonb) from public, anon;
grant execute on function public.admin_groups(), public.admin_set_school(uuid, text, jsonb) to authenticated;
