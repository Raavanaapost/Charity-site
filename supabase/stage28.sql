-- APPLIED Dec 11, 2026.
-- Stage 28 (Dec 11, 2026): sign up for a WORKSHOP without an account (like Eventbrite or a studio's guest sign-up).
-- Name, email, optional phone, and who is coming: the person themself and/or their children (names typed by the parent,
-- with the parent's consent). Each person becomes a request ('requested') that the school or the workshop's teacher
-- approves or declines in the Workshops tab. Weekly classes still need a signed-in account.

create function public.workshop_signup(code text, full_name text, email text, phone text, me boolean, kids text[], agree boolean)
returns integer
language plpgsql security definer set search_path = public as $$
declare k record; nm text; n integer := 0;
  pn text := left(regexp_replace(trim(coalesce(full_name, '')), '\s+', ' ', 'g'), 80);
  em text := lower(trim(coalesce(email, '')));
  ph text := nullif(trim(coalesce(phone, '')), '');
begin
  select c.id into k from classes c join groups g on g.id = c.group_id
    where length(coalesce(code, '')) >= 8 and c.join_code = code and c.kind = 'workshop'
      and g.approved and g.deleted_at is null and g.suspended_at is null;
  if not found then raise exception 'This sign-up link is not working any more. Please ask the organiser for a new one.'; end if;
  if char_length(pn) < 2 then raise exception 'Please type your name.'; end if;
  if em !~* '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or char_length(em) > 120 then raise exception 'Please check the email address.'; end if;
  if ph is not null and ph !~ '^[+]?[0-9 ().-]{7,20}$' then raise exception 'Please check the phone number.'; end if;
  if not coalesce(agree, false) then raise exception 'Please tick the box to agree.'; end if;
  if not coalesce(me, false) and coalesce(array_length(kids, 1), 0) = 0 then raise exception 'Please choose who is coming.'; end if;
  if coalesce(array_length(kids, 1), 0) > 6 then raise exception 'Please add at most 6 children in one sign-up.'; end if;
  -- limits against misuse: one email at most 8 people per workshop; at most 400 waiting requests per workshop
  if (select count(*) from students where class_id = k.id and lower(contact_email) = em) + coalesce(array_length(kids, 1), 0) + (case when me then 1 else 0 end) > 8 then
    raise exception 'This email has already signed up several people. Please contact the organiser.'; end if;
  if (select count(*) from students where class_id = k.id and status = 'requested') >= 400 then
    raise exception 'Sign-ups are closed for now. Please contact the organiser.'; end if;
  if coalesce(me, false) and not exists (select 1 from students where class_id = k.id and lower(contact_email) = em and is_adult and lower(first_name) = lower(left(pn, 40))) then
    insert into students (class_id, first_name, is_adult, status, consent_at, consent_by, contact_name, contact_email, contact_phone)
      values (k.id, left(pn, 40), true, 'requested', now(), left('Adult (self, workshop sign-up) ' || em, 80), pn, em, ph);
    n := n + 1;
  end if;
  foreach nm in array coalesce(kids, '{}') loop
    nm := regexp_replace(trim(coalesce(nm, '')), '\s+', ' ', 'g');
    if nm = '' then continue; end if;
    if char_length(nm) > 40 then raise exception 'Please shorten the child''s name.'; end if;
    if exists (select 1 from students where class_id = k.id and lower(contact_email) = em and not is_adult and lower(first_name) = lower(nm)) then continue; end if;
    insert into students (class_id, first_name, is_adult, status, consent_at, consent_by, contact_name, contact_email, contact_phone)
      values (k.id, nm, false, 'requested', now(), left('Parent ' || pn || ' (workshop sign-up)', 80), pn, em, ph);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.workshop_signup(text, text, text, text, boolean, text[], boolean) from public;
grant execute on function public.workshop_signup(text, text, text, text, boolean, text[], boolean) to anon, authenticated;
