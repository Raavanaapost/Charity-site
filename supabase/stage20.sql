-- APPLIED Dec 5, 2026.
-- Stage 20: account timelines, "needs attention", and app activity (minutes active per day).
-- Activity is recorded for signed-in accounts only (teachers, parents, adult students; children have no accounts).
-- Only the lead admin can read any of it. Kept 12 months.

create table public.activity_days (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  minutes integer not null default 0 check (minutes between 0 and 1440),
  sessions integer not null default 0 check (sessions >= 0),
  last_seen timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.activity_days enable row level security;
revoke all on table public.activity_days from anon, authenticated;

-- The app calls this about once a minute while the page is open and in front. A gap of 30+ minutes starts a new session.
create function public.ping_activity() returns void
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'America/Toronto')::date; prev timestamptz;
begin
  if auth.uid() is null then return; end if;
  select max(last_seen) into prev from activity_days where user_id = auth.uid();
  if prev is not null and prev > now() - interval '50 seconds' then return; end if;   -- at most one minute per minute
  insert into activity_days (user_id, day, minutes, sessions, last_seen)
    values (auth.uid(), d, 1, 1, now())
  on conflict (user_id, day) do update set
    minutes = least(activity_days.minutes + 1, 1440),
    sessions = activity_days.sessions + case when prev is null or prev < now() - interval '30 minutes' then 1 else 0 end,
    last_seen = now();
  delete from activity_days where user_id = auth.uid() and day < d - 366;
end $$;
revoke execute on function public.ping_activity() from public, anon;
grant execute on function public.ping_activity() to authenticated;

