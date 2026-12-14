-- Stage 30 (13 Dec 2026): teachers can edit what they posted.
-- * Class posts (homework, class notes, announcements): the teacher who wrote it, or the school owner, can edit at any time.
-- * A teacher's private chat message to a family: only the teacher who sent it, within 15 minutes of sending.
-- * Every edit keeps the earlier wording in public.message_edits. Only the school owner and the lead admin can read it.
-- * The post shows "Edited". Parents are not notified again.
-- * Each edit carries the version the screen showed (edited_at, or created_at if never edited). If someone else
--   changed the post since, the edit is refused and nothing is written (shared-data rule, 11 Dec 2026).
-- Nothing else changes. There is still no UPDATE policy on chat_messages: edits only go through edit_post().

alter table public.chat_messages add column if not exists edited_at timestamptz;

create table if not exists public.message_edits (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  group_id uuid not null,
  old_body text not null,
  edited_by uuid references auth.users(id) on delete set null,
  edited_at timestamptz not null default now()
);
create index if not exists message_edits_msg on public.message_edits(message_id);
alter table public.message_edits enable row level security;
create policy "owner or lead admin reads earlier wording" on public.message_edits for select
  using (private.owns_group(group_id) or private.is_full_admin());

create or replace function public.edit_post(msg uuid, new_body text, seen timestamptz) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare m record; b text := left(trim(coalesce(new_body, '')), 2000); t timestamptz := clock_timestamp();
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into m from chat_messages where id = msg for update;
  if not found then raise exception 'This post is not there any more.'; end if;
  if m.kind = 'chat' then
    if not (m.from_teacher and m.sender_id = auth.uid() and private.teaches_student(m.student_id)) then
      raise exception 'You can only edit messages you sent.'; end if;
    if now() > m.created_at + interval '15 minutes' then
      raise exception 'Messages can only be edited for 15 minutes after sending.'; end if;
  else
    if not ((m.sender_id = auth.uid() and private.owns_class(m.class_id)) or private.owns_group(m.group_id)) then
      raise exception 'You can only edit posts you wrote.'; end if;
  end if;
  if seen is null or coalesce(m.edited_at, m.created_at) <> seen then
    raise exception 'Someone else changed this post. Please look at the latest version and try again.'; end if;
  if char_length(b) = 0 then raise exception 'Please write something.'; end if;
  if b = m.body then return coalesce(m.edited_at, m.created_at); end if;
  insert into message_edits (message_id, group_id, old_body, edited_by) values (m.id, m.group_id, m.body, auth.uid());
  update chat_messages set body = b, edited_at = t where id = m.id;
  return t;
end $$;

revoke execute on function public.edit_post(uuid, text, timestamptz) from public, anon;
grant execute on function public.edit_post(uuid, text, timestamptz) to authenticated;
