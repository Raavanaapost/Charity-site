---
name: narrated-explainer-video
description: Use when SURESH asks for a short narrated, animated explainer or promo video (Raavanaa, PractySync or any other app): phone-size MP4 with drawn scenes, captions, free voice and own music.
---

# Narrated explainer video

The method behind the Raavanaa videos of 22-25 Nov 2026 (pick-a-smile, list-your-project, how-it-works, summary, the Tamil pair and the Tamil demo). It works for any app: swap the brand section at the end.

What comes out: a 1080x1920 (phone, WhatsApp Status, Reels) MP4, 30 fps, 45-90 s, drawn figures and icons only (never real photos of children), one spoken sentence per scene, big captions, soft music made in code (no licence issues), ending on the logo with music only.

## 1. Script first, approve before building
- Write the script as a list of short sentences, one per scene (about 8-12 sentences for 60 s). Show it to SURESH as plain text and get "ok" before rendering. He often changes wording two or three times; that is cheap at this stage.
- Say the meaning plainly. SURESH rejected pure metaphors ("I don't get it"). Each line should say what happens, then the picture shows it.
- Keep a `lines.json`: `["sentence 1", ...]` or `[{"say": "spoken text", "cap": "caption text", "speed": 0.9}]` when spoken and shown text differ (names, numbers, Tamil transliteration).
- Save the approved script in project files next to the videos (e.g. `<app>/video/script-<name>.md`).

## 2. Voice (free, runs offline)
English, female (the voice SURESH likes): Kokoro TTS, `pip install kokoro-onnx soundfile`, model files `kokoro-v1.0.onnx` + `voices-v1.0.bin` (from Hugging Face `fastrtc/kokoro-onnx` or the kokoro-onnx GitHub release). Voice `af_heart`, `lang='en-us'`, speed 0.86-0.9. One clip per sentence:

```python
from kokoro_onnx import Kokoro; import json, numpy as np, soundfile as sf
k = Kokoro('kokoro-v1.0.onnx', 'voices-v1.0.bin')
for i, l in enumerate(json.load(open('lines.json'))):
    say = l['say'] if isinstance(l, dict) else l
    a, sr = k.create(say, voice='af_heart', speed=0.9, lang='en-us')
    nz = np.where(np.abs(a) > 0.01)[0]; a = a[max(0, nz[0]-400): nz[-1]+800]   # trim silence
    sf.write(f'line{i}.wav', a, sr)
```
- English, male ("profound"): style mix `0.6*k.get_voice_style('am_michael') + 0.4*k.get_voice_style('am_onyx')`, speed x0.95, 1.3 s pauses, warm echo: `ffmpeg -af "bass=g=3:f=150,aecho=0.85:0.6:45|80:0.12|0.08"`.
- Tamil: gTTS `gTTS(text, lang='ta')` (Indian Tamil female), trim with `silenceremove ... areverse ...`, about 1.1x speed. Deep male Tamil: Praat via parselmouth `call(Sound, 'Change gender', 75, 500, 0.86, 108, 0.85, 1.0)` + the echo above; casual male: formant 0.9, pitch 122, no echo. edge-tts does not work through the cloud proxy; MMS-TTS Tamil misreads words. Tamil must be checked by a Tamil speaker before use; say so every time.
- Resample every clip to 44.1 kHz mono (`v44_<i>.wav`).
- CHECK THE WORDS: run faster-whisper (`small.en` for English) on every clip and compare with the script; redo any clip that is misheard. Report "voice checked with speech recognition".

## 3. Timeline
- Lay clips end to end: first line at 1.4 s, gap 1.1 s (female) or 1.3 s (male) between sentences. Write `timeline.json` = `[{"s": start, "e": end, "words": [[word, time], ...]}]`; word times spread over the clip by character length (or from whisper word timestamps). Also write `timeline.js` = `window.TL=<same JSON>;` for the page.
- Animations key off words: `W(line, wordIndex)` gives the moment a word is spoken, so a picture pops exactly on its word.
- When the voice changes later, keep the old timeline as `timeline_old.js` (`window.TLO`) and let `warp(t)` map new time to old, so the animation follows without hand re-timing.

