---
name: "raavanaa-playbook"
description: "Use for any Raavanaa work (raavanaa.org, RaavanaaPost, project pages, Drive project folders, payments, pictures) to follow SURESH's stages, publish and child-privacy rules."
---

# Raavanaa playbook

Raavanaa is a volunteer charity that gives children in Sri Lanka a day of joy (school trips, beach days, meals, temple or park visits), funded by the Tamil diaspora. Vision: one tap on a phone makes a moment happen; raavanaa.org is a live, open list of projects from anywhere; all funding is public; everyone is a volunteer; organisations, individuals or groups can start a project.

## Golden rules
1. **Preview first, publish only on "post".** Each Netlify publish costs 15 credits. Before publishing, compare draft with live; if they match, don't publish. Publish only the approved change unless told otherwise.
2. **Only facts from the files.** No invented figures, names or quotes. List gaps back to SURESH.
3. **Protect children.** No recognisable child faces or children's names on any site. Anything in a `Permissions` folder is never published. Only `3 Impact/Approved for website` media may be used.
4. **School names: allowed on raavanaa.org, still off RaavanaaPost.** On 20 Nov 2026 SURESH said school names can be used on raavanaa.org project pages (e.g. Valaippadu RCTM School), and each page should carry everything the requester wrote plus a short "The impact it will make" summary. Children's names are never shown. On RaavanaaPost, school names stay off (SURESH's 9 Nov 2026 request: Choughleigh, Maha Arivagam, Sivapoomi) unless SURESH says otherwise. Town and village names are fine everywhere.
5. **Plain, short replies** with links that land on the exact page. SURESH often writes briefly from a phone.

## Project stages
| Stage | Drive folder | projects.json `status` | Page shows |
|---|---|---|---|
| Initiated | `1 Initiated` | Planning | summary, need, reach, verified |
| Activated | `2 Activated` | Active | budget, funders, date, booked, volunteers |
| Impact | `3 Impact` | Completed | story, spending, approved photos |

The folder a file sits in decides its stage. If a file seems to belong elsewhere, ask. Initiated progress % counts funded money only.

## Look and colours
- **Base look**: the members / sign-up and "coming soon" pages: warm cream background (#fbf6ea), deep green (#1f4d3a), gold accents, Cinzel titles, Inter text. Use it wherever it fits.
- **Stage colours** (same everywhere, never invent new ones): Initiated green #1f7a47, Activated amber #b97a06 (banner #eaa21c), Impact flame red #c8381e (banner #a82c16).
- **Project / request page template** (the vouching page /e/): Cinzel royal title, one-line italic serif tagline with a gold bar, stage badge and who asked, a drawing from img/project-*.svg picked by the kind of day (never a photo of children), "At a glance" tiles (the day, where, children, when), the story in a serif font, "Where this need stands" journey, "What it costs" lines and total, then vouching.

## Drive layout
One folder per project under **Raavanaa – Projects**, named `YYYY-MM <Place> <What>`, with subfolders `1 Initiated`, `2 Activated`, `3 Impact/Approved for website`, `Permissions`. Reuse existing folders. The Drive connector only downloads files under 10 MB; bigger videos come via the project chat.

## Recordings
Tamil recordings: transcribe with faster-whisper large-v3 (language `ta`, 16 kHz mono wav passed as a numpy array), translate to English, save transcripts next to the recording. Needs huggingface.co allowed in the environment. Use the raavanaa-evidence-reader skill to draft the Initiated summary.

## Sites (all in GitHub Raavanaapost/Charity-site, Netlify)
- **raavanaa.org**: work on `draft` (preview draft--charity-projects-draft.netlify.app), merge to `main` on "post". Still behind `SITE_PASSWORD`. Projects in `projects.json` (with a one-line `tagline`).
- **RaavanaaPost** (raavanaapost.raavanaa.org): `raavanaapost` branch; every push goes live, so build and screenshot locally and push only after "post". Stories in `source/content/load-news.php`; commit the rebuilt `site/` folder. "Rotate front" = set the next story key in `source/content/front-lead.txt`.
- Bowling league page is a separate repo (Raavanaapost/raavanaa-bowling). Never mention bowling on the raavanaa.org About page.

## Payments
**Launch decision (SURESH, 12 Nov 2026): no card payments at launch.** Donate opens a short "I'd like to give" pledge form (name, WhatsApp or email, rough amount, project or moment, how to be listed: name and amount / name only / anonymous / own wording; ready-made amounts tied to real things, and "brings <project> to N% of its goal" when there is a goal). A volunteer replies personally; SURESH wants this for closeness with every giver. **Never put bank details on any page.** They go only in a personal reply from the official email, and the form says so, to guard against people pretending to be Raavanaa. Record every gift on the project's money page so the open-books promise holds.
PayHere code stays built but off until volume grows (`PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET` in Netlify; sandbox unless `PAYHERE_LIVE=yes`; gifts count only after notify at `/api/give/payhere`). PayHere rejects password-protected or "coming soon" sites, so the password must come off before registering. Donating never needs an account. Stripe (CAD) build is a fallback only.

## Pictures
Replace real child photos with drawings or AI illustrations. Image rules: photo-realistic Sri Lankan scenes, warm and dignified, no recognisable faces, no text or logos, 16:9, and for future days show the place and hope, not the day. Picture robot: `.github/workflows/raavanaapost-pictures.yml` in Charity-site using `GEMINI_API_KEY`; captions end "(AI illustration)". "run" means re-run it. Don't rely on automatic face blurring.

## Strategy and direction (12 Nov 2026)
- Launch first, build as you go. Only must-haves before lifting the password: real child photos off RaavanaaPost, Charity-site code private on GitHub, a real-phone check, a money page for the Kandy trip (27 Nov). A launch "post" also takes any unposted draft work live; say so to SURESH.
- Study doc "Making Raavanaa stand out": https://claude.ai/artifact/VsRgeEZBScvAdQ6xZqZ7R8. Main ideas: Gift a Moment is the heart of the brand; "your moment happens on the day" (same-day photo and Tamil voice note); a money page per project; member ladder (Friend, Moment Maker, Voucher, Champion, Initiator, City ambassador); a published "Raavanaa Standard" and "five checks before you give".
- Copycats: the law protects the name, logo and files, not the idea. Protect with a Sri Lankan trademark, private code, owned web addresses, and above all trust, track record and launching first.
- Borrowed from a Princess Margaret walk pledge page: personal pages with a goal and progress bar (later, on family pages /m/) and a yearly Raavanaa Walk in diaspora cities.
None of the later ideas are approved to build yet; ask SURESH before starting one.

## Reference
Full playbook doc: https://claude.ai/artifact/ENhwyQ6Rry2RzvgMpRzSCz. Process notes: raavanaa-process/README.md in the project files.