-- Every account with its stage and activity.
create function public.admin_people()
returns table (user_id uuid, email text, name text, phone text, created_at timestamptz, confirmed_at timestamptz,
               last_sign_in timestamptz, last_seen timestamptz, schools text, classes integer, students integer,
               practising integer, children integer, minutes_30d integer, days_30d integer, stage text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can see this.'; end if;
  return query
  with base as (
    select u.id, u.email::text em, coalesce(a.name, u.raw_user_meta_data->>'name', (select g.teacher_name from groups g where g.owner_id = u.id limit 1), (select s.contact_name from students s where s.guardian_id = u.id and s.contact_name is not null limit 1)) nm, a.phone ph, u.created_at ca,
           u.email_confirmed_at co, u.last_sign_in_at ls,
           (select max(x.last_seen) from activity_days x where x.user_id = u.id) seen,
           (select string_agg(g.name, ', ') from groups g where g.owner_id = u.id and g.deleted_at is null) sch,
           (select count(*)::int from classes k join groups g on g.id = k.group_id where g.owner_id = u.id and g.deleted_at is null) cl,
           (select count(*)::int from students s join classes k on k.id = s.class_id join groups g on g.id = k.group_id where g.owner_id = u.id and g.deleted_at is null) st,
           (select count(distinct p.student_id)::int from practice_logs p join students s on s.id = p.student_id join classes k on k.id = s.class_id join groups g on g.id = k.group_id
              where g.owner_id = u.id and g.deleted_at is null and p.day >= current_date - 7) pr,
           (select count(*)::int from students s where s.guardian_id = u.id) ch,
           (select coalesce(sum(x.minutes), 0)::int from activity_days x where x.user_id = u.id and x.day >= current_date - 30) m30,
           (select count(*)::int from activity_days x where x.user_id = u.id and x.day >= current_date - 30) d30,
           exists (select 1 from applicants ap where ap.user_id = u.id) isap,
           exists (select 1 from groups g where g.owner_id = u.id and g.deleted_at is null) hasg
    from auth.users u left join applicants a on a.user_id = u.id
  )
  select b.id, b.em, b.nm, b.ph, b.ca, b.co, b.ls, b.seen, b.sch, b.cl, b.st, b.pr, b.ch, b.m30, b.d30,
    case
      when b.co is null then 'Email not confirmed'
      when b.hasg and b.pr > 0 then 'Students practising'
      when b.hasg and b.st > 0 then 'Students invited'
      when b.hasg and b.cl > 0 then 'Classes added'
      when b.hasg then 'School set up'
      when b.isap then 'No school yet'
      when b.ch > 0 then 'Parent / student'
      else 'Signed up only'
    end
  from base b order by coalesce(b.seen, b.ls, b.ca) desc;
end $$;

-- One account's story, newest first.
create function public.admin_person_timeline(target uuid)
returns table (at timestamptz, what text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can see this.'; end if;
  return query
  select * from (
    select u.created_at, 'Created the account'::text from auth.users u where u.id = target
    union all select u.email_confirmed_at, 'Confirmed the email address' from auth.users u where u.id = target and u.email_confirmed_at is not null
    union all select a.created_at, 'Registered as a teacher' || case when a.phone is null then ' (no phone given)' else ' (gave a phone number)' end from applicants a where a.user_id = target
    union all select a.decided_at, 'Declined by admin' from applicants a where a.user_id = target and a.status = 'declined'
    union all select g.created_at, 'Set up the school "' || g.name || '"' from groups g where g.owner_id = target
    union all select g.suspended_at, 'School "' || g.name || '" paused by admin' from groups g where g.owner_id = target and g.suspended_at is not null
    union all select k.created_at, 'Added the class "' || k.name || '"' from classes k join groups g on g.id = k.group_id where g.owner_id = target
    union all select min(s.created_at), 'Invited ' || count(*) || ' student' || case when count(*) = 1 then '' else 's' end
      from students s join classes k on k.id = s.class_id join groups g on g.id = k.group_id where g.owner_id = target group by s.created_at::date
    union all select min(s.joined_at), count(*) || ' famil' || case when count(*) = 1 then 'y' else 'ies' end || ' joined'
      from students s join classes k on k.id = s.class_id join groups g on g.id = k.group_id where g.owner_id = target and s.joined_at is not null group by s.joined_at::date
    union all select max(p.created_at), count(distinct p.student_id) || ' student' || case when count(distinct p.student_id) = 1 then '' else 's' end || ' practised, ' || coalesce(sum(p.minutes), 0) || ' min in all'
      from practice_logs p join students s on s.id = p.student_id join classes k on k.id = s.class_id join groups g on g.id = k.group_id
      where g.owner_id = target and p.day >= current_date - 30 group by p.day
    union all select min(m.created_at), 'Posted ' || count(*) || ' homework/notes' from chat_messages m where m.sender_id = target and m.kind <> 'chat' group by m.created_at::date
    union all select min(m.created_at), 'Sent ' || count(*) || ' chat message' || case when count(*) = 1 then '' else 's' end from chat_messages m where m.sender_id = target and m.kind = 'chat' group by m.created_at::date
    union all select s.consent_at, 'Gave consent for a child' from students s where s.guardian_id = target and s.consent_at is not null and not s.is_adult
    union all select s.joined_at, 'Joined a class as an adult student' from students s where s.guardian_id = target and s.is_adult and s.joined_at is not null
    union all select max(p.created_at), 'Practice recorded: ' || coalesce(sum(p.minutes), 0) || ' min' from practice_logs p join students s on s.id = p.student_id
      where s.guardian_id = target and p.day >= current_date - 30 group by p.day
    union all select x.last_seen, 'Used the app ' || x.minutes || ' min' || case when x.sessions > 1 then ' (' || x.sessions || ' visits)' else '' end
      from activity_days x where x.user_id = target and x.day >= current_date - 30
    union all select u.last_sign_in_at, 'Last signed in' from auth.users u where u.id = target and u.last_sign_in_at is not null
  ) t(at, what) where t.at is not null and t.what is not null order by t.at desc limit 120;
end $$;

-- What the lead admin should look at.
create function public.admin_attention()
returns table (level text, what text, user_id uuid)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_full_admin() then raise exception 'Only the lead Gurushishya admin can see this.'; end if;
  return query
  select * from (
    select 'new'::text, 'New school: "' || g.name || '" (' || coalesce(u.email::text, '') || ')', g.owner_id
      from groups g left join auth.users u on u.id = g.owner_id where g.created_at > now() - interval '1 day' and g.deleted_at is null
    union all select 'stuck', coalesce(a.name, u.email::text) || ' registered ' || to_char(a.created_at at time zone 'America/Toronto', 'Mon DD') || ' but has not set up a school', a.user_id
      from applicants a join auth.users u on u.id = a.user_id
      where a.status = 'approved' and a.created_at < now() - interval '1 day' and not exists (select 1 from groups g where g.owner_id = a.user_id and g.deleted_at is null)
    union all select 'stuck', u.email::text || ' signed up but never confirmed the email', u.id
      from auth.users u where u.email_confirmed_at is null and u.created_at < now() - interval '1 day'
    union all select 'stuck', '"' || g.name || '" has no classes yet', g.owner_id
      from groups g where g.deleted_at is null and g.created_at < now() - interval '1 day' and not exists (select 1 from classes k where k.group_id = g.id)
    union all select 'stuck', '"' || g.name || '": class "' || k.name || '" has no students yet', g.owner_id
      from classes k join groups g on g.id = k.group_id where g.deleted_at is null and k.created_at < now() - interval '2 days'
        and not exists (select 1 from students s where s.class_id = k.id)
    union all select 'wait', '"' || g.name || '": ' || count(*) || ' student' || case when count(*) = 1 then '' else 's' end || ' waiting more than 3 days for the parent', g.owner_id
      from students s join classes k on k.id = s.class_id join groups g on g.id = k.group_id
      where g.deleted_at is null and s.status in ('waiting_consent', 'consented', 'invited') and s.created_at < now() - interval '3 days' group by g.id, g.name, g.owner_id
    union all select 'odd', '"' || g.name || '" added ' || count(*) || ' students in one day', g.owner_id
      from students s join classes k on k.id = s.class_id join groups g on g.id = k.group_id
      where s.created_at > now() - interval '7 days' group by g.id, g.name, g.owner_id, s.created_at::date having count(*) > 20
    union all select 'paused', '"' || g.name || '" is paused', g.owner_id from groups g where g.suspended_at is not null and g.deleted_at is null
  ) t;
end $$;

revoke execute on function public.admin_people(), public.admin_person_timeline(uuid), public.admin_attention() from public, anon;
grant execute on function public.admin_people(), public.admin_person_timeline(uuid), public.admin_attention() to authenticated;
