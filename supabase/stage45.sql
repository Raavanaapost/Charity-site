-- Stage 45 (19 Dec 2026): a themed WhatsApp / email preview for every link the app shares, not only class links (SURESH).
-- share_preview gives the link preview (netlify/edge-functions/share-preview.js) the school, class, teacher and art for:
--   staff     /staff/<token>     teacher, assistant or substitute invitation
--   register  /register/<token>  a teacher's registration link for one student
--   buddy     /buddy/<token>     practice buddy invitation (adults)
--   school    /g/<slug>          a school's public page
-- Only what the page itself shows to the person holding the link; never a student's name.
create or replace function public.share_preview(kind text, token text)
returns table (school text, teacher text, role text, class_name text, day_of_week smallint, start_time time, art text, location text)
language sql stable security definer set search_path = public
as $$
  select g.name, g.teacher_name, s.role, k.name, k.day_of_week, k.start_time,
         coalesce(k.art_type, (select k2.art_type from classes k2 where k2.group_id = g.id and k2.art_type is not null and k2.archived_at is null limit 1), g.art_type), g.location
  from staff s join groups g on g.id = s.group_id left join classes k on k.id = s.class_id
  where $1 = 'staff' and length(coalesce($2, '')) >= 24 and s.token = $2 and g.deleted_at is null and g.suspended_at is null
  union all
  select g.name, coalesce((select st.name from staff st where st.group_id = g.id and (st.id = k.teacher_staff or (k.teacher_staff is null and st.user_id = k.teacher_id)) and st.role = 'teacher' limit 1), g.teacher_name),
         null, k.name, k.day_of_week, k.start_time, coalesce(k.art_type, g.art_type), g.location
  from students x join classes k on k.id = x.class_id join groups g on g.id = k.group_id
  where $1 = 'register' and length(coalesce($2, '')) >= 24 and (x.consent_token = $2 or x.join_token = $2) and g.approved and g.deleted_at is null and g.suspended_at is null
  union all
  select g.name, null, null, k.name, null, null, coalesce(k.art_type, g.art_type), null
  from buddies b join students x on x.id = b.from_student join classes k on k.id = x.class_id join groups g on g.id = k.group_id
  where $1 = 'buddy' and length(coalesce($2, '')) >= 24 and b.token = $2
  union all
  select g.name, g.teacher_name, null, null, null, null,
         coalesce((select k2.art_type from classes k2 where k2.group_id = g.id and k2.art_type is not null and k2.archived_at is null limit 1), g.art_type), g.location
  from groups g
  where $1 = 'school' and g.slug = lower($2) and g.approved and g.deleted_at is null and g.suspended_at is null
  limit 1
$$;
revoke all on function public.share_preview(text, text) from public;
grant execute on function public.share_preview(text, text) to anon, authenticated;
