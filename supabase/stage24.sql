-- APPLIED Dec 8, 2026.
-- Stage 24 (Dec 8, 2026): a school that picks "Other" can type its own type of class (for example "Silambam").
alter table public.groups add column art_other text check (art_other is null or char_length(art_other) between 1 and 40);
