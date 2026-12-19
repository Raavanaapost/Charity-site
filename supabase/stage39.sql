-- Stage 39 (19 Dec 2026): a paused or deleted school can ask Gurushishya to bring it back (SURESH: "it should come to us").
-- Like Shopify or Google Workspace: the owner taps "Ask to reactivate", the lead admin sees the request and says yes or no.
-- A deleted school can be brought back only within its 30 days, before it is removed for good.
create table if not exists public.reactivation_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  answered_by uuid,
  approved boolean
);
create unique index if not exists reactivation_one_open on public.reactivation_requests(group_id) where answered_at is null;
alter table public.reactivation_requests enable row level security;
revoke all on public.reactivation_requests from anon, authenticated;
grant select on public.reactivation_requests to authenticated;
drop policy if exists "owner sees own requests" on public.reactivation_requests;
create policy "owner sees own requests" on public.reactivation_requests for select to authenticated using (user_id = auth.uid());
drop policy if exists "admin sees requests" on public.reactivation_requests;
create policy "admin sees requests" on public.reactivation_requests for select to authenticated using (private.is_full_admin());

create or replace function public.request_reactivation(gid uuid, note text)
returns void language plpgsql security definer set search_path = public
as $$
declare g record;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into g from groups where id = gid and owner_id = auth.uid();
  if not found then raise exception 'Only the school''s owner can ask for this.'; end if;
  if g.deleted_at is null and g.suspended_at is null then raise exception 'Your school is already running.'; end if;
  if exists (select 1 from reactivation_requests r where r.group_id = gid and r.answered_at is null) then
    raise exception 'You have already asked. We will be in touch soon.'; end if;
  if (select count(*) from reactivation_requests r where r.group_id = gid and r.created_at > now() - interval '7 days') >= 3 then
    raise exception 'Please wait a few days before asking again.'; end if;
  insert into reactivation_requests (group_id, user_id, note) values (gid, auth.uid(), nullif(left(trim(coalesce(note, '')), 500), ''));
end $$;
revoke all on function public.request_reactivation(uuid, text) from public;
grant execute on function public.request_reactivation(uuid, text) to authenticated;

create or replace function public.admin_answer_reactivation(req uuid, approve boolean)
returns void language plpgsql security definer set search_path = public
as $$
declare r record; g record;
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can do this.'; end if;
  select * into r from reactivation_requests where id = req and answered_at is null for update;
  if not found then raise exception 'This request was already answered.'; end if;
  select * into g from groups where id = r.group_id;
  if coalesce(approve, false) then
    if g.deleted_at is not null then perform admin_restore_school(r.group_id); end if;
    perform admin_suspend_school(r.group_id, false);
  end if;
  update reactivation_requests set answered_at = now(), answered_by = auth.uid(), approved = coalesce(approve, false) where id = req;
  insert into admin_log (admin_id, action, group_id, note)
    values (auth.uid(), case when approve then 'reactivate school (asked by owner)' else 'decline reactivation' end, r.group_id, left(g.name, 200));
end $$;
revoke all on function public.admin_answer_reactivation(uuid, boolean) from public;
grant execute on function public.admin_answer_reactivation(uuid, boolean) to authenticated;
