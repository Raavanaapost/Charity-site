// "Just say it, we'll type it" on the Submit a request form /initiate (SURESH 24 Dec 2026).
// Tap and speak (Tamil or English), tap again when done. The sound goes to /api/listen, which types the words into
// "Your request in your words" and fills Moment, Where, Village and How many if they were said and still empty.
// Speaking again adds to the end. Everything stays editable, and "Clear the words" empties the box.
// If the words can't be typed, the recording goes with the request as a voice note so nothing is lost.
(() => {
  const box = document.querySelector("[data-speak]");
  if (!box) return;
  const form = box.closest("form"), btn = box.querySelector("[data-sp-btn]"), label = box.querySelector("[data-sp-label]");
  const status = box.querySelector("[data-sp-status]"), area = form.querySelector("#o-description");
  const tools = box.querySelector("[data-sp-tools]"), clear = box.querySelector("[data-sp-clear]");
  const LIMIT = 90; // seconds a take; speak again to add more
  const ta = () => document.documentElement.dataset.formLang === "ta";
  const T = {
    idle: ["Tap and speak", "தட்டிப் பேசுங்கள்"],
    more: ["Tap and speak again", "மீண்டும் தட்டிப் பேசுங்கள்"],
    stop: ["Listening… tap when done", "கேட்கிறோம்… முடிந்ததும் தட்டுங்கள்"],
    busy: ["Typing what you said…", "நீங்கள் சொன்னதை எழுதுகிறோம்…"],
    done: ["Done. Please read it and change anything that's wrong.", "முடிந்தது. படித்துப் பார்த்து, தவறு இருந்தால் மாற்றுங்கள்."],
    filled: ["We also filled in: ", "இவற்றையும் நிரப்பினோம்: "],
    check: [". Please check them below.", ". கீழே சரிபாருங்கள்."],
    nomic: ["This phone can't listen here. Please type in the box.", "இந்தத் தொலைபேசியில் இங்கே கேட்க முடியவில்லை. பெட்டியில் எழுதுங்கள்."],
    denied: ["The microphone was not allowed. Allow it in your browser and try again, or type in the box.", "ஒலிவாங்கிக்கு அனுமதி இல்லை. உலாவியில் அனுமதித்து மீண்டும் முயலுங்கள், அல்லது பெட்டியில் எழுதுங்கள்."],
    short: ["That was very short. Tap and speak again.", "மிகக் குறுகியது. மீண்டும் தட்டிப் பேசுங்கள்."],
    kept: ["We couldn't type it this time, so your voice will be sent with the request instead. You can also type in the box.", "இம்முறை எழுத முடியவில்லை, எனவே உங்கள் குரல் கோரிக்கையுடன் அனுப்பப்படும். பெட்டியிலும் எழுதலாம்."],
    fail: ["We couldn't type it this time. Please try again, or type in the box.", "இம்முறை எழுத முடியவில்லை. மீண்டும் முயலுங்கள், அல்லது பெட்டியில் எழுதுங்கள்."],
    sure: ["Clear all the words in the box?", "பெட்டியில் உள்ள எல்லாச் சொற்களையும் அழிக்கவா?"],
  };
  const t = k => T[k][ta() ? 1 : 0];
  const NAMES = { kind: ["Moment", "தருணம்"], city: ["Where", "எங்கே"], village: ["Village", "கிராமம்"], children: ["How many", "எத்தனை பேர்"] };
  let mr = null, chunks = [], started = 0, tick = 0, busy = false;
  const mmss = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  const rest = () => { label.textContent = area.value.trim() ? t("more") : t("idle"); };
  // The box grows with the words, so a long spoken request can be read without scrolling inside it.
  const grow = () => { area.style.height = "auto"; area.style.height = Math.min(Math.max(area.scrollHeight + 2, 140), 640) + "px"; };
  const sync = () => { tools.hidden = !area.value.trim(); grow(); if (!mr && !busy) rest(); };
  area.addEventListener("input", sync);
  // The language switch rewrites labels; keep the button's words in step.
  document.querySelectorAll(".i-lang [data-lang]").forEach(b => b.addEventListener("click", () => setTimeout(sync, 0)));
  sync();

  const put = (el, v) => { if (!el || !v || el.value.trim()) return false; el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); el.classList.add("spk-filled"); setTimeout(() => el.classList.remove("spk-filled"), 2600); return true; };

  const send = async (blob, secs) => {
    busy = true; btn.disabled = true; box.classList.add("busy"); label.textContent = t("busy"); status.textContent = "";
    let r = null;
    try {
      const res = await fetch("/api/listen" + (ta() ? "?lang=ta" : ""), { method: "POST", headers: { "Content-Type": (blob.type || "audio/webm").split(";")[0] }, body: blob });
      r = await res.json().catch(() => null);
    } catch (e) { r = null; }
    busy = false; btn.disabled = false; box.classList.remove("busy");
    if (r && r.ok && r.words) {
      const before = area.value.replace(/\s+$/, "");
      area.value = (before ? before + "\n\n" : "") + r.words;
      area.dispatchEvent(new Event("input", { bubbles: true }));
      const got = [];
      if (put(form.querySelector("#o-kind"), r.moment)) got.push("kind");
      if (put(form.querySelector("#o-city"), r.city)) got.push("city");
      if (put(form.querySelector("#o-village"), r.village)) got.push("village");
      if (put(form.querySelector("#o-children"), r.people)) got.push("children");
      status.className = "spk-status ok";
      status.textContent = t("done") + (got.length ? " " + t("filled") + got.map(k => NAMES[k][ta() ? 1 : 0]).join(", ") + t("check") : "");
      area.focus({ preventScroll: true });
      area.scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (r && r.ok === false && /hear/i.test(r.error || "")) {
      status.className = "spk-status"; status.textContent = ta() ? t("short") : r.error;
    } else if (secs >= 3 && form._evVoice && form._evVoice(new File([blob], `spoken-request-${mmss(secs).replace(":", "m")}s.${/mp4/.test(blob.type) ? "m4a" : /ogg/.test(blob.type) ? "ogg" : "webm"}`, { type: (blob.type || "audio/webm").split(";")[0] }), "")) {
      status.className = "spk-status"; status.textContent = t("kept");
    } else { status.className = "spk-status"; status.textContent = t("fail"); }
    rest();
  };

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
    if (area.value.trim() && !confirm(t("sure"))) return;
    area.value = ""; area.dispatchEvent(new Event("input", { bubbles: true }));
    status.className = "spk-status"; status.textContent = ""; area.focus();
  });
})();
