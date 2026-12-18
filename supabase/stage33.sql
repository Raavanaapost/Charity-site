-- Stage 33 (18 Dec 2026): the admin can remove an account, with 30 days to restore (like Google Workspace and Microsoft 365).
-- Remove: the admin types the account's email to confirm. The person is signed out and cannot sign in; nothing is deleted yet.
-- Restore: within 30 days, everything comes back as it was.
-- After 30 days admin_purge_deleted() deletes the account for good (with its own children's records and practice).
-- An account that still runs a school cannot be removed: delete the school first (schools have their own 30-day restore).
create table if not exists private.removed_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  removed_at timestamptz not null default now(),
  removed_by uuid
);
revoke all on private.removed_accounts from public, anon, authenticated;

create or replace function public.admin_remove_account(target_email text, confirm_email text)
returns timestamptz language plpgsql security definer set search_path = public
as $$
declare u record; school text;
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can do this.'; end if;
  if lower(trim(coalesce(confirm_email, ''))) <> lower(trim(coalesce(target_email, ''))) then
    raise exception 'The email you typed does not match.'; end if;
  select id, email into u from auth.users where lower(email) = lower(trim(target_email));
  if u.id is null then raise exception 'That account was not found.'; end if;
  if u.id = auth.uid() then raise exception 'You cannot remove your own admin account.'; end if;
  if exists (select 1 from private.admins where user_id = u.id) then raise exception 'This account is a Gurushishya admin and cannot be removed here.'; end if;
  if exists (select 1 from private.removed_accounts where user_id = u.id) then raise exception 'This account is already removed.'; end if;
  select name into school from groups where owner_id = u.id and deleted_at is null limit 1;
  if school is not null then raise exception 'This account runs the school "%". Delete that school first (it can be restored for 30 days).', school; end if;
  insert into private.removed_accounts (user_id, email, removed_by) values (u.id, u.email, auth.uid());
  update auth.users set banned_until = 'infinity' where id = u.id;      -- cannot sign in
  delete from auth.sessions where user_id = u.id;                        -- signed out everywhere
  insert into admin_log (admin_id, action, group_id, note) values (auth.uid(), 'remove account', null, left(u.email, 200));
  return now() + interval '30 days';
end $$;

create or replace function public.admin_restore_account(target_email text)
returns boolean language plpgsql security definer set search_path = public
as $$
declare uid uuid; em text;
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can do this.'; end if;
  delete from private.removed_accounts where lower(email) = lower(trim(target_email)) returning user_id, email into uid, em;
  if uid is null then raise exception 'That removed account was not found.'; end if;
  update auth.users set banned_until = null where id = uid;
  insert into admin_log (admin_id, action, group_id, note) values (auth.uid(), 'restore account', null, left(em, 200));
  return true;
end $$;

create or replace function public.admin_removed_accounts()
returns table (email text, removed_at timestamptz, restore_until timestamptz)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not private.is_full_admin() then raise exception 'Only the Gurushishya admin can see this.'; end if;
  return query select r.email, r.removed_at, r.removed_at + interval '30 days' from private.removed_accounts r order by r.removed_at desc;
end $$;

-- Purge also deletes accounts removed over 30 days ago.
create or replace function public.admin_purge_deleted()
returns integer language plpgsql security definer set search_path = public
as $$
declare r record; n integer := 0;
begin
  if not private.is_full_admin() then return 0; end if;
  for r in select id, name from groups where deleted_at < now() - interval '30 days' loop
    insert into admin_log (admin_id, action, group_id, note) values (auth.uid(), 'purged school', null, left(r.name, 200));
    delete from groups where id = r.id;
    n := n + 1;
  end loop;
  for r in select user_id, email from private.removed_accounts where removed_at < now() - interval '30 days' loop
    insert into admin_log (admin_id, action, group_id, note) values (auth.uid(), 'purged account', null, left(r.email, 200));
    delete from auth.users where id = r.user_id;
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.admin_remove_account(text, text), public.admin_restore_account(text), public.admin_removed_accounts() from public, anon;
grant execute on function public.admin_remove_account(text, text), public.admin_restore_account(text), public.admin_removed_accounts() to authenticated;
