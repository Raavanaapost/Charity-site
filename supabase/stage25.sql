-- APPLIED Dec 10, 2026.
-- Stage 25 (Dec 9, 2026): Practice Race for practice buddies (adult students only).
-- A weekly race (Monday to Sunday): each buddy's minutes this week, at most 3 hours counted per day.
-- Buddies can send each other a cheer (three fixed phrases, no free text), a few per day.

-- The race: me and my active buddies, minutes from Monday of this week to today.
create function public.buddy_race(student uuid, today date)
returns table (me boolean, first_name text, minutes integer, today_done boolean, sid uuid)
language plpgsql stable security definer set search_path = public as $$
declare d date := case when today between current_date - 1 and current_date + 1 then today else current_date end;
        mon date := d - ((extract(isodow from d)::int) - 1);
begin
  if not private.my_adult(student) then return; end if;
  return query
    with who as (
      select student as s_id, true as is_me
      union all
      select case when b.from_student = student then b.to_student else b.from_student end, false
        from buddies b where b.status = 'active' and (b.from_student = student or b.to_student = student)
    )
    select w.is_me, s.first_name,
      (select coalesce(sum(least(l.minutes, 180)), 0)::int from practice_logs l where l.student_id = w.s_id and l.day between mon and d),
      exists (select 1 from practice_logs l where l.student_id = w.s_id and l.day = d),
      case when w.is_me then null else w.s_id end
    from who w join students s on s.id = w.s_id
    where w.is_me or (s.is_adult and s.status = 'active');
end $$;

-- Cheers between buddies. Only fixed phrases, so nothing can be typed.
create table public.buddy_cheers (
  id uuid primary key default gen_random_uuid(),
  from_student uuid not null references public.students on delete cascade,
  to_student uuid not null references public.students on delete cascade,
  kind text not null check (kind in ('well_done', 'beating', 'practise_today')),
  created_at timestamptz not null default now()
);
create index buddy_cheers_to on public.buddy_cheers (to_student, created_at desc);
alter table public.buddy_cheers enable row level security;
revoke all on table public.buddy_cheers from anon, authenticated;

create function public.send_cheer(student uuid, buddy_student uuid, kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.my_adult(student) then raise exception 'This is not your practice.'; end if;
  if kind not in ('well_done', 'beating', 'practise_today') then raise exception 'Please pick a cheer.'; end if;
  if not exists (select 1 from buddies b where b.status = 'active'
      and ((b.from_student = student and b.to_student = buddy_student) or (b.to_student = student and b.from_student = buddy_student))) then
    raise exception 'You can cheer your practice buddies only.'; end if;
  if (select count(*) from buddy_cheers c where c.from_student = student and c.to_student = buddy_student and c.created_at > now() - interval '1 day') >= 3 then
    raise exception 'You have cheered them 3 times today. Try again tomorrow.'; end if;
  if exists (select 1 from buddy_cheers c where c.from_student = student and c.to_student = buddy_student and c.kind = send_cheer.kind and c.created_at > now() - interval '1 day') then
    raise exception 'You already sent that one today. Try another.'; end if;
  insert into buddy_cheers (from_student, to_student, kind) values (student, buddy_student, kind);
  delete from buddy_cheers c where c.created_at < now() - interval '30 days';
end $$;

-- Cheers I received in the last 3 days (newest first).
create function public.my_cheers(student uuid)
returns table (from_name text, kind text, at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.my_adult(student) then return; end if;
  return query
    select s.first_name, c.kind, c.created_at from buddy_cheers c join students s on s.id = c.from_student
    where c.to_student = student and c.created_at > now() - interval '3 days'
      and exists (select 1 from buddies b where b.status = 'active'
        and ((b.from_student = c.from_student and b.to_student = student) or (b.to_student = c.from_student and b.from_student = student)))
    order by c.created_at desc limit 5;
end $$;

revoke execute on function public.buddy_race(uuid, date), public.send_cheer(uuid, uuid, text), public.my_cheers(uuid) from public, anon;
grant execute on function public.buddy_race(uuid, date), public.send_cheer(uuid, uuid, text), public.my_cheers(uuid) to authenticated;
