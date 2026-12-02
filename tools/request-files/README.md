# Reading request attachments (for Claude threads)

Photos, voice notes and PDFs that people attach to a request are private (Netlify Blobs store `evidence`,
listed in the database table `suggestion_files`). Team members open them in the portal. Claude opens them with
a read-only key, so SURESH never has to download and re-upload anything (SURESH 2 Dec 2026).

1. Get the key: Netlify connector, `manage-env-vars` with `getAllEnvVars` on site
   `e73e0d17-0256-4fdc-89cd-7dd6431dca49` (charity-projects-draft = raavanaa.org). Copy the value of
   `CLAUDE_READER_KEY` into the shell variable `RK` for this run only. Never write it into a file, commit, memory or message.
2. List requests and their files (no contact details are returned):
   `RK=... node tools/request-files/fetch.mjs list` (live) or add `--draft` for the draft database.
3. Download every file of one request into a private folder:
   `RK=... node tools/request-files/fetch.mjs get S-1015 /tmp/somewhere`
4. Work on the files there (pdfimages, pdftotext, Whisper...). Children's faces never go on a page.

The key can only READ (GET). Every file read is written to the audit log as `claude-reader`.
To switch it off: delete `CLAUDE_READER_KEY` in Netlify and redeploy.
