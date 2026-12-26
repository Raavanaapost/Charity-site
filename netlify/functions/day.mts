// The project day, live (SURESH 26 Nov 2026, Kandy trip: sponsors should feel the day as it happens).
//   GET    /day/:token                  the organiser's phone page: post a photo and a line, or a receipt.
//                                        Posting needs a Netlify Identity sign-in; the first account keeps the link (25 Dec 2026).
//   GET    /api/day/:token              what this link has posted (for the phone page)
//   POST   /api/day/:token              { kind: live|receipt, title, body, item, amount, image (data URL) }
//   DELETE /api/day/:token/:id          take one of this link's own posts down (wrong photo)
//   GET    /api/day/photo/:key          a day photo
//   POST   /api/day/:token/tus          a video or document, sent in 3 MB parts (tus); HEAD/PATCH /api/day/:token/tus/:id
//   DELETE /api/day/:token/media/:id    take one of this link's own videos or documents down
//   GET    /api/media/:id?e=&s=         a video or document by a short-lived signed address (or ?pub=1 once the team made it public)
//   GET    /thanks/:token               a sponsor's own thank-you page (from the children and the school), never listed
// The team makes links in the portal (Followers & updates) and can stop them at any time.
import type { Config, Context } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { dayStore, savePhoto, photoUrl } from "../lib/day.mts";
import { dayLinkHolder } from "../lib/day-signin.mts";
import { dayAlert } from "../lib/day-alert.mts";
import { tusCreate, tusHead, tusPatch, tusOptions, fileIt, serveMedia, signedUrl, checkSigned, myUploads, getMeta, type Meta } from "../lib/day-media.mts";
import data from "../../projects.json" with { type: "json" };

type P = { slug?: string; title?: string; goal?: number | string; budget?: { item?: string; amount?: number | string }[]; currency?: string; day_steps?: string[]; places?: { name?: string }[] };
const PROJECTS: P[] = ((data as { projects?: P[] }).projects || []).filter((p) => p && p.slug);
const proj = (slug: string) => PROJECTS.find((p) => p.slug === slug);
const num = (v: unknown) => { const n = parseFloat(String(v ?? "").replace(/[^0-9.]/g, "")); return isFinite(n) ? n : 0; };
const goalOf = (p?: P) => (p ? num(p.goal) || (p.budget || []).reduce((t, x) => t + num(x.amount), 0) : 0);
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const clip = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max).replace(/[<>]/g, "");
const lines = (v: unknown, max: number) => String(v ?? "").split(/\r?\n/).map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, max).replace(/[<>]/g, "");
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const rs = (n: number, cur = "Rs ") => `${cur}${Math.round(n).toLocaleString("en-US")}`;

const STEPS = ["We are on our way", "We have arrived", "Lunch together", "On the way home", "Home safe"];
const stepsFor = (p?: P) => (p?.day_steps?.length ? p.day_steps : p?.places?.length ? ["We are on our way", ...p.places.map((x) => `At ${x.name}`), "Lunch together", "Home safe"] : STEPS);

