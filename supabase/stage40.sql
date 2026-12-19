-- Stage 40 (19 Dec 2026): the art is chosen for each class, not for the whole school (SURESH: a school should not be
-- tied to Veena or Flute). Like Google Classroom (subject per class) and Mindbody (class type per class).
-- A new school is "mixed" (many arts); its page shows the arts of its classes. Silambam is added.
alter table public.groups drop constraint if exists groups_art_type_check;
alter table public.groups add constraint groups_art_type_check check (art_type = any (array['dance','flute','violin','piano','veena','mridangam','vocal','karlakattai','silambam','yoga','art','other','mixed']));
alter table public.groups alter column art_type set default 'mixed';

alter table public.classes add column if not exists art_type text;
alter table public.classes add column if not exists art_other text;
alter table public.classes drop constraint if exists classes_art_type_check;
alter table public.classes add constraint classes_art_type_check check (art_type is null or art_type = any (array['dance','flute','violin','piano','veena','mridangam','vocal','karlakattai','silambam','yoga','art','other']));
alter table public.classes drop constraint if exists classes_art_other_check;
alter table public.classes add constraint classes_art_other_check check (art_other is null or char_length(art_other) between 1 and 40);
grant select (art_type, art_other) on public.classes to anon, authenticated;

-- Existing classes take their school's art, so nothing changes for schools already running.
update public.classes k set art_type = g.art_type, art_other = g.art_other
  from public.groups g where g.id = k.group_id and k.art_type is null and g.art_type <> 'mixed';

-- The link preview picks its picture from the class's own art first.
create or replace function public.class_preview(code text)
returns table (class_name text, group_name text, teacher_name text, day_of_week smallint, start_time time, kind text, on_date date, art_type text)
language sql stable security definer set search_path = public
as $$
  select k.name, g.name,
         coalesce((select s.name from staff s where s.group_id = g.id and (s.id = k.teacher_staff or (k.teacher_staff is null and s.user_id = k.teacher_id)) and s.role = 'teacher' limit 1), g.teacher_name),
         k.day_of_week, k.start_time, k.kind, k.on_date, coalesce(k.art_type, g.art_type)
  from classes k join groups g on g.id = k.group_id
  where length(coalesce(code, '')) >= 8 and lower(k.join_code) = lower(code) and g.approved and g.deleted_at is null and g.suspended_at is null
$$;
revoke all on function public.class_preview(text) from public;
grant execute on function public.class_preview(text) to anon, authenticated;
