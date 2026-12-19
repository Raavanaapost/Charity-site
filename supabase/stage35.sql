-- Stage 35 (18 Dec 2026): Admin → Accounts shows each account's roles ("Owns Yogasalai", "Teacher at Yogasalai",
-- "Parent of 2", "Student"), so teachers no longer look like empty accounts. Lead admin only.
create or replace function public.admin_account_roles()
returns table (email text, roles text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can see this.'; end if;
  return query
  select u.email::text, nullif(concat_ws(' · ',
      (select string_agg('Owns ' || g.name, ' · ' order by g.name) from groups g where g.owner_id = u.id and g.deleted_at is null),
      (select string_agg(distinct initcap(coalesce(s.role, 'teacher')) || ' at ' || g.name, ' · ') from staff s join groups g on g.id = s.group_id
         where s.user_id = u.id and g.deleted_at is null and (s.ends_on is null or s.ends_on >= current_date)),
      (select case when count(*) filter (where not st.is_adult) > 0 then 'Parent of ' || count(*) filter (where not st.is_adult) end
         from students st where st.guardian_id = u.id and st.status in ('active', 'requested')),
      (select case when count(*) filter (where st.is_adult) > 0 then 'Student' end
         from students st where st.guardian_id = u.id and st.status in ('active', 'requested'))
    ), '')
  from auth.users u;
end $$;
revoke all on function public.admin_account_roles() from public, anon;
grant execute on function public.admin_account_roles() to authenticated;
