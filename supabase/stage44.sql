-- Stage 44 (19 Dec 2026): the new "Join a class" form asks Myself or My child first and has an optional mobile number.
-- request_join gets an optional phone, saved with the registration so the teacher can reach the family.
-- The old five-value call still works (phone defaults to empty), so the live app keeps working until it is published.
drop function if exists public.request_join(text, text[], text, text, boolean);
create function public.request_join(code text, kids text[], me text, parent_name text, agree boolean, phone text default null)
returns integer language plpgsql security definer set search_path = public
as $function$
declare k record; nm text; n integer := 0; em text := lower(auth.email()); pn text := left(trim(coalesce(parent_name, '')), 80); st text; ph text := nullif(trim(coalesce(phone, '')), '');
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select c.id, c.group_id, c.auto_join, c.seats, c.join_closed into k from classes c join groups g on g.id = c.group_id
    where length(coalesce(code, '')) >= 8 and c.join_code = code and c.archived_at is null and g.approved and g.deleted_at is null and g.suspended_at is null;
  if not found then raise exception 'This class link is not working any more. Please ask the teacher for a new one.'; end if;
  if k.join_closed then raise exception 'This class is not taking new students right now. Please ask the teacher.'; end if;
  if not coalesce(agree, false) then raise exception 'Please tick the box to give consent.'; end if;
  if ph is not null and ph !~ '^[+]?[0-9 ().-]{7,20}$' then raise exception 'Please check the mobile number.'; end if;
  if coalesce(array_length(kids, 1), 0) > 0 and char_length(pn) < 2 then raise exception 'Please type your name.'; end if;
  if coalesce(array_length(kids, 1), 0) = 0 and nullif(trim(coalesce(me, '')), '') is null then raise exception 'Please choose who is joining.'; end if;
  if (select count(*) from students where class_id = k.id and guardian_id = auth.uid() and status = 'requested') + coalesce(array_length(kids, 1), 0) > 8 then
    raise exception 'Too many requests for this class. Please wait for the teacher.'; end if;
  foreach nm in array coalesce(kids, '{}') loop
    nm := regexp_replace(trim(coalesce(nm, '')), '\s+', ' ', 'g');
    if char_length(nm) < 1 or char_length(nm) > 40 then raise exception 'Please type each child''s name.'; end if;
    if exists (select 1 from students where class_id = k.id and guardian_id = auth.uid() and lower(first_name) = lower(nm)
               and status in ('requested', 'active')) then continue; end if;
    st := case when k.auto_join and (k.seats is null or (select count(*) from students s where s.class_id = k.id and s.status = 'active') < k.seats) then 'active' else 'requested' end;
    insert into students (class_id, guardian_id, first_name, is_adult, status, joined_at, consent_at, consent_by, contact_name, contact_email, contact_phone)
      values (k.id, auth.uid(), nm, false, st, case when st = 'active' then now() end, now(), left('Parent ' || pn || ' (class link)', 80), pn, em, ph);
    n := n + 1;
  end loop;
  nm := regexp_replace(trim(coalesce(me, '')), '\s+', ' ', 'g');
  if nm <> '' then
    if char_length(nm) > 40 then raise exception 'Please type your name.'; end if;
    if not exists (select 1 from students where class_id = k.id and guardian_id = auth.uid() and is_adult and status in ('requested', 'active')) then
      st := case when k.auto_join and (k.seats is null or (select count(*) from students s where s.class_id = k.id and s.status = 'active') < k.seats) then 'active' else 'requested' end;
      insert into students (class_id, guardian_id, first_name, is_adult, status, joined_at, consent_at, consent_by, contact_email, contact_phone)
        values (k.id, auth.uid(), nm, true, st, case when st = 'active' then now() end, now(), 'Adult student (self, class link)', em, ph);
      n := n + 1;
    end if;
  end if;
  return n;
end $function$;

revoke all on function public.request_join(text, text[], text, text, boolean, text) from public, anon;
grant execute on function public.request_join(text, text[], text, text, boolean, text) to authenticated;