const html = (title: string, body: string, extraHead = "") => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${esc(title)} · Raavanaa</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&display=swap" rel="stylesheet">
<style>
:root{--bg:#f6efe2;--card:#fffaf2;--ink:#2b2520;--soft:#6d6157;--red:#b4402a;--line:#e7dccb;--green:#2f7d4f}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:34rem;margin:0 auto;padding:20px 16px 48px}.logo{display:block;width:150px;margin:6px auto 18px}
.card{background:var(--card);border-radius:18px;box-shadow:0 8px 30px #0001;padding:22px 20px;margin:0 0 16px}
h1{font-family:Cinzel,Georgia,serif;font-size:1.55rem;line-height:1.25;margin:0 0 .4rem}h2{font-size:1.05rem;margin:0 0 .6rem}
.soft{color:var(--soft);font-size:.92rem}a{color:var(--red);font-weight:600}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.chips button{border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:9px 14px;font:inherit;font-size:.95rem;color:var(--ink)}
.chips button.on{border-color:var(--red);background:var(--red);color:#fff}
label{display:block;font-weight:600;font-size:.95rem;margin:12px 0 6px}input,textarea{width:100%;font:inherit;padding:12px;border:1.5px solid var(--line);border-radius:12px;background:#fff}
.btn{display:block;width:100%;border:0;border-radius:14px;background:var(--red);color:#fff;font:inherit;font-weight:700;font-size:1.1rem;padding:15px;margin-top:16px;text-align:center;text-decoration:none}
.btn.ghost{background:#fff;color:var(--red);border:1.5px solid var(--red)}
.pick{display:flex;align-items:center;justify-content:center;gap:10px;border:2px dashed var(--line);border-radius:14px;padding:18px;background:#fff;font-weight:700;color:var(--red)}
.pick img{max-width:100%;border-radius:10px}.seg{display:flex;gap:8px;margin:0 0 6px}.seg button{flex:1;padding:11px;border-radius:12px;border:1.5px solid var(--line);background:#fff;font:inherit;font-weight:600}
.seg button.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.post{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--line)}.post img{width:64px;height:64px;object-fit:cover;border-radius:10px}
.post b{display:block}.post small{color:var(--soft)}.post button{margin-left:auto;border:0;background:none;color:var(--red);font:inherit;font-size:.85rem}
.ok{background:#e8f4ec;color:var(--green);border-radius:12px;padding:12px;font-weight:600}
.thumbs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0 0}.thumbs div{position:relative}.thumbs img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;display:block}.thumbs button{position:absolute;top:3px;right:3px;width:26px;height:26px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font-size:16px;line-height:26px;padding:0}.thumbs .bad img{outline:3px solid var(--red)}
.gal{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.gal figure{margin:0;min-width:0;font-size:.78rem;color:var(--soft)}.gal img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;display:block}.gal .doc{display:flex;align-items:center;justify-content:center;aspect-ratio:1;border-radius:10px;background:#fff;border:1.5px solid var(--line);font-size:2rem}.gal video{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;display:block;background:#000}
.thumbs .file{display:flex;flex-direction:column;align-items:center;justify-content:center;aspect-ratio:1;border-radius:10px;background:#fff;border:1.5px solid var(--line);font-size:.7rem;padding:4px;text-align:center;overflow:hidden;word-break:break-all}.thumbs .file i{font-style:normal;font-size:1.6rem}.thumbs .file s{text-decoration:none;color:var(--green);font-weight:700}
.thumbs .bad .file{outline:3px solid var(--red)}.pick.doc{border-style:solid;font-weight:600;padding:12px}
.gal b{display:block;color:inherit;font-size:.8rem;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gal .w{color:#b36b00}.gal button{border:0;background:none;color:var(--red);font:inherit;font-size:.78rem;padding:2px 0}

.dear{font-family:Cinzel,Georgia,serif;font-size:2rem;line-height:1.2;margin:0 0 14px;color:var(--red)}
.msg{white-space:pre-line;font-size:1.08rem}.from{margin-top:16px;font-style:italic;color:var(--soft)}
.photo{width:100%;border-radius:14px;margin:6px 0 10px;display:block}.video{position:relative;padding-top:56.25%;border-radius:14px;overflow:hidden;margin:6px 0 10px}.video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.part{display:flex;gap:14px;align-items:center}.ring{flex:none;width:84px;height:84px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:1.15rem;color:var(--red)}
.memory{text-align:center;border:1.5px solid #e8c9a0;background:#fff7ea;border-radius:16px;padding:14px;margin:0 0 16px}.memory b{display:block;font-family:Cinzel,Georgia,serif;font-size:1.2rem}
</style>${extraHead}</head><body><main><img class="logo" src="/img/logo-450.webp?v=6" alt="Raavanaa" onerror="this.style.display='none'">${body}</main></body></html>`,
  { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

const notFound = () => html("Link not found", `<section class="card"><h1>This link is not active</h1><p>It may have been stopped by the team. Please ask the Raavanaa volunteer for a new one.</p></section>`);

// The organiser's phone page.
function phonePage(token: string, p: P | undefined, slug: string, label: string) {
  const steps = stepsFor(p);
  // The link is forwarded on WhatsApp: a simple preview (the trip drawing, "Add your trip photos"), never a child's photo.
  const pic = String((p as any)?.day_preview || (p as any)?.cover || "/img/og-share.jpg");
  const og = `<meta property="og:title" content="Add your trip photos"><meta property="og:description" content="${esc(p?.title || slug)}">
<meta property="og:image" content="https://raavanaa.org${esc(pic.startsWith("/") ? pic : "/" + pic)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`;
  return html(`Add your trip photos`, `
<section class="card"><p class="soft" style="margin:0">Posting to</p><h1>${esc(p?.title || slug)}</h1>
<p class="soft" style="margin:0">${label ? `Link for ${esc(label)}. ` : ""}Add photos, videos and documents any time, as many as you like. The team checks each one before it goes on the project page. You can forward this link to others who took photos.</p></section>
<section class="card" id="signin" hidden><h2>Sign in to post</h2>
<p class="soft">So only you can post with this link. One tap with Google, or your email and password.</p>
<a class="btn" href="/members?google=1&next=/day/${esc(token)}">Continue with Google</a>
<p style="text-align:center;margin:.8rem 0 0"><a href="/members?signin&next=/day/${esc(token)}">Sign in with email</a></p></section>
<form class="card" id="f">
  <div class="seg"><button type="button" class="on" data-k="live">Photo and news</button><button type="button" data-k="receipt">A receipt</button></div>
  <div data-live>
    <label>What is happening?</label>
    <div class="chips">${steps.map((s) => `<button type="button" data-t="${esc(s)}">${esc(s)}</button>`).join("")}</div>
    <input name="title" maxlength="120" placeholder="Or write your own title">
    <label for="body">A line or two (optional)</label>
    <textarea id="body" name="body" rows="3" maxlength="1200" placeholder="For example: The children saw the temple and the elephants. Everyone is happy."></textarea>
  </div>
  <div data-receipt hidden>
    ${(p?.budget || []).filter((x) => x && x.item).length ? `<label>Which part of the budget?</label>
    <div class="chips" data-lines>${(p?.budget || []).filter((x) => x && x.item).map((x) => `<button type="button" data-line="${esc(x.item)}">${esc(String(x.item).split(/[(,]/)[0].trim())}</button>`).join("")}<button type="button" data-line="">Something else</button></div>` : ""}
    <label for="item">What was paid for</label><input id="item" name="item" maxlength="120" placeholder="For example: Bus to Kandy and back">
    <label for="amount">How much (Rs)</label><input id="amount" name="amount" inputmode="decimal" placeholder="30000">
  </div>
  <label>Photos and videos</label>
  <label class="pick" id="pick" for="photo">📷 <span>Take or choose photos or videos</span></label>
  <input id="photo" type="file" accept="image/*,video/*" multiple hidden>
  <div class="thumbs" id="thumbs"></div>
  <div data-live><label class="pick doc" for="docs">📄 <span>Add a letter, bill or list</span></label>
  <input id="docs" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.odt,.ods,.csv,.txt,image/*" multiple hidden>
  <p class="soft" style="margin-top:6px">Documents go only to the Raavanaa team, never on the page. Videos up to about 2 minutes (300 MB); a long one can go in parts.</p></div>
  <p class="soft">No children's names, ever. Photos only with the school's permission.</p>
  <button class="btn" type="submit">Post now</button>
  <p id="msg" class="soft" hidden></p>
</form>
<section class="card"><h2>Your photos and posts</h2><div id="list"><p class="soft">Nothing yet.</p></div>
<p><a href="/projects/${esc(slug)}#live" target="_blank" rel="noopener">See the project page</a></p></section>
<script>
(() => {
  const T = ${JSON.stringify(token)}, f = document.getElementById("f"), msg = document.getElementById("msg");
  // Posting needs a sign-in (Netlify Identity, 25 Dec 2026). keep-signed-in.js gives a fresh token.
  const tok = () => (window.raavAuth ? window.raavAuth.token() : Promise.resolve("")).catch(() => "");
  const auth = async () => { const t = await tok(); return t ? { Authorization: "Bearer " + t } : {}; };
  const back = encodeURIComponent("/day/" + T);
  tok().then(t => { if (t) return; const box = document.getElementById("signin"); if (box) box.hidden = false; f.hidden = true; });
  let kind = "live", photos = [], lineSent = false, line = ""; // several photos in one go (SURESH 26 Dec 2026)
  const say = (t, ok) => { msg.hidden = false; msg.className = ok ? "ok" : "soft"; msg.textContent = t; };
  f.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { kind = b.dataset.k; f.querySelectorAll("[data-k]").forEach(x => x.classList.toggle("on", x === b));
    f.querySelectorAll("[data-live]").forEach(x => x.hidden = kind !== "live"); f.querySelector("[data-receipt]").hidden = kind !== "receipt"; if (kind === "receipt") { photos = photos.slice(-1); drawThumbs(); } pickTxt(); });
  // Each bill belongs to one line of the budget, so the money page shows planned against spent (26 Nov 2026).
  f.querySelectorAll("[data-line]").forEach(b => b.onclick = () => { line = b.dataset.line; f.querySelectorAll("[data-line]").forEach(x => x.classList.toggle("on", x === b));
    if (line && !f.item.value.trim()) f.item.value = b.textContent; f.item.focus(); });
  f.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { f.title.value = b.dataset.t; f.querySelectorAll("[data-t]").forEach(x => x.classList.toggle("on", x === b)); f.body.focus(); });
  // Make each photo small on the phone before sending (about 1600 px, JPEG). More can be added; each can be taken off.
  const small = file => new Promise((ok, no) => { const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.82)); };
    img.onerror = () => { URL.revokeObjectURL(url); no(); }; img.src = url; });
  const pickTxt = () => { document.getElementById("pick").innerHTML = "📷 <span>" + (photos.length ? "Add more" : kind === "receipt" ? "Take a photo of the receipt" : "Take or choose photos or videos") + "</span>"; };
  const mb = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
  const drawThumbs = () => { const t = document.getElementById("thumbs");
    t.innerHTML = photos.map((x, i) => '<div class="' + (x.bad ? "bad" : "") + '">' + (x.data ? '<img src="' + x.data + '" alt="">'
      : '<span class="file"><i>' + (x.kind === "video" ? "🎬" : "📄") + '</i>' + (x.file.name.length > 16 ? x.file.name.slice(0, 13) + "…" : x.file.name).replace(/</g, "&lt;") + '<br>' + (x.pct != null ? "<s>" + x.pct + "%</s>" : mb(x.file.size)) + '</span>')
      + '<button type="button" data-x="' + i + '" aria-label="Take off">×</button></div>').join("");
    t.querySelectorAll("[data-x]").forEach(b => b.onclick = () => { photos.splice(+b.dataset.x, 1); drawThumbs(); pickTxt(); }); };
  const addFiles = async (files, doc) => {
    for (const file of files) {
      if (!doc && String(file.type).startsWith("video/")) { if (kind === "receipt") continue; if (file.size > 300 * 1048576) { say("One video is over 300 MB (about 2 minutes). Please send a shorter part."); continue; } photos.push({ file, kind: "video" }); continue; }
      if (doc) { if (file.size > 25 * 1048576) { say("One document is over 25 MB."); continue; } photos.push({ file, kind: "document" }); continue; }
      try { photos.push({ data: await small(file) }); } catch { say("One photo could not be opened. Please try another one."); }
    }
    if (kind === "receipt") photos = photos.filter(x => x.data).slice(-1);
    drawThumbs(); pickTxt();
  };
  document.getElementById("photo").onchange = async e => { const files = Array.from(e.target.files || []); e.target.value = ""; await addFiles(files, false); };
  document.getElementById("docs").onchange = async e => { const files = Array.from(e.target.files || []); e.target.value = ""; await addFiles(files, true); };
  // A video or document goes in 3 MB parts with tus (vendor/tus.min.js): after a dropped signal it carries on where it stopped.
  const sendFile = (x, meta, onPct) => new Promise((ok, no) => {
    if (!window.tus) return no(new Error("Please reload the page and try again."));
    const up = new tus.Upload(x.file, { endpoint: "/api/day/" + T + "/tus", chunkSize: 3 * 1024 * 1024, retryDelays: [0, 2000, 5000, 10000, 20000, 30000],
      metadata: { kind: x.kind, filename: x.file.name, filetype: x.file.type || "application/octet-stream", title: meta.title || "", body: meta.body || "" },
      onBeforeRequest: async rq => { const a = await auth(); if (a.Authorization) rq.setHeader("Authorization", a.Authorization); },
      storeFingerprintForResuming: true, removeFingerprintOnSuccess: true,
      onProgress: (a, b) => onPct(Math.floor(a / b * 100)), onSuccess: () => ok(), onError: er => { const r = er && er.originalResponse; no(new Error(r && r.getBody && r.getBody() || "The signal dropped.")); } });
    up.findPreviousUploads().then(prev => { if (prev.length) up.resumeFromPreviousUpload(prev[0]); up.start(); }).catch(() => up.start());
  });
  const when = iso => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" });
  const load = async () => {
    const d = await fetch("/api/day/" + T).then(r => r.json()).catch(() => ({ posts: [] }));
    const l = document.getElementById("list");
    // A gallery, newest first: photos as small pictures with time and state; lines without a photo below them.
    const ps = (d.posts || []).slice().sort((a, b) => String(b.at).localeCompare(String(a.at))), pics = ps.filter(p => p.image), lines = ps.filter(p => !p.image);
    const t = s => String(s || "").replace(/</g, "&lt;");
    const media = (d.media || []).filter(x => x.state !== "uploading"), stateTxt = x => x.kind === "document" ? "only the team" : x.state === "waiting" ? '<span class="w">waiting</span>' : x.state === "sponsor" ? "on the sponsor's page" : "on the page";
    const mediaFig = x => '<figure>' + (x.kind === "video" ? '<video src="' + x.url + '#t=0.5" preload="metadata" playsinline controls></video>' : '<a class="doc" href="' + x.url + '" target="_blank" rel="noopener">📄</a>') + '<b>' + t(x.kind === "document" ? x.name : x.title || x.name) + '</b>' + when(x.at) + ' · ' + stateTxt(x) + '<br><button type="button" data-mdel="' + x.id + '">Take down</button></figure>';

    const figs = pics.map(p => ({ at: p.at, h: null, p })).concat(media.map(x => ({ at: x.at, h: mediaFig(x) }))).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    l.innerHTML = ps.length || media.length ? (figs.length ? '<div class="gal">' + figs.map(f => f.h || [f.p].map(p => '<figure><img src="' + p.image + '" alt="" loading="lazy"><b>' + (p.kind === "receipt" ? "Receipt: " : "") + t(p.title) + '</b>' + when(p.at) + (p.kind === "receipt" ? " · Rs " + Math.round(p.amount).toLocaleString("en-US") : "") + (p.waiting ? ' · <span class="w">waiting</span>' : p.kind === "receipt" ? "" : " · on the page") + '<br><button type="button" data-del="' + p.id + '">Take down</button></figure>')[0]).join("") + '</div>' : "")
      + lines.map(p => '<div class="post"><div><b>' + t(p.title) + '</b><small>' + when(p.at) + ' Sri Lanka time</small></div><button type="button" data-del="' + p.id + '">Take down</button></div>').join("") : '<p class="soft">Nothing yet.</p>';
    l.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again"; return; } await fetch("/api/day/" + T + "/" + b.dataset.del, { method: "DELETE", headers: await auth() }); load(); });
    l.querySelectorAll("[data-mdel]").forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again"; return; } await fetch("/api/day/" + T + "/media/" + b.dataset.mdel, { method: "DELETE", headers: await auth() }); load(); });
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = f.querySelector(".btn");
    const base = { kind, title: f.title.value.trim(), body: f.body.value.trim(), item: f.item.value.trim(), amount: f.amount.value, line: kind === "receipt" ? line : "" };
    if (kind === "live" && !base.title && !photos.length) return say("Pick what is happening, or add a photo.");
    if (kind === "receipt" && (!base.item || !photos.length)) return say("Write what was paid for and add a photo of the receipt.");
    btn.disabled = true;
    const send = async body => { const r = await fetch("/api/day/" + T, { method: "POST", headers: { "Content-Type": "application/json", ...(await auth()) }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.ok) throw new Error(d.error || "Could not post just now."); };
    const had = photos.length; let sent = 0, err = "";
    if (!had) { btn.textContent = "Posting…"; try { await send({ ...base, image: "" }); } catch (er) { err = er.message; } }
    // One photo at a time ("3 of 8 sent"): a weak signal loses only the one that failed, which stays for another try.
    // The place and the line go with the first photo only, so the page shows them once.
    for (const x of photos.slice()) {
      btn.textContent = "Sending " + (sent + 1) + " of " + had + "…";
      try {
        if (x.data) await send({ ...base, body: lineSent ? "" : base.body, image: x.data });
        else await sendFile(x, { title: base.title, body: lineSent ? "" : base.body }, pct => { x.pct = pct; btn.textContent = "Sending " + (sent + 1) + " of " + had + " · " + pct + "%"; drawThumbs(); });
        photos.splice(photos.indexOf(x), 1); sent++; lineSent = true; x.bad = false;
      } catch (er) { x.bad = true; x.pct = null; err = er.message; }
    }
    drawThumbs(); pickTxt();
    if (!photos.length && !err) {
      f.reset(); lineSent = false; line = ""; f.querySelectorAll("[data-line]").forEach(x => x.classList.remove("on")); f.querySelectorAll("[data-t]").forEach(x => x.classList.remove("on"));
      say(kind === "receipt" ? "Receipt sent. A Raavanaa team member checks it, then it shows on the money page. Thank you!" : had ? (had > 1 ? "All " + had + " sent. " : "Sent. ") + "The Raavanaa team checks each one before it goes on the project page. Thank you!" : "Posted. It is on the project page now. Thank you!", true);
    } else say((sent ? sent + " of " + had + " sent. " : "") + (photos.length ? photos.length + " did not go (marked red). Tap Post now to try again: a video carries on where it stopped." : err));
    load();
    btn.disabled = false; btn.textContent = "Post now";
  };
  load();
})();
</script>`, og + `<script src="/keep-signed-in.js"></script><script src="/vendor/tus.min.js"></script>`);
}

const ytId = (u: string) => (/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/.exec(u) || [])[1] || "";

async function thanksPage(db: ReturnType<typeof getDatabase>, token: string) {
  const [t] = (await db.sql`SELECT * FROM sponsor_thanks WHERE token = ${token} AND NOT hidden`) as Record<string, any>[];
  if (!t) return notFound();
  if (!t.opened_at) await db.sql`UPDATE sponsor_thanks SET opened_at = NOW() WHERE token = ${token}`;
  const p = proj(t.slug), goal = goalOf(p), cur = p?.currency || "Rs ";
  const [g] = t.give_ref ? ((await db.sql`SELECT amount_value, tribute FROM give_requests WHERE ref = ${t.give_ref}`) as Record<string, any>[]) : [];
  const part = g ? num(g.amount_value) : 0, pct = goal && part ? Math.min(100, Math.round((part / goal) * 100)) : 0;
  const tr = g && g.tribute && g.tribute.name ? g.tribute : null;
  const vid = ytId(String(t.video || ""));
  return html(`A thank-you for ${t.to_name}`, `
${tr ? `<div class="memory"><span class="soft">${esc(tr.words || "In loving memory of")}</span><b>${esc(tr.name)}</b></div>` : ""}
<section class="card"><p class="dear">Dear ${esc(t.to_name)},</p>
${t.image ? `<img class="photo" src="${esc(photoUrl(t.image))}" alt="">` : ""}
${t.message ? `<div class="msg">${esc(t.message)}</div>` : ""}
${vid ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${vid}" allowfullscreen title="Video"></iframe></div>` : t.video ? `<p><a class="btn ghost" href="${esc(t.video)}" target="_blank" rel="noopener">Watch the video</a></p>` : ""}
${t.letter ? `<img class="photo" src="${esc(photoUrl(t.letter))}" alt="The letter">` : ""}
${t.from_line ? `<p class="from">With love and thanks,<br>${esc(t.from_line)}</p>` : ""}</section>
${part ? `<section class="card part"><div class="ring" style="background:conic-gradient(var(--red) ${pct * 3.6}deg,#f0e4d3 0)"><span style="background:var(--card);width:66px;height:66px;border-radius:50%;display:grid;place-items:center">${pct}%</span></div>
<div><b>Your part of the day</b><br>${esc(rs(part, cur))} of the ${esc(rs(goal, cur))} it cost${p?.title ? ` for “${esc(p.title)}”` : ""}. It happened because of you.</div></section>` : ""}
<section class="card"><a class="btn" href="/projects/${esc(t.slug)}#live">See the day as it happened</a><a class="btn ghost" href="/projects/${esc(t.slug)}/money">See where every rupee went</a></section>
<p class="soft" style="text-align:center">This page was made just for you. Shared with you by Raavanaa.<br>To protect the children and families, Raavanaa never passes on contact details. To send them a message, reply to the Raavanaa volunteer who sent you this page.</p>`);
}

export default async (req: Request, context: Context) => {
  const path = new URL(req.url).pathname;
  const db = getDatabase();

  // A day photo
  let m = /^\/api\/day\/photo\/(.+)$/.exec(path);
  if (m && req.method === "GET") {
    const key = decodeURIComponent(m[1]);
    if (!/^[a-z0-9-]{1,80}\/[a-z0-9-]+\.(jpg|png|webp)$/.test(key)) return new Response("Not found", { status: 404 });
    const r = await dayStore(context).getWithMetadata(key, { type: "arrayBuffer" });
    if (!r) return new Response("Not found", { status: 404 });
    return new Response(r.data as ArrayBuffer, { headers: { "Content-Type": String((r.metadata as Record<string, unknown>)?.type || "image/jpeg"), "Cache-Control": "public, max-age=86400, immutable" } });
  }

  // A sponsor's thank-you page
  m = /^\/thanks\/([0-9a-f]{32})\/?$/.exec(path);
  if (m && req.method === "GET") return thanksPage(db, m[1]);
  if (/^\/thanks\//.test(path)) return notFound();

  const prod = context?.deploy?.context === "production";
  // A video or document by its signed address (team, the sponsor's page, the phone that sent it) or, once public, by ?pub=1.
  m = /^\/api\/media\/([a-z0-9]{20})$/.exec(path);
  if (m && (req.method === "GET" || req.method === "HEAD")) {
    const u = new URL(req.url);
    let ok = await checkSigned(prod, m[1], u.searchParams.get("e"), u.searchParams.get("s"));
    if (!ok && u.searchParams.get("pub") === "1") {
      const [r] = (await db.sql`SELECT 1 FROM event_materials WHERE store = 'daymedia' AND blob = ${m[1]} AND kind = 'video' AND status = 'public' LIMIT 1`) as Record<string, any>[];
      ok = !!r;
    }
    if (!ok) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    return serveMedia(req, prod, m[1], { download: u.searchParams.get("dl") === "1" });
  }

  // Videos and documents from the phone link, in parts (tus).
  m = /^\/api\/day\/([0-9a-f]{32})\/(tus|media)(?:\/([a-z0-9]{20}))?\/?$/.exec(path);
  if (m) {
    if (req.method === "OPTIONS") return tusOptions();
    const [link] = (await db.sql`SELECT token, slug, label FROM day_links WHERE token = ${m[1]} AND stopped_at IS NULL`) as Record<string, any>[];
    if (!link) return new Response("This link has been stopped. Please ask the team for a new one.", { status: 403, headers: { "Tus-Resumable": "1.0.0", "Cache-Control": "no-store" } });
    if (req.method === "POST" || req.method === "PATCH" || req.method === "DELETE") { const h = await dayLinkHolder(db, req, link.token); if (!h.ok) return new Response(h.error, { status: h.status, headers: { "Tus-Resumable": "1.0.0", "Cache-Control": "no-store" } }); }
    const finish = async (meta: Meta) => { await fileIt(db, meta); const job = dayAlert(db, context, meta.slug); if (typeof (context as any)?.waitUntil === "function") (context as any).waitUntil(job); else await job; };
    if (m[2] === "tus" && !m[3] && req.method === "POST") return tusCreate(req, prod, { token: link.token, slug: link.slug, label: link.label });
    if (m[2] === "tus" && m[3] && req.method === "HEAD") return tusHead(prod, link.token, m[3]);
    if (m[2] === "tus" && m[3] && req.method === "PATCH") return tusPatch(req, prod, link.token, m[3], finish);
    if (m[2] === "media" && m[3] && req.method === "DELETE") {
      const meta = await getMeta(prod, m[3]);
      if (!meta || meta.token !== link.token) return json({ ok: false, error: "Not found" }, 404);
      await db.sql`UPDATE event_materials SET status = 'hidden', reason = 'taken down from the phone link' WHERE store = 'daymedia' AND blob = ${m[3]}`;
      return json({ ok: true });
    }
    return json({ ok: false, error: "Not allowed" }, 405);
  }

  m = /^\/(?:api\/)?day\/([0-9a-f]{32})(?:\/(\d+))?\/?$/.exec(path);
  if (!m) return path.startsWith("/day/") ? notFound() : json({ ok: false, error: "Not found" }, 404);
  const token = m[1], id = Number(m[2] || 0), api = path.startsWith("/api/");
  const [link] = (await db.sql`SELECT token, slug, label FROM day_links WHERE token = ${token} AND stopped_at IS NULL`) as Record<string, any>[];
  if (!link) return api ? json({ ok: false, error: "This link has been stopped. Please ask the team for a new one." }, 403) : notFound();
  const by = `day:${token}`;

  if (!api && req.method === "GET") return phonePage(token, proj(link.slug), link.slug, link.label);

  if (req.method === "GET") {
    const rows = (await db.sql`SELECT id, title, body, image, kind, amount, created_at, waiting FROM project_updates WHERE posted_by = ${by} AND (NOT hidden OR waiting) ORDER BY created_at DESC LIMIT 100`) as Record<string, any>[];
    // Its videos and documents too: still arriving, waiting, shown (public or the sponsor's page only), never the taken-down ones.
    const ids = (await myUploads(prod, token)).slice(0, 60), media: Record<string, unknown>[] = [];
    const st = ids.length ? (await db.sql`SELECT blob, status FROM event_materials WHERE store = 'daymedia' AND blob = ANY(${ids})`) as Record<string, any>[] : [];
    for (const id of ids) {
      const mm = await getMeta(prod, id); if (!mm) continue;
      const s = st.find((x) => x.blob === id)?.status || (mm.done ? "new" : "uploading");
      if (s === "hidden") continue;
      media.push({ id, kind: mm.kind, name: mm.name, title: mm.title, at: mm.at, size: mm.size, state: s === "public" || s === "sponsor" ? s : s === "uploading" ? "uploading" : "waiting", url: mm.done ? await signedUrl(prod, id) : "" });
    }
    return json({ posts: rows.map((r) => ({ id: r.id, title: r.title, body: r.body, image: photoUrl(r.image), kind: r.kind, amount: num(r.amount), at: r.created_at, waiting: !!r.waiting })), media });
  }
  if ((req.method === "DELETE" && id) || (req.method === "POST" && !id)) {
    const h = await dayLinkHolder(db, req, token);
    if (!h.ok) return json({ ok: false, signin: !!h.signin, error: h.error }, h.status);
  }
  if (req.method === "DELETE" && id) {
    await db.sql`UPDATE project_updates SET hidden = TRUE, waiting = FALSE WHERE id = ${id} AND posted_by = ${by}`;
    return json({ ok: true });
  }
  if (req.method === "POST" && !id) {
    let b: Record<string, unknown>;
    try { b = await req.json(); } catch { return json({ ok: false, error: "Could not read that." }, 400); }
    // The link is forwarded, so keep a ceiling against floods: 120 posts an hour and 600 a day per link.
    const [{ h, d }] = (await db.sql`SELECT COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '1 hour')::int AS h, COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '1 day')::int AS d FROM project_updates WHERE posted_by = ${by}`) as Record<string, any>[];
    if (h >= 120 || d >= 600) return json({ ok: false, error: "That is a lot of photos for one link. Please wait a little and try again, or ask the team." }, 429);
    const kind = b.kind === "receipt" ? "receipt" : "live";
    const image = await savePhoto(context, link.slug, b.image);
    if (image === null) return json({ ok: false, error: "That photo could not be saved. Please try another one." }, 400);
    const title = kind === "receipt" ? clip(b.item, 120) : clip(b.title, 120) || "From the day";
    const amount = kind === "receipt" ? Math.max(0, Math.round(num(b.amount))) : 0;
    if (kind === "receipt" && (!title || !image)) return json({ ok: false, error: "Write what was paid for and add a photo of the receipt." }, 400);
    // A receipt names its budget line (only a line the project really has) and waits for a team member's check.
    const items = (proj(link.slug)?.budget || []).map((x) => String(x?.item || "")).filter(Boolean);
    const line = kind === "receipt" && items.includes(String(b.line || "")) ? String(b.line) : "";
    const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); // Sri Lanka date
    // A photo of the day waits for the team before it shows anywhere public (children's photos need approval).
    const wait = !!image && kind !== "receipt";
    await db.sql`INSERT INTO project_updates (slug, title, body, posted_by, image, kind, amount, line, spent_on, hidden, waiting) VALUES (${link.slug}, ${title}, ${lines(b.body, 1200)}, ${by}, ${image}, ${kind}, ${amount}, ${line}, ${kind === "receipt" ? today : null}, ${wait}, ${wait})`;
    // The same photo also goes into the event's private album (Today's materials, 27 Nov 2026). Best effort only.
    if (image) {
      try {
        await db.sql`INSERT INTO event_materials (slug, source, sender, kind, mime, store, blob, caption, status, reason)
          VALUES (${link.slug}, 'day', ${`day:${link.label || "phone link"}`}, 'photo', ${/\.png$/.test(image) ? "image/png" : /\.webp$/.test(image) ? "image/webp" : "image/jpeg"}, 'day', ${image},
            ${title}, ${kind === "receipt" ? "bill_added" : "new"}, ${kind === "receipt" ? "sent as a receipt" : "posted from the phone link"})`;
      } catch (e) { console.log("day: could not add to the album", e); }
    }
    // Tell the team by email (grouped, never blocks the post).
    { const job = dayAlert(db, context, link.slug); if (typeof (context as any)?.waitUntil === "function") (context as any).waitUntil(job); else await job; }
    return json({ ok: true });
  }
  return json({ ok: false, error: "Not allowed" }, 405);
};

export const config: Config = { path: ["/day/*", "/api/day/*", "/api/media/*", "/thanks/*"] };
