-- APPLIED Dec 6, 2026 as part of stage23.sql.
-- Stage 21: "Class cancelled" days.
-- The school owner (or the class's teacher) marks a date as cancelled, so it is not counted in teaching hours.
-- Nothing existing changes. Families in the class may read the dates (so a later "no class this week" note is possible),
-- but nothing in the app shows it to them yet.

create table public.class_cancellations (
  class_id uuid not null references public.classes on delete cascade,
  day date not null,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  primary key (class_id, day)
);
alter table public.class_cancellations enable row level security;

create policy "class owner or family sees cancelled days" on public.class_cancellations for select using (
  private.owns_class(class_id) or private.in_class(class_id) or private.is_admin());
create policy "class owner marks a day cancelled" on public.class_cancellations for insert with check (
  private.owns_class(class_id) and day between current_date - 62 and current_date + 120);
create policy "class owner removes a cancelled day" on public.class_cancellations for delete using (
  private.owns_class(class_id));

revoke all on table public.class_cancellations from anon;
grant select, insert, delete on table public.class_cancellations to authenticated;
