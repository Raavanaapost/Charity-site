-- =====================================================================
-- Change 11: the admin can delete an account or a school from the Admin page.
-- Deleting an account removes everything that belongs to it (its school, classes,
-- students, practice, chat). An admin account can never be deleted this way.
-- =====================================================================

create function public.admin_delete_account(target_email text) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid; em text := lower(trim(coalesce(target_email, '')));
begin
  if not private.is_admin() then raise exception 'Only the admin can do this.'; end if;
  select id into u from auth.users where lower(email) = em;
  if u is null then raise exception 'That account was not found.'; end if;
  if exists (select 1 from private.admins where user_id = u) then raise exception 'An admin account cannot be deleted here.'; end if;
  delete from auth.users where id = u;
  return em;
end $$;

create function public.admin_delete_group(target uuid) returns text
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if not private.is_admin() then raise exception 'Only the admin can do this.'; end if;
  delete from groups where id = target returning name into nm;
  if nm is null then raise exception 'That school was not found.'; end if;
  return nm;
end $$;
revoke execute on function public.admin_delete_account(text), public.admin_delete_group(uuid) from public, anon;
grant execute on function public.admin_delete_account(text), public.admin_delete_group(uuid) to authenticated;
