-- Stage 43 (19 Dec 2026): test accounts SURESH reuses to test the app (for example raavanaabowling@ and otonus.ai@).
-- The lead admin marks an email as a test account; only those can be erased for good from the admin page,
-- after typing the email again, so a real school or family can never be wiped by mistake.
-- Erasing removes the account with its schools, classes, students and practice; the email can sign up again as new.
create table if not exists private.test_accounts (
  email text primary key check (email = lower(email) and char_length(email) <= 120),
  added_by uuid,
  added_at timestamptz not null default now()
);
revoke all on private.test_accounts from public, anon, authenticated;

create or replace function public.admin_test_accounts()
returns table (email text, added_at timestamptz, signed_up boolean, schools text)
language sql stable security definer set search_path = public
as $$
  select t.email, t.added_at, u.id is not null,
         (select string_agg(g.name, ', ') from groups g where g.owner_id = u.id)
  from private.test_accounts t left join auth.users u on lower(u.email) = t.email
  where private.is_full_admin()
  order by t.added_at
$$;
revoke all on function public.admin_test_accounts() from public, anon;
grant execute on function public.admin_test_accounts() to authenticated;

create or replace function public.admin_set_test_account(target_email text, is_test boolean)
returns void language plpgsql security definer set search_path = public
as $$
declare e text := lower(trim(coalesce(target_email, '')));
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can do this.'; end if;
  if e !~* '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then raise exception 'Please check the email address.'; end if;
  if coalesce(is_test, false) then
    if exists (select 1 from private.admins a join auth.users u on u.id = a.user_id where lower(u.email) = e) then
      raise exception 'An admin account cannot be a test account.'; end if;
    insert into private.test_accounts (email, added_by) values (e, auth.uid()) on conflict (email) do nothing;
  else
    delete from private.test_accounts where email = e;
  end if;
  insert into admin_log (admin_id, action, group_id, note) values (auth.uid(), case when is_test then 'mark test account' else 'unmark test account' end, null, e);
end $$;
revoke all on function public.admin_set_test_account(text, boolean) from public, anon;
grant execute on function public.admin_set_test_account(text, boolean) to authenticated;

create or replace function public.admin_erase_test_account(target_email text, confirm_email text)
returns void language plpgsql security definer set search_path = public
as $$
declare e text := lower(trim(coalesce(target_email, ''))); u record;
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can do this.'; end if;
  if e <> lower(trim(coalesce(confirm_email, ''))) then raise exception 'The email you typed does not match.'; end if;
  if not exists (select 1 from private.test_accounts where email = e) then raise exception 'Only emails marked as test accounts can be erased here.'; end if;
  select id into u from auth.users where lower(email) = e;
  if u.id is null then raise exception 'That email has no account right now. It can sign up as new.'; end if;
  if u.id = auth.uid() or exists (select 1 from private.admins where user_id = u.id) then raise exception 'An admin account cannot be erased here.'; end if;
  insert into admin_log (admin_id, action, group_id, note)
    values (auth.uid(), 'erase test account', null, e || coalesce(' (schools: ' || (select string_agg(name, ', ') from groups where owner_id = u.id) || ')', ''));
  delete from auth.users where id = u.id;   -- its schools, classes, students and practice go with it
end $$;
revoke all on function public.admin_erase_test_account(text, text) from public, anon;
grant execute on function public.admin_erase_test_account(text, text) to authenticated;

-- Marked as test accounts when this was applied (SURESH said he always uses these two to test, 19 Dec 2026):
-- raavanaabowling@gmail.com, otonus.ai@gmail.com
