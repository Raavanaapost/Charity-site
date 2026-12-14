# Gurushishya – to do

## Front page
- [x] Front page in the logo colours: logo, tagline, teacher and student buttons, Learn / Practise Daily / Progress, About, with a faded picture behind the page
- [ ] Earlier layouts kept for reference at `/v1` and `/v2`
- [x] Gurushishya logo on the site (header, front page, footer) and as the app icon
- [x] Ivory, maroon and gold look carried through the dashboard and the student practice pages
- [ ] Swap in the new background picture when it arrives (now using the temple-hall picture, faded)

## Name and domain
- [x] Renamed from Riyaz (name used by an existing singing app) to GuruShiya, then to Gurushishya with the new logo (Nov 2026)
- [ ] Find and buy a Gurushishya domain

## Switch on (needs your accounts)
- [ ] Google sign-in: create the Google client and send the Client ID (see SETUP.md)
- [ ] Facebook sign-in: Meta app and App Review (optional)
- [ ] Email service with your own domain, so every teacher and parent can sign in by email
- [ ] Ask Netlify for wildcard subdomains once the domain is bought
- [ ] Privacy policy and terms pages (Google and Facebook ask for them); privacy lawyer review before launch

## Dashboard
- [x] Overview: who practised today, who hasn't, who needs a reminder; Note and Remind buttons; remind everyone not yet at once

## Registration
- [x] One registration link: parent fills in the student's first name, email and mobile, gives consent, signs in, and the student is joined
- [ ] Parents need Google sign-in or the email service switched on (see Switch on) before they can finish registering

- [ ] Held (SURESH, 2026-12-05, not urgent): School Agreement for school owners instead of the Teacher Agreement at school registration; each agreement's "Also read" to list only the Privacy Policy; Privacy Policy lists all agreements.

- [ ] Next batch (SURESH, 2026-12-05): public school page (what it shows, who can see it), together with applying supabase/stage21.sql (Class cancelled). Checked: a paused school's public page is already hidden (pausing sets approved = false).

- [x] Renamed to Thaamarai (SURESH, 2026-12-05): new logo, icons, header, footer, front page, emails in supabase/email. Old Gurushishya pictures kept in /assets (gs-*) and root icon-*.png.
- [ ] Thaamarai rename, still to do by hand: Supabase SMTP sender name and the email templates/subjects (paste from supabase/email); database messages that still say Gurushishya (next database batch); domain later.

## Next features
- [x] Kid mode: parent PIN locks the app to one child's practice and notes (plugin: kidmode.js, notes in KIDMODE.md, branch kid-mode)
- [x] Practice timer only runs while the practice screen is open (pauses when the student leaves)
- [ ] Gurushishya sends consent and join requests itself (email first, then text/WhatsApp), instead of from the teacher's phone
- [ ] Photos or PDFs on class notes and homework
- [ ] Students send a short practice video or voice clip; teacher replies
- [ ] Tanpura drone and tala counter on the practice screen
- [ ] Tamil language option
- [ ] Badges and a class group streak
- [x] Approvals tab on the admin's Dashboard to approve teachers
- [ ] Email the admin when a new teacher signs up
- [x] Online classes: each class can hold a Zoom / Meet / Teams link (paste the invitation); Start button for the teacher, Join button for students 10 minutes before
- [ ] Connect a teacher's Zoom account so Gurushishya creates the meetings itself (needs a Zoom Marketplace app)
- [ ] Events calendar, fees and receipts

## Look and colours (to decide)
- New colour blend the owner likes: navy (titles, Teacher), gold (Student, outlines), teal (buttons, links), cream fading to pale blue-grey background, pale blue input boxes. Taken from the Mentor.ai sale page. Previewed on the sign-in page only; not live.
- If adopted: needs a navy version of the logo, and the front page and Dashboard in the same colours.

## Admin page (parked)
- Delete account / Delete school buttons are built but hidden. To switch on: apply `supabase/stage9.sql`, then remove the `.ad-del{display:none!important}` line at the end of `styles.css` and run `python3 tools/make_ps.py`.

