-- PractySync database (Supabase project "practysync"). Step 1: teacher accounts. Already applied.
-- One account is one thing: a teacher (a row in "teachers") or a family (added in a later step).
-- A new teacher starts un-approved; only the PractySync admin (private.admins) can approve.
create schema if not exists private;
create table private.admins (user_id uuid primary key references auth.users(id) on delete cascade, added_at timestamptz not null default now());
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = (select auth.uid())) $$;
create table public.teachers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  approved boolean not null default false,
  created_at timestamptz not null default now());
alter table public.teachers enable row level security;
create policy "teacher reads own row" on public.teachers for select to authenticated using (user_id = (select auth.uid()) or private.is_admin());
create policy "teacher creates own row" on public.teachers for insert to authenticated with check (user_id = (select auth.uid()) and approved = false);
create policy "teacher renames self" on public.teachers for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create function private.keep_approval() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.approved is distinct from old.approved and coalesce((select auth.role()), '') in ('authenticated', 'anon') and not private.is_admin() then
    new.approved := old.approved;
  end if;
  return new;
end $$;
create trigger teachers_keep_approval before update on public.teachers for each row execute function private.keep_approval();
revoke all on table public.teachers from anon;
grant select, insert, update (name) on table public.teachers to authenticated;
grant usage on schema private to authenticated;
revoke all on all tables in schema private from anon, authenticated;
revoke execute on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;
revoke execute on function private.keep_approval() from public, anon, authenticated;