## 4. Pictures: one HTML page, rendered frame by frame
- `video.html` is a 1080x1920 stage with inline SVG drawings and HTML cards, and a global `render(t)` that sets every element from time `t` (no CSS animations, no timers, so every frame is exact).
- Shared helpers (Raavanaa's `v8common.js`): `ez` smooth step, `ob` overshoot pop, `win(t,a,b,c,d)` fade in a-b and out c-d, `P()` drawn person, `HRT()` heart, `DR{}` scene drawings (books, shoes, water, lamp, bag, meal...), `phoneHTML()` a phone showing a list, `pol()` polaroid, `caption(t)` big caption of the current sentence, `bigIn()` kinetic big words, `warp()`.
- Scene grammar that worked: problem in one line -> the app on a phone -> pick/submit with a tapping finger -> what makes it trusted (stamp, ticks, costs card) -> result (hearts, smiles) -> 2-4 big words in brand colours -> logo + web address pill, music only.
- Captions: Inter 800, 66 px, lower third (top 1450 px), one sentence at a time; Tamil uses Noto Sans/Serif Tamil.
- Fonts from Google Fonts (needs network); wait for `document.fonts.ready`.
- Render with Playwright (pre-installed): `node render.js test 3 12.5 40` writes test JPGs at those seconds (look at them before the full run); `node render.js full 60` writes `frames/f0000.jpg...` at 30 fps.

```js
const {chromium}=require('playwright');
(async()=>{const [mode,...rest]=process.argv.slice(2);
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
 await p.goto('file://'+__dirname+'/video.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
 const fs=require('fs');
 if(mode==='test'){for(const t of rest){await p.evaluate(t=>render(+t),t);await p.screenshot({path:`test-${t}.jpg`,type:'jpeg',quality:80});}}
 else{fs.mkdirSync('frames',{recursive:true});const fps=30,dur=+rest[0];
  for(let i=0;i<fps*dur;i++){await p.evaluate(t=>render(t),i/fps);await p.screenshot({path:`frames/f${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});}}
 await b.close();})();
```

## 5. Music made in code (`music.py`)
numpy synth at 44.1 kHz: soft piano-like notes (5 harmonics, quick attack, decay), a warm pad, an Am-F-C-G progression at about 72 bpm; sparse chords for the opening, arpeggios under the voice, a little melody in the second half, a final C major resolve under the logo, low "boom" swells on key moments, a noise-impulse reverb. Then: place each `v44_<i>.wav` at its timeline start, duck the music 45% while the voice speaks, fade in 0.8 s and out 2.2 s, mix, write `mix.wav`.

## 6. Put it together
```
ffmpeg -y -framerate 30 -i frames/f%04d.jpg -i mix.wav -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p \
  -af loudnorm=I=-15:TP=-1.5:LRA=11 -ar 44100 -c:a aac -b:a 160k -shortest -movflags +faststart <name>.mp4
```
Make a preview JPG (a strong frame) too. Save `<name>.mp4` + `preview-<name>.jpg` in project files `<app>/video/`, the sources in `<app>/video/source/<name>/` (lines.json, tts.py, music.py, video.html, timeline.json/js, render.js), and attach the MP4 to the reply. Do not delete frames until SURESH is happy, then delete them (disk is limited).

## 7. Changes and versions
- Never overwrite a video SURESH has seen: new file `-v2`, `-v3`, `-male`, `-tamil`, and keep the older ones.
- To cut or join, re-render only the frames that change and reuse the rest (bridge-ending-v5 joined frames 0-416 + 624-1442 of an earlier render).
- Tell him the length of each new version and what changed, in one short list.

## Demo (screen walk-through) videos
For "show how the app works": Playwright on the DRAFT/preview site at phone size with a CDP screencast, typed input slowed down, overlays and captions added after (`demo-tamil/record.js`, `compose.py`). Fake the sign-in (stub the identity module) and block every POST and service worker, so nothing real is sent or saved. Blur givers' and vouchers' names.

## Brand: Raavanaa (rules SURESH set, 22-25 Nov 2026)
- Look: cream #fbf6ea, deep green #1f4d3a, gold #e0a422, stage colours Initiated #1f7a47, Activated #b97a06, Impact #c8381e. Cinzel titles, Cormorant Garamond italic lines, Caveat on polaroids, Inter captions. Logo `assets/logo.png` (from raavanaa.org/img), end card "raavanaa.org".
- End on the logo with music only; do not speak "Raavanaa" at the end.
- Never say Raavanaa "belongs to all (of us)" or imply shared ownership. A good closing: "Raavanaa is a common platform, built to be transparent."
- Examples are basic needs only: school books, school shoes, a good meal, clean water, a light to study by, a school bag. No trips, birthdays, sea days or playtime.
- Raavanaa is a platform, not a receiver: never "send it to us", "our team approves". Say needs are "vouched for by the people who know them, and checked to be legitimate".
- Avoid "every gift is open for all to see"; use "every cost has a reason, every step is witnessed in the open".
- No "in memory of" in videos for now. No real children's photos or names; drawn figures only.
- Videos are not put on the site until SURESH says "post".

## Brand: another app (e.g. PractySync)
Before the script, ask SURESH (or read the app's repo/site) for: what the app does in one sentence, who it is for, the 3-5 steps a user takes, colours, fonts, logo file, web address, and any words to avoid. Then follow steps 1-7 with those in place of the Raavanaa section, and save the brand rules he gives into this skill's brand list.

## Where the sources live
Project files `raavanaa-org/video/` (MP4s, previews, scripts) and `raavanaa-org/video/source/` (per-video folders, `v8common.js`, `render.js`, `assets/`). A copy of the sources is in GitHub (see project memory for the branch and folder).
