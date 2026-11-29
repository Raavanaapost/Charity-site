---
name: "raavanaa-evidence-reader"
description: "Use when Raavanaa project evidence (videos, voice notes, photos, documents) is shared, to pull out the facts, draft the Initiated summary and list what's missing."
---

# Raavanaa evidence reader

The user (Suresh or Pathy) is not technical. Replies must be short and plain.

## 1. Collect
- Look at the files attached to the chat.
- Also check the project folder in the raavanaabowling Google Drive: "Raavanaa – Projects" / "<YYYY-MM> <Town> <Name>" / 1 Initiated, 2 Activated, 3 Impact, Permissions.
- Copy files to the scratchpad before working on them. Never change the originals.

## 2. Read each file
- **Video:**
  - Use `ffprobe` for the length and size.
  - Make contact sheets with `ffmpeg -i in.mp4 -vf "fps=1/3,scale=480:-1,tile=4x3" sheet%d.jpg` and look at them.
  - Take full-size frames at good moments. Crop and enlarge any boards, signs, charts or papers, then read them: school details, pupil counts by grade and gender, notices, prices.
  - Note who is speaking (role only: principal, teacher, parent), the setting, and whether any children are visible.
- **Photos:** read every sign and document in them, in Tamil, Sinhala and English, and translate the key lines.
- **Voice notes and speech in videos:**
  - Check whether a speech-to-text tool exists (`whisper`, `faster_whisper`, `vosk`). If one does, transcribe and translate.
  - If none exists, say so plainly. Give the length and date of each recording. Ask the user for 3–4 lines on what was said. Do not guess the content.
- **Documents:** read them fully (PDF, Word, Google Docs). Pull out amounts, dates, names (first names only), counts and signatures.

## 3. Draft (in the chat)
Use these headings:
- **What we know:** facts, each with its source (sign photo, video at 1:15, voice note 16 Oct).
- **Couldn't read:** files or parts that couldn't be read, and why.
- **Missing for Initiated:**
  - what is asked for;
  - number of children and their ages or grades;
  - who is asking (first name and role) and how we know them;
  - cost or quote and what it covers;
  - date;
  - parent or guardian photo permission (check the Permissions folder);
  - written confirmation from the organisation.
- **Safety notes:** what must stay private.

## 4. Child safety (always)
- Faces only with parent or guardian permission.
- First names only. No full names, addresses or schools on anything public.
- The Smile Map marks the town, never a home or school.
- Evidence files are private, team only. Never publish evidence photos, school signs or videos.
- For RaavanaaPost or raavanaa.org, describe the place only as "a primary school in <town>".

## 5. After the user confirms
Offer to:
- file a short written summary into the project's 1 Initiated folder;
- add a public-safe line to RaavanaaPost's "needs we follow". RaavanaaPost changes go live straight away, so only do this when asked.