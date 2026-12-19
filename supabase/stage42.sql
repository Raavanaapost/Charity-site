-- Stage 42 (19 Dec 2026): the teacher approves each student who joins, by default (SURESH).
-- "Students join right away" stays in the app but is greyed out for now, so every class goes back to teacher approval.
alter table public.classes alter column auto_join set default false;
update public.classes set auto_join = false where auto_join;
