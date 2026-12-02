-- Stage 16 (NOT APPLIED YET: the approval prompt timed out on Dec 2, 2026).
-- A teacher registers first (name, email, mobile). An admin confirms the person. Only then can they set up a school.
create table public.applicants (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (phone ~ '^[+]?[0-9 ().-]{7,20}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  agreed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
alter table public.applicants enable row level security;
create policy "person registers themselves" on public.applicants for insert
  with check (user_id = auth.uid() and status = 'pending' and decided_at is null);
create policy "person or admin sees registration" on public.applicants for select
  using (user_id = auth.uid() or private.is_admin());
revoke all on table public.applicants from anon;

-- May this person set up a school? Yes once an admin has confirmed them, or if they already run an approved school.
create function private.may_start_school() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from applicants where user_id = auth.uid() and status = 'approved')
      or exists (select 1 from groups where owner_id = auth.uid() and approved)
$$;

drop policy "teacher creates own group" on public.groups;
create policy "teacher creates own group" on public.groups for insert
  with check (owner_id = auth.uid() and agreed_at is not null and private.may_start_school());

-- A confirmed person's school is live straight away (the person was checked, so the school is not checked a second time).
create function private.auto_approve() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(), '') in ('authenticated', 'anon') then new.approved := private.may_start_school(); end if;
  return new;
end $$;
create trigger groups_auto_approve before insert on public.groups
  for each row execute function private.auto_approve();

create function public.admin_applicants()
returns table (user_id uuid, name text, email text, phone text, status text, created_at timestamptz, schools integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can see this.'; end if;
  return query select a.user_id, a.name, u.email::text, a.phone, a.status, a.created_at,
      (select count(*)::int from groups g where g.owner_id = a.user_id)
    from applicants a join auth.users u on u.id = a.user_id
    order by (a.status = 'pending') desc, a.created_at desc;
end $$;

create function public.admin_set_applicant(target uuid, approve boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Only the Gurushishya admin can do this.'; end if;
  update applicants set status = case when approve then 'approved' else 'pending' end, decided_at = now() where user_id = target;
  if not found then raise exception 'That registration was not found.'; end if;
  return true;
end $$;
revoke execute on function public.admin_applicants(), public.admin_set_applicant(uuid, boolean) from public, anon;
grant execute on function public.admin_applicants(), public.admin_set_applicant(uuid, boolean) to authenticated;