## To decide later (added December 2026)
### Teaching hours: privacy and consent
- [ ] Teaching hours are counted automatically from class times. Today each teacher sees only their own hours (Account page and Hours tab). A school does NOT see its teachers' hours yet (`SHOW_TEACHER_HOURS_TO_SCHOOL = false` in app.js).
- [ ] Decide whether a school may see its teachers' hours, and only with the teacher's consent (a tick box when the teacher joins the school).
- [ ] If a school will not track hours, say so in the agreement (the school agrees not to track).
- [ ] Give teachers the choice (flexibility): share hours with the school, or keep them private.
- [ ] Add these points to the Teacher Agreement and the school agreement once decided.
- [x] "Class cancelled" on each class (Classes tab), so a cancelled class is not counted (Dec 5, 2026; needs supabase/stage21.sql applied).
- [x] Hours per person (Dec 5, 2026): substitutes get the days they cover (the main teacher doesn't), assistants get the classes they help with, month-by-month detail; the hours box stays hidden until a first class has taken place.
- [ ] Volunteer awards and appreciation (certificates, milestones such as 50 or 100 hours).

### Later
- [ ] Payments for class fees (some free, some paid, per school plan).
- [ ] Business and accounting dashboard for schools: classes, students, fees, income.
- [ ] Notification sender (scheduled summaries by email, then phone notifications). Settings screen is built (admins only for now).
- [ ] Gurushishya email sender (own Gmail), to remove "Supabase Auth" and the 2-per-hour limit for password emails.
- [ ] New front page with "Register your school" (preview at /?home=new).
- [x] Apply supabase/stage12.sql (several teachers, hours, references): applied Dec 6 inside stage23.sql.
- [ ] Admin access (Dec 2026): admins can read everything (view only) and every dashboard visit is recorded in "Admin activity". Review this with a lawyer, and keep the agreements in step whenever admin access changes.

### School sign-up (decided December 2, 2026)
- [x] One-page "Register your school" form, waiting screen and getting-started steps; new front page live (earlier one at /?home=old).
- [ ] School profile page with more details and a "page is X% complete" line: hold for a later feature update.
- [ ] A student or parent starting a school under the SAME account: not allowed for now (they register fresh with a different email), so one school's families are not invited to start or join another from inside it. Revisit later; consider a no-poaching line in the Teacher Agreement.

### Safety check of live features (December 2, 2026)
- [x] Admin tiers: tier 1 (Suresh) sees everything; tier 2 (Sathees) only approves schools (name, owner email, phone). Database stage15.
- [x] School registration asks for the owner's mobile number (kept private) so the admin can confirm the school before approving.
- [x] Teacher invites: the owner sees which email joined and must tap Confirm before that person can be given a class (in stage12.sql, not applied yet).
- [ ] MUST DO before "Several teachers" goes live: parents' email and mobile visible to the school owner only, not to the school's other teachers (teachers use in-app chat and reminders).
- [ ] Both admin accounts need strong passwords; consider two-step sign-in for admins.
- [x] Stage16 applied Dec 2, 2026: register first (name, email, mobile); admin confirms the person; then school setup. A confirmed person's school is live straight away.

- [ ] Later: test how school owner, teacher, student and parent roles combine on one account, with sample accounts (SURESH, Dec 4 2026).
- [x] Stage17 applied Dec 4, 2026: Decline registrations; lead admin can Pause/Resume, Delete (restorable 30 days, purged when the admin page opens) and Restore schools.
- [ ] Account delete from the admin page is not built (old button removed); accounts are deleted by Claude on request.
- [x] Stage18 applied Dec 4, 2026: practice recordings (per-school switch "recordings", off by default; 30 s default per class, up to 3 min; 3 a day; parent allows; kept 90 days) and PDF/picture attachments on teachers posts (switch "files", on).
- [ ] Recordings older than 90 days are removed when the family or teacher next opens them; add a server clean-up job later.
- [ ] Round 2: teachers attach video and audio; students add practice notes.
- [x] Stage19 applied Dec 4, 2026 (SURESH): no admin approval to register; mobile optional. Admin can still Decline a person and Pause/Delete schools.
- [ ] Later: tell the admin by email when a new school registers (needs a Brevo API key in Supabase secrets).
- [ ] Held (SURESH, Dec 5): "Class is starting" notification for online classes (banner + WhatsApp, then email via Brevo API, later phone push).
- [ ] Undecided: Sign in with Google (with or without Supabase custom domain).
- [x] Stage20 applied Dec 5, 2026: admin Needs attention, People timelines, app activity minutes.
- [ ] Next: safety flags on chats and posts (step 3), then agreements wording for monitoring (step 4).
- [x] Stage21 applied Dec 5, 2026: parent approves a child inside the app (matched by parent email); add-student form has under/over 18 first and parent first + last name.
- [ ] Later: "Not my child" button for parents; student numbers.

## Dec 6, 2026: class link and teacher approval (stage23.sql, applied)
- [x] School invites teachers (Teachers tab, on for every school now) and picks who teaches each class.
- [x] One class link per class (Students tab): WhatsApp, Email, Copy, New link (old one stops working).
- [x] /c/<code>: parent signs in with a personal email, ticks existing children or adds new ones (or "Me, 18+"), consents, sends.
- [x] Teacher (or owner) approves or declines under "Asking to join"; family sees "Waiting for the teacher".
- [x] Invited teachers may also be parents on the same email; only school OWNER emails stay apart from families.
- [ ] Parents' email and mobile are visible to the class's own teacher (needed to check a request). Decide if other teachers of the school should not see them.
- [ ] Council #1 (otonus-hub council/gurushishya-01): waiting for ChatGPT's answer.

## Later: automations in n8n (otonus.app.n8n.cloud, trial started Dec 7, 2026)
- [ ] New school alert to SURESH (WhatsApp or email) when a school registers.
- [ ] Welcome email through Brevo when a teacher or parent joins.
- [ ] Nudge the teacher when a join request waits more than 2 days.
- [ ] Daily health check (errors, stuck sign-ups) and misuse watch (many students in a day, many strangers on one link).
- [ ] Weekly class report for teachers (AI summary: who practised, who went quiet).
- [ ] Class reminder to families before class (skip cancelled days).
- [ ] Parent practice nudge after 3 quiet days (can switch off) and weekly AI progress note.
- [ ] Welcome email series for new schools; monthly AI report for SURESH.
- Could be built with n8n OR inside the app (Supabase scheduled jobs + Brevo + Claude scheduled tasks); decide before the n8n trial ends.
- AI items send only first names and practice minutes, never emails or notes.
- Rule: Supabase and Brevo keys go in n8n Credentials (pasted by SURESH), never in chat; only counts and school names leave the app.
- Decide by about Dec 19 whether to keep the paid n8n plan (14-day trial).

## SURESH's walkthrough feedback, Dec 8, 2026: built and live (stage24.sql applied). Hours can be switched on per school in Admin.
- [x] School form: "Other" art type has no box to type it. Show "Please type it" when Other is picked.
- [x] "About" box: keep simple. Label "About your school (optional, any language, Tamil is fine). You can add more later." Documents later.
- [x] "Web address" confuses people. Make it automatically from the school name, show "Your school page: …" and create a small profile page from a template the school can edit later.
- [x] Dashboard buttons: Add a class + Add a student on one line, both icons gold; move Account to the header menu (top right).
- [x] Teacher invite: right after adding, send by WhatsApp or email with a nice template ("Please confirm you teach at <school>").
- [x] Hours tab confused him. Hide it by default (only for schools that pay teachers by the hour; switch on in settings).
- [x] Order: school → teachers list → Add a class with a Teacher drop-down (Me / teachers already added / + invite a new one) and the class day and time. The teacher signs in and sees the class and time, then shares the class link.

## Editing posts (SURESH, 13 Dec 2026)
- [x] (LIVE 13 Dec) Teachers edit class posts (homework, class notes, announcements) at any time, and their own chat messages for 15 minutes. "Edited" shows; parents are not notified again; the earlier wording is kept for the school owner and lead admin only. Built on branch `edit-posts`: database `supabase/stage30.sql`, tests `tests/edit_test.py` (35/35 on a local copy). Publish order: apply stage30, then merge into `abhyasa`.
- [ ] Later, to decide: parents editing their own chat messages; editing or swapping a post's attachment; whether deleting a post should also keep its wording (today a delete removes it with its history).
