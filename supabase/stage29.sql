-- Stage 29 (12 Dec 2026): one email for every role. An email that owns a school can also join classes
-- (as an adult student or a parent) and approve its children, like the invite links already allowed.
-- Removes the "This is a school account" block from request_join and approve_child. Nothing else changes.

CREATE OR REPLACE FUNCTION public.approve_child(student uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s record; em text := lower(auth.email());
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select st.* into s from students st join classes k on k.id = st.class_id join groups g on g.id = k.group_id
    where st.id = student and not st.is_adult and st.guardian_id is null
      and st.status in ('waiting_consent', 'consented', 'invited') and lower(st.contact_email) = em
      and g.approved and g.deleted_at is null
    for update of st;
  if not found then raise exception 'This request is not available any more. Please ask the teacher.'; end if;
  update students set status = 'active', guardian_id = auth.uid(), joined_at = now(),
    consent_at = coalesce(consent_at, now()), consent_by = left('Parent ' || em || ' (approved in app)', 80)
  where id = s.id;
  return s.id;
end $function$
;

CREATE OR REPLACE FUNCTION public.request_join(code text, kids text[], me text, parent_name text, agree boolean)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k record; nm text; n integer := 0; em text := lower(auth.email()); pn text := left(trim(coalesce(parent_name, '')), 80);
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select c.id, c.group_id into k from classes c join groups g on g.id = c.group_id
    where length(coalesce(code, '')) >= 8 and c.join_code = code and g.approved and g.deleted_at is null and g.suspended_at is null;
  if not found then raise exception 'This class link is not working any more. Please ask the teacher for a new one.'; end if;
  if not coalesce(agree, false) then raise exception 'Please tick the box to give consent.'; end if;
  if coalesce(array_length(kids, 1), 0) > 0 and char_length(pn) < 2 then raise exception 'Please type your name.'; end if;
  if coalesce(array_length(kids, 1), 0) = 0 and nullif(trim(coalesce(me, '')), '') is null then raise exception 'Please choose who is joining.'; end if;
  if (select count(*) from students where class_id = k.id and guardian_id = auth.uid() and status = 'requested') + coalesce(array_length(kids, 1), 0) > 8 then
    raise exception 'Too many requests for this class. Please wait for the teacher.'; end if;
  foreach nm in array coalesce(kids, '{}') loop
    nm := regexp_replace(trim(coalesce(nm, '')), '\s+', ' ', 'g');
    if char_length(nm) < 1 or char_length(nm) > 40 then raise exception 'Please type each child''s first name.'; end if;
    if position(' ' in nm) > 0 then raise exception 'Please type the first name only.'; end if;
    if exists (select 1 from students where class_id = k.id and guardian_id = auth.uid() and lower(first_name) = lower(nm)
               and status in ('requested', 'active')) then continue; end if;
    insert into students (class_id, guardian_id, first_name, is_adult, status, consent_at, consent_by, contact_name, contact_email)
      values (k.id, auth.uid(), nm, false, 'requested', now(), left('Parent ' || pn || ' (class link)', 80), pn, em);
    n := n + 1;
  end loop;
  nm := regexp_replace(trim(coalesce(me, '')), '\s+', ' ', 'g');
  if nm <> '' then
    if char_length(nm) > 40 then raise exception 'Please type your first name.'; end if;
    if not exists (select 1 from students where class_id = k.id and guardian_id = auth.uid() and is_adult and status in ('requested', 'active')) then
      insert into students (class_id, guardian_id, first_name, is_adult, status, consent_at, consent_by, contact_email)
        values (k.id, auth.uid(), nm, true, 'requested', now(), 'Adult student (self, class link)', em);
      n := n + 1;
    end if;
  end if;
  return n;
end $function$
;
