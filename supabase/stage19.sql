-- APPLIED Dec 4, 2026.
-- Stage 19: teachers no longer wait for the admin. A teacher who has confirmed their email is registered straight away and
-- can set up a school; the school is live at once. Mobile number becomes optional.
-- The admin can still Decline a person (they then cannot start a school), and Pause or Delete any school.
alter table public.applicants alter column phone drop not null;

create or replace function private.applicant_auto_ok() returns trigger
language plpgsql set search_path = public as $$
begin
  new.status := 'approved'; new.decided_at := now(); new.decline_note := null;
  return new;
end $$;
create trigger applicants_auto_ok before insert on public.applicants for each row execute function private.applicant_auto_ok();

drop policy "person registers themselves" on public.applicants;
create policy "person registers themselves" on public.applicants for insert with check (user_id = auth.uid());

-- Anyone already waiting is let in.
update public.applicants set status = 'approved', decided_at = now() where status = 'pending';
