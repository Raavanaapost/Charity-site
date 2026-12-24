// AI helper on the Submit a request form /initiate (SURESH 24 Dec 2026: speak, the AI writes it and corrects it).
// Tap and speak (Tamil or English), tap again when done. The sound and the form as it is now go to /api/listen; the
// helper writes the request out neatly, follows spoken corrections ("no, it's 40 children"), fills Moment, Where,
// Village and How many, and answers in a short line asking for anything missing. Everything stays editable by hand;
// "Undo" puts back the form as it was before the helper's last change, and "Clear the words" empties the box.
// If the words can't be typed, the recording goes with the request as a voice note so nothing is lost.
(() => {
  const box = document.querySelector("[data-speak]");
  if (!box) return;
  const form = box.closest("form"), btn = box.querySelector("[data-sp-btn]"), label = box.querySelector("[data-sp-label]");
  const status = box.querySelector("[data-sp-status]"), area = form.querySelector("#o-description");
  const tools = box.querySelector("[data-sp-tools]"), clear = box.querySelector("[data-sp-clear]");
  const reply = box.querySelector("[data-sp-reply]"), undoB = box.querySelector("[data-sp-undo]");
  const LIMIT = 90; // seconds a take; speak again to add more
  const ta = () => document.documentElement.dataset.formLang === "ta";
  const T = {
    idle: ["Tap and speak", "தட்டிப் பேசுங்கள்"],
    more: ["Tap and speak again", "மீண்டும் தட்டிப் பேசுங்கள்"],
    stop: ["Listening… tap when done", "கேட்கிறோம்… முடிந்ததும் தட்டுங்கள்"],
    busy: ["The helper is writing it…", "உதவியாளர் எழுதுகிறார்…"],
    done: ["Done. Please read it and change anything that's wrong.", "முடிந்தது. படித்துப் பார்த்து, தவறு இருந்தால் மாற்றுங்கள்."],
    filled: ["We also filled in: ", "இவற்றையும் நிரப்பினோம்: "],
    check: [". Please check them below.", ". கீழே சரிபாருங்கள்."],
    nomic: ["This phone can't listen here. Please type in the box.", "இந்தத் தொலைபேசியில் இங்கே கேட்க முடியவில்லை. பெட்டியில் எழுதுங்கள்."],
    denied: ["The microphone was not allowed. Allow it in your browser and try again, or type in the box.", "ஒலிவாங்கிக்கு அனுமதி இல்லை. உலாவியில் அனுமதித்து மீண்டும் முயலுங்கள், அல்லது பெட்டியில் எழுதுங்கள்."],
    short: ["That was very short. Tap and speak again.", "மிகக் குறுகியது. மீண்டும் தட்டிப் பேசுங்கள்."],
    kept: ["We couldn't type it this time, so your voice will be sent with the request instead. You can also type in the box.", "இம்முறை எழுத முடியவில்லை, எனவே உங்கள் குரல் கோரிக்கையுடன் அனுப்பப்படும். பெட்டியிலும் எழுதலாம்."],
    fail: ["We couldn't type it this time. Please try again, or type in the box.", "இம்முறை எழுத முடியவில்லை. மீண்டும் முயலுங்கள், அல்லது பெட்டியில் எழுதுங்கள்."],
  };
  const t = k => T[k][ta() ? 1 : 0];
  const NAMES = { kind: ["Moment", "தருணம்"], city: ["Where", "எங்கே"], village: ["Village", "கிராமம்"], children: ["How many", "எத்தனை பேர்"] };
  let mr = null, chunks = [], started = 0, tick = 0, busy = false;
  const mmss = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  const rest = () => { label.textContent = area.value.trim() ? t("more") : t("idle"); };
  // The box grows with the words, so a long spoken request can be read without scrolling inside it.
  const grow = () => { area.style.height = "auto"; area.style.height = Math.min(Math.max(area.scrollHeight + 2, 140), 640) + "px"; };
  const sync = () => { tools.hidden = !area.value.trim() && !(undoB && !undoB.hidden); grow(); if (!mr && !busy) rest(); };
  area.addEventListener("input", sync);
  // The language switch rewrites labels; keep the button's words in step.
  document.querySelectorAll(".i-lang [data-lang]").forEach(b => b.addEventListener("click", () => setTimeout(sync, 0)));
  sync();

  // The helper may change a box when the person corrects it, so a box is set whenever the answer differs.
  const put = (el, v) => { if (!el || !v || el.value.trim() === v) return false; el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); el.classList.add("spk-filled"); setTimeout(() => el.classList.remove("spk-filled"), 2600); return true; };
  const F = { kind: "#o-kind", city: "#o-city", village: "#o-village", children: "#o-children" };
  const val = k => ((form.querySelector(F[k]) || {}).value || "").trim();
  let undo = null; // the form as it was before the helper's last change
  const b64 = blob => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => ok(""); r.readAsDataURL(blob); });

  const send = async (blob, secs) => {
    busy = true; btn.disabled = true; box.classList.add("busy"); label.textContent = t("busy"); status.textContent = "";
    const now = { words: area.value, moment: val("kind"), city: val("city"), village: val("village"), people: val("children") };
    let r = null;
    try {
      const res = await fetch("/api/listen", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: (blob.type || "audio/webm").split(";")[0], audio: await b64(blob), lang: ta() ? "ta" : "en", now }) });
      r = await res.json().catch(() => null);
    } catch (e) { r = null; }
    busy = false; btn.disabled = false; box.classList.remove("busy");
    if (r && r.ok && r.words) {
      undo = { words: area.value, kind: now.moment, city: now.city, village: now.village, children: now.people };
      area.value = r.words;
      area.dispatchEvent(new Event("input", { bubbles: true }));
      put(form.querySelector(F.kind), r.moment); put(form.querySelector(F.city), r.city);
      put(form.querySelector(F.village), r.village); put(form.querySelector(F.children), r.people);
      if (reply) { reply.querySelector("[data-sp-said]").textContent = r.said ? "“" + r.said + "”" : ""; reply.querySelector("[data-sp-answer]").textContent = r.reply || t("done"); reply.hidden = false; }
      if (undoB) undoB.hidden = false;
      status.className = "spk-status"; status.textContent = "";
      (reply || area).scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (r && r.ok === false && r.heard === false) {
      status.className = "spk-status"; status.textContent = r.error || t("short");
    } else if (secs >= 3 && form._evVoice && form._evVoice(new File([blob], `spoken-request-${mmss(secs).replace(":", "m")}s.${/mp4/.test(blob.type) ? "m4a" : /ogg/.test(blob.type) ? "ogg" : "webm"}`, { type: (blob.type || "audio/webm").split(";")[0] }), "")) {
      status.className = "spk-status"; status.textContent = t("kept");
    } else { status.className = "spk-status"; status.textContent = t("fail"); }
    rest();
  };
  if (undoB) undoB.addEventListener("click", () => {
    if (!undo) return;
    area.value = undo.words; area.dispatchEvent(new Event("input", { bubbles: true }));
    Object.keys(F).forEach(k => { const el = form.querySelector(F[k]); if (el && el.value !== undo[k]) { el.value = undo[k]; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); } });
    undo = null; undoB.hidden = true; if (reply) reply.hidden = true;
  });

  const stop = () => { if (mr && mr.state !== "inactive") mr.stop(); };
  btn.addEventListener("click", async () => {
    if (busy) return;
    if (mr && mr.state === "recording") return stop();
    status.className = "spk-status"; status.textContent = "";
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) { status.textContent = t("nomic"); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { status.textContent = t("denied"); return; }
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"].find(x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)) || "";
    mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined); chunks = [];
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = () => {
      clearInterval(tick); stream.getTracks().forEach(x => x.stop());
      box.classList.remove("on"); btn.setAttribute("aria-pressed", "false");
      const secs = Math.round((Date.now() - started) / 1000), mime = (mr.mimeType || type || "audio/webm").split(";")[0];
      mr = null;
      if (!chunks.length || secs < 1) { status.textContent = t("short"); rest(); return; }
      send(new Blob(chunks, { type: mime }), secs);
    };
    mr.start(1000); started = Date.now();
    box.classList.add("on"); btn.setAttribute("aria-pressed", "true");
    const upd = () => { const n = Math.round((Date.now() - started) / 1000); label.textContent = `${t("stop")} ${mmss(n)}`; if (n >= LIMIT) stop(); };
    upd(); tick = setInterval(upd, 500);
  });

  clear.addEventListener("click", () => {
    undo = { words: area.value, kind: val("kind"), city: val("city"), village: val("village"), children: val("children") }; if (undoB) undoB.hidden = false;
    area.value = ""; area.dispatchEvent(new Event("input", { bubbles: true })); if (reply) reply.hidden = true;
    status.className = "spk-status"; status.textContent = ""; area.focus();
  });
})();
