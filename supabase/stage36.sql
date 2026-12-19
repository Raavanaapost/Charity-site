-- Stage 36 (18 Dec 2026): join a class with its class code (like Google Classroom's "Join class").
-- A signed-in person types the code from their teacher; find_class() returns the class's link code so the app
-- opens the usual join page (children's names, consent, the teacher approves). Spaces, dashes and capitals don't matter.
-- Guessing is limited: 10 wrong codes in an hour per account, then it waits.
create table if not exists private.code_tries (
  user_id uuid not null,
  at timestamptz not null default now(),
  ok boolean not null
);
create index if not exists code_tries_user_at on private.code_tries (user_id, at);
revoke all on private.code_tries from public, anon, authenticated;

create or replace function public.find_class(code text)
returns text language plpgsql security definer set search_path = public
as $$
declare c text := lower(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g')); r text;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if (select count(*) from private.code_tries t where t.user_id = auth.uid() and not t.ok and t.at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many wrong codes. Please try again in an hour, or ask your teacher for the class link.'; end if;
  delete from private.code_tries t where t.user_id = auth.uid() and t.at < now() - interval '1 day';
  if char_length(c) >= 8 then
    select k.join_code into r from classes k join groups g on g.id = k.group_id
      where lower(k.join_code) = c and g.approved and g.deleted_at is null and g.suspended_at is null;
  end if;
  insert into private.code_tries (user_id, ok) values (auth.uid(), r is not null);
  return r;
end $$;
revoke all on function public.find_class(text) from public, anon;
grant execute on function public.find_class(text) to authenticated;
