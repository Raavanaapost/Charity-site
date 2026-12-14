-- Stage 31 (13 Dec 2026): comments on public workshop pages (first: /w/meipadam/thanks/).
-- * Anyone can leave a comment with a name, no sign-in. It is held as 'pending' and nobody else sees it.
-- * Only the lead admin (tier 1) sees pending comments and approves or hides them. Each decision goes in admin_log.
-- * Visitors see approved comments only: name, text and date. No email, phone or anything else is asked or kept.
-- * Spam limits: 2 to 60 characters for the name, 2 to 1000 for the comment, at most 200 waiting per page,
--   and the page name must be one we list here.
-- * The six thank-you messages from the Meiyiyal Koodal WhatsApp group (13 Dec 2026) go in already approved,
--   names shortened to first name and initial. No phone numbers.

create table if not exists public.page_comments (
  id uuid primary key default gen_random_uuid(),
  page text not null check (page in ('meipadam-5')),
  name text not null check (char_length(name) between 2 and 60),
  body text not null check (char_length(body) between 2 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  source text not null default 'page' check (source in ('page', 'whatsapp')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null
);
create index if not exists page_comments_page on public.page_comments(page, status, created_at);
alter table public.page_comments enable row level security;
create policy "everyone reads approved comments" on public.page_comments for select using (status = 'approved');
create policy "lead admin reads all comments" on public.page_comments for select using (private.is_full_admin());

-- Leave a comment (visitors). Returns nothing they could use to find other comments.
create or replace function public.add_page_comment(page text, name text, body text) returns void
language plpgsql security definer set search_path = public as $$
declare n text := left(regexp_replace(trim(coalesce(name, '')), '\s+', ' ', 'g'), 60);
        b text := left(trim(coalesce(body, '')), 1000);
begin
  if page not in ('meipadam-5') then raise exception 'Comments are not open on this page.'; end if;
  if char_length(n) < 2 then raise exception 'Please type your name.'; end if;
  if char_length(b) < 2 then raise exception 'Please write a comment.'; end if;
  if (select count(*) from page_comments c where c.page = add_page_comment.page and c.status = 'pending') >= 200 then
    raise exception 'Too many comments are waiting. Please try again later.'; end if;
  insert into page_comments (page, name, body) values (add_page_comment.page, n, b);
end $$;

-- Approve or hide (lead admin only). The screen sends the status it showed; if it changed meanwhile, nothing is written.
create or replace function public.decide_page_comment(comment uuid, new_status text, seen_status text) returns void
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  if not private.is_full_admin() then raise exception 'Only the lead admin can approve comments.'; end if;
  if new_status not in ('approved', 'hidden', 'pending') then raise exception 'Unknown choice.'; end if;
  select * into c from page_comments where id = comment for update;
  if not found then raise exception 'This comment is not there any more.'; end if;
  if c.status <> seen_status then raise exception 'Someone else changed this comment. Refreshing.'; end if;
  update page_comments set status = new_status, decided_at = now(), decided_by = auth.uid() where id = comment;
  insert into admin_log (admin_id, action, group_id, note)
    values (auth.uid(), 'comment ' || c.status || ' -> ' || new_status, null, left('page ' || c.page || ', by ' || c.name, 200));
end $$;

revoke execute on function public.add_page_comment(text, text, text) from public;
grant execute on function public.add_page_comment(text, text, text) to anon, authenticated;
revoke execute on function public.decide_page_comment(uuid, text, text) from public, anon;
grant execute on function public.decide_page_comment(uuid, text, text) to authenticated;

insert into public.page_comments (page, name, body, status, source, created_at, decided_at) values
 ('meipadam-5', 'Arthi K.', 'Thanks for giving us the opportunity to join as a family. Sunday morning well spent. Looking forward to many such events!', 'approved', 'whatsapp', '2026-12-13 19:54-05', now()),
 ('meipadam-5', 'Aparna D.', 'Thank you for giving us this wonderful opportunity to participate. The day started meaningfully 🙏.', 'approved', 'whatsapp', '2026-12-13 19:59-05', now()),
 ('meipadam-5', 'Susila', 'It was a very informative event. Eagerly awaiting to learn more in the future. Well explained.', 'approved', 'whatsapp', '2026-12-13 20:05-05', now()),
 ('meipadam-5', 'Susila', 'Thank you so much for the team and the Yoga Master.', 'approved', 'whatsapp', '2026-12-13 20:06-05', now()),
 ('meipadam-5', 'Gopinath', 'Thank you for arranging the Meiyiyal Koodal very informative and nicely organized by the team. Wish it could be longer time went by so fast.', 'approved', 'whatsapp', '2026-12-13 20:08-05', now()),
 ('meipadam-5', 'Latha', 'Well enjoyed event. Looking forward for another one!', 'approved', 'whatsapp', '2026-12-13 20:18-05', now());
