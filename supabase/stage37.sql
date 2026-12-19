-- Stage 37 (18 Dec 2026): what a class or workshop link's preview shows in WhatsApp and email
-- (netlify/edge-functions/class-preview.js): the class, teacher, time, school and the school's art (for the themed picture).
-- Same facts the join page already shows to anyone with the link; nothing about students.
create or replace function public.class_preview(code text)
returns table (class_name text, group_name text, teacher_name text, day_of_week smallint, start_time time, kind text, on_date date, art_type text)
language sql stable security definer set search_path = public
as $$
  select k.name, g.name,
         coalesce((select s.name from staff s where s.group_id = g.id and (s.id = k.teacher_staff or (k.teacher_staff is null and s.user_id = k.teacher_id)) and s.role = 'teacher' limit 1), g.teacher_name),
         k.day_of_week, k.start_time, k.kind, k.on_date, g.art_type
  from classes k join groups g on g.id = k.group_id
  where length(coalesce(code, '')) >= 8 and lower(k.join_code) = lower(code) and g.approved and g.deleted_at is null and g.suspended_at is null
$$;
revoke all on function public.class_preview(text) from public;
grant execute on function public.class_preview(text) to anon, authenticated;
