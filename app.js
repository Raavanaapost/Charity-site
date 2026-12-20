/* Gurushishya – Stage 1 app: sign in, teacher groups and classes, public group pages, homepage,
   class join link with consent, student practice screen, weekly practice and the teacher's practice chart. */
(() => {
const C = window.ABHYASA_CONFIG || {};
/* Two brands share this app: Gurushishya and Practysync (see brand.js). */
const BRAND = window.BRAND || { id: "gs", name: "Gurushishya" };
const BN = BRAND.name, PS = BRAND.id === "ps", PS3 = PS && BRAND.look === "blue";   // PS3 = the saved blue look
const PS_MARK = PS3 ? `src="/assets/ps/mark.png" alt="" width="360" height="245"` : `src="/assets/ps5/mark.png" alt="" width="360" height="239"`;
const MARK = PS ? `<img class="dash-mark ps-mark" ${PS_MARK}>` : `<img class="dash-mark" src="/assets/gs-emblem.png" alt="" width="240" height="134">`;
const ARTS = {
  dance:{label:"Dance",dot:"#e0607a"}, flute:{label:"Flute",dot:"#0f7c86"}, violin:{label:"Violin",dot:"#b5651d"},
  piano:{label:"Piano",dot:"#1b2350"}, veena:{label:"Veena",dot:"#8a4fb0"}, mridangam:{label:"Mridangam",dot:"#7a5230"},
  vocal:{label:"Vocal",dot:"#c4651a"}, karlakattai:{label:"Karlakattai",dot:"#7a1424"}, yoga:{label:"Yoga",dot:"#5a9e4b"},
  silambam:{label:"Silambam",dot:"#9a5b1e"}, art:{label:"Art",dot:"#f2a43a"}, other:{label:"Other",dot:"#6a7194"},
  mixed:{label:"Arts school",dot:"#c9a227"}   // a school is not tied to one art; each class has its own (stage 40)
};
// Teachers adding students themselves is switched off for now (SURESH, 19 Dec 2026): parents register with the class link,
// so families get involved and used to the app. Set to true to bring the "Add a student" form back.
const TEACHER_ADDS = false;
const CLASS_ARTS = Object.entries(ARTS).filter(([k]) => k !== "mixed");
// The arts a school teaches: from its classes (stage 40), else the school's own older single art.
const artsOf = g => { const s = new Set((g.classes || []).map(k => k.art_type).filter(Boolean)); if (!s.size && g.art_type && g.art_type !== "mixed") s.add(g.art_type); return [...s]; };
const schoolArtLabel = g => { const a = artsOf(g); if (!a.length) return ARTS.mixed.label;
  const other = (g.classes || []).find(k => k.art_type === "other" && k.art_other);
  return a.slice(0, 3).map(x => x === "other" ? (other ? other.art_other : (g.art_other || "Other")) : ARTS[x].label).join(" · ") + (a.length > 3 ? " and more" : ""); };
const schoolDot = g => (ARTS[artsOf(g)[0]] || ARTS.mixed).dot;
const artPicker = (id, cur, other) => `<div class="stack" style="gap:8px"><label for="${id}">What is taught<select id="${id}" data-artpick required>
    <option value="" ${cur ? "" : "selected"} disabled>Choose…</option>${CLASS_ARTS.map(([k, a]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${a.label}</option>`).join("")}</select></label>
    <label for="${id}-o" ${cur === "other" ? "" : "hidden"}>Please type it<input id="${id}-o" maxlength="40" value="${esc(other || "")}" placeholder="For example: Kolattam, Tabla"></label></div>`;
const artValue = id => { const a = val(id) || null; return { art_type: a, art_other: a === "other" ? (val(id + "-o") || null) : null }; };
document.addEventListener("change", e => { if (e.target.matches && e.target.matches("[data-artpick]")) { const w = document.getElementById(e.target.id + "-o")?.parentElement; if (w) { w.hidden = e.target.value !== "other"; if (!w.hidden) w.querySelector("input").focus(); } } });
const artLabel = g => (g && g.art_type === "other" && g.art_other) ? g.art_other : ((ARTS[g && g.art_type] || {}).label || "");
/* Line icons for the front page (stroke = currentColor) */
const svg = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
const IC = {
  dance: svg(`<circle cx="13" cy="3.6" r="1.8"/><path d="M12.6 6.2 11 13l-4.5 7.5M11 13l4 2.6 1.6 5.4M12.4 8.2 7 6.2 4.6 3M12.4 8.2l5 1.8 2.6-2.4"/>`),
  music: svg(`<path d="M9 18V5.5l11-2.5v12.5"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="15.5" r="3"/><path d="M9 9.5 20 7"/>`),
  clubs: svg(`<g transform="rotate(-32 12 15)"><path d="M12 22.2V16"/><path d="M10.9 16 9.5 6.2a2.6 2.6 0 1 1 5 0L13.1 16z"/></g><g transform="rotate(32 12 15)"><path d="M12 22.2V16"/><path d="M10.9 16 9.5 6.2a2.6 2.6 0 1 1 5 0L13.1 16z"/></g>`),
  yoga: svg(`<circle cx="12" cy="4.2" r="2"/><path d="M12 6.8v6.4M12 9l-4.6 3.6L5 11.4M12 9l4.6 3.6 2.4-1.2M4 19.5c2.6-2.4 13.4-2.4 16 0M8 17.2l4 1.8 4-1.8"/>`),
  palette: svg(`<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.9 0-1.4-1-1.9-1-3 0-1 .9-1.9 2.4-1.9H18a3 3 0 0 0 3-3C21 6.7 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.1"/><circle cx="9.6" cy="7" r="1.1"/><circle cx="14.4" cy="6.8" r="1.1"/>`),
  more: svg(`<path d="M7.2 8C4.9 8 3 9.8 3 12s1.9 4 4.2 4c4.2 0 5.4-8 9.6-8C19.1 8 21 9.8 21 12s-1.9 4-4.2 4c-4.2 0-5.4-8-9.6-8z"/>`),
  people: svg(`<circle cx="12" cy="7" r="3"/><path d="M6 20v-1.5A4.5 4.5 0 0 1 10.5 14h3a4.5 4.5 0 0 1 4.5 4.5V20"/><circle cx="5" cy="9" r="2.2"/><path d="M1.5 19v-1a3.5 3.5 0 0 1 4.6-3.3"/><circle cx="19" cy="9" r="2.2"/><path d="M22.5 19v-1a3.5 3.5 0 0 0-4.6-3.3"/>`),
  calendar: svg(`<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15.2l2.1 2.1 4-4.3"/>`),
  chart: svg(`<path d="M4 20.5h16"/><rect x="5" y="14" width="3" height="6.5" rx=".6"/><rect x="10.5" y="10.5" width="3" height="10" rx=".6"/><rect x="16" y="7" width="3" height="13.5" rx=".6"/><path d="M4 11 9.5 6.5l3 2.2L19 3.5M15.5 3.5H19V7"/>`),
  teacher: svg(`<circle cx="9" cy="6" r="2.6"/><path d="M3.5 20v-3.5a5 5 0 0 1 9.5-2.2M13 20h8M14.5 13.5 21 10"/><rect x="13" y="16" width="8" height="4" rx="1"/>`),
  student: svg(`<circle cx="8" cy="8" r="2.6"/><circle cx="16" cy="8" r="2.6"/><path d="M3 19.5v-1.2A4.3 4.3 0 0 1 7.3 14h1.4a4.3 4.3 0 0 1 3.3 1.5A4.3 4.3 0 0 1 15.3 14h1.4a4.3 4.3 0 0 1 4.3 4.3v1.2"/>`),
  chev: svg(`<path d="m9 6 6 6-6 6"/>`, ` class="chev"`)
};
/* The six front-page families and the class types inside each */
const FAMILIES = [
  { k:"dance", label:"Dance", types:["dance"], icon:IC.dance },
  { k:"music", label:"Music", types:["flute","violin","piano","veena","mridangam","vocal"], icon:IC.music },
  { k:"karlakattai", label:"Karlakattai & Silambam", types:["karlakattai","silambam"], icon:IC.clubs },
  { k:"yoga", label:"Yoga", types:["yoga"], icon:IC.yoga },
  { k:"creative", label:"Creative Classes", types:["art"], icon:IC.palette },
  { k:"more", label:"And Many More", types:["other"], icon:IC.more }
];
const DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const $app = document.getElementById("app"), $nav = document.getElementById("topnav");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const val = id => document.getElementById(id).value.trim();
const LOADING = `<p class="muted loading-msg">Loading…</p>`;
const KM = window.KidMode || null;
let sb = null, user = null, roles = { teacher:false, family:false, admin:false };

/* ---------- addresses ---------- */
function hostSlug(){
  const root = (C.rootDomain || "").toLowerCase(), h = location.hostname.toLowerCase();
  if (!root || h === root || h === "www." + root || !h.endsWith("." + root)) return null;
  return h.slice(0, -(root.length + 1));
}
const onRoot = () => !hostSlug();
const siteUrl = p => (C.rootDomain ? "https://" + C.rootDomain : location.origin) + p;
const groupUrl = slug => C.rootDomain ? `https://${slug}.${C.rootDomain}` : `${location.origin}/g/${slug}`;
const bare = u => u.replace(/^https?:\/\//, "");
const link = (p, text, cls = "") => onRoot()
  ? `<a href="${p}" data-link class="${cls}">${text}</a>` : `<a href="${siteUrl(p)}" class="${cls}">${text}</a>`;
const wa = text => `https://wa.me/?text=${encodeURIComponent(text)}`;
function go(p){ history.pushState(null, "", p); route(); }
function redirect(p){ history.replaceState(null, "", p); route(); }

/* ---------- small helpers ---------- */
function fmtTime(t){ if(!t) return ""; const [h,m] = t.split(":").map(Number); const ap = h >= 12 ? "pm" : "am"; return `${((h+11)%12)+1}:${String(m).padStart(2,"0")} ${ap}`; }
function slugify(s){ return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40); }
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const today0 = () => { const d = new Date(); d.setHours(0,0,0,0); return d; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const weekStartFor = classDay => { const t = today0(); return addDays(t, -((t.getDay() - classDay + 7) % 7)); };
const shortDate = d => d.toLocaleDateString(undefined, { weekday:"short", day:"numeric", month:"short" });
const mmss = s => `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;
async function copy(text, btn){
  try { await navigator.clipboard.writeText(text); const o = btn.textContent; btn.textContent = "Copied"; setTimeout(()=>btn.textContent=o,1500); }
  catch(e){ btn.textContent = "Select the link above to copy"; }
}
function friendly(err){
  const m = (err && (err.message || err.error_description)) || "Something went wrong. Please try again.";
  if (/groups_slug_key/i.test(m)) return "That web address is already taken. Please try another.";
  if (/duplicate key/i.test(m)) return "That is already saved.";
  if (/email rate limit/i.test(m)) return "We can't send the confirmation email right now, because too many were sent this hour. Your account has not been created yet. Please try again in about an hour.";
  if (/rate limit/i.test(m)) return "Too many tries. Please wait a minute and try again.";
  if (/invalid login credentials/i.test(m)) return "Email or password doesn't match. Please try again, or tap Forgot password.";
  if (/email not confirmed/i.test(m)) return "Please confirm your email first: tap the link we emailed you, then sign in.";
  if (/user already registered/i.test(m)) return "There's already an account with this email. Sign in instead, or use \"Forgot password?\".";
  if (/should be different from the old password/i.test(m)) return "That's the same as your current password. Please choose a new one.";
  if (/password should be at least/i.test(m)) return "Please use a longer password (at least 8 characters).";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Can't reach " + BN + ". Check your internet connection.";
  return m;
}
// "Send it again" for the confirm-your-email message (the email can land in spam or get lost).
const resendBtn = (email, to) => `<p class="hint m0 rs-line">Not in your inbox? Check the spam folder, or <button class="link-btn" type="button" data-resend="${esc(email)}" data-to="${esc(to)}">send it again</button>.</p>`;
document.addEventListener("click", async e => {
  const b = e.target.closest && e.target.closest("[data-resend]"); if (!b || b.disabled) return;
  b.disabled = true;
  const { error } = await sb.auth.resend({ type: "signup", email: b.dataset.resend, options: { emailRedirectTo: b.dataset.to } });
  const p = b.closest(".rs-line") || b.parentElement;
  p.textContent = error ? friendly(error) : "Sent again. Please check your inbox and the spam folder.";
});
// Catch common misspellings of big email providers before an account is made ("gmaul.com" -> "gmail.com").
const EMAIL_FIX = { "gmaul.com":"gmail.com","gmial.com":"gmail.com","gmai.com":"gmail.com","gamil.com":"gmail.com","gnail.com":"gmail.com","gmail.co":"gmail.com","gmail.con":"gmail.com","gmail.cm":"gmail.com","gmaill.com":"gmail.com","gmal.com":"gmail.com","gmali.com":"gmail.com",
  "hotmial.com":"hotmail.com","hotmal.com":"hotmail.com","hotmail.co":"hotmail.com","hotmail.con":"hotmail.com","yaho.com":"yahoo.com","yahooo.com":"yahoo.com","yahoo.co":"yahoo.com","yahoo.con":"yahoo.com",
  "outlok.com":"outlook.com","outlook.co":"outlook.com","outllok.com":"outlook.com","iclod.com":"icloud.com","icloud.co":"icloud.com" };
const emailTypo = e => { const m = String(e || "").toLowerCase().match(/^([^@\s]+)@([^@\s]+)$/); return m && EMAIL_FIX[m[2]] ? `Did you mean ${m[1]}@${EMAIL_FIX[m[2]]}? Please check the email address.` : ""; };
function safeNext(){ const n = new URLSearchParams(location.search).get("next") || ""; return /^\/[a-z0-9/_-]*$/i.test(n) && !n.startsWith("//") ? n : "/me"; }

/* ---------- start ---------- */
async function loadRoles(){
  roles = { teacher:false, family:false, admin:false };
  if (!user) return;
  const [g, s, a, kd, sf, tr, pend, rq] = await Promise.all([
    sb.from("groups").select("id", { count:"exact", head:true }).eq("owner_id", user.id),
    sb.from("students").select("id", { count:"exact", head:true }).eq("guardian_id", user.id).eq("status", "active"),
    sb.rpc("am_i_admin"),
    sb.from("students").select("id", { count:"exact", head:true }).eq("guardian_id", user.id).eq("status", "active").eq("is_adult", false),
    sb.from("staff").select("id", { count:"exact", head:true }).eq("user_id", user.id),
    sb.rpc("admin_tier"),
    sb.rpc("my_pending_children"),
    sb.from("students").select("id", { count:"exact", head:true }).eq("guardian_id", user.id).eq("status", "requested")
  ]);
  // kids: this account is a parent (it has at least one child), so the switch says "Family", not "Student"
  roles = { owner: (g.count || 0) > 0, teacher: (g.count || 0) > 0 || (sf.count || 0) > 0, family: (s.count || 0) > 0 || (rq.count || 0) > 0 || (pend.data || []).length > 0, pending: (pend.data || []).length, admin: a.data === true, fullAdmin: tr.data === 1, kids: (kd.count || 0) > 0 };   // fullAdmin: sees everything; other admins only approve schools
}
async function init(){
  if (!C.supabaseUrl || !C.supabaseAnonKey || !window.supabase) return viewSetup();
  // No cross-tab lock: on phones a sign-in link often opens a second tab, and a paused tab could hold the lock and stall this one.
  // An email link that was already used (or is too old) comes back with an error in the address. Remember it so the sign-in box can explain.
  try { const h = new URLSearchParams(location.hash.slice(1)), q = new URLSearchParams(location.search);
    linkError = h.get("error_code") || q.get("error_code") || (h.get("error") || q.get("error") ? "link" : "");
    if (linkError && location.hash.includes("error")) history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { lock: async (_name, _wait, fn) => await fn() } });
  const { data } = await sb.auth.getSession();
  user = data.session?.user || null;
  await loadRoles();
  // Kid mode (kidmode.js): a parent hands the phone to a child; only that child's practice and notes stay open.
  KM?.init({ appName: "" + BN + "", storageKey: "gs.kid", home: "/practice",
    allow: p => /^\/practice(\/notes)?\/?$/.test(p) || (!user && /^\/signin\/?$/.test(p)),
    navigate: p => go(p), onChange: () => go("/practice"),
    verifyParent: async pw => !!user?.email && !(await sb.auth.signInWithPassword({ email: user.email, password: pw })).error,
    hide: ["#topnav", ".foot-brand"], confirm: false });
  // Run our follow-up work after the sign-in library has finished its own step (Supabase's advice, avoids stalls).
  sb.auth.onAuthStateChange((e, s) => setTimeout(async () => {
    const was = user?.id; user = s?.user || null;
    if (e === "PASSWORD_RECOVERY") { if (was !== user?.id) await loadRoles(); return go("/account?reset=1"); }
    if (was !== user?.id) { await loadRoles(); route(); }
  }, 0));
  // If a page is still on "Loading…" after 15 seconds, offer a reload instead of leaving people waiting.
  new MutationObserver(() => {
    clearTimeout(window.__gsLoad);
    if ($app.querySelector(".loading-msg")) window.__gsLoad = setTimeout(() => {
      const m = $app.querySelector(".loading-msg");
      if (m) m.outerHTML = `<div class="card narrow"><p class="m0"><strong>This is taking longer than usual.</strong> If you have ${BN} open in another tab, close it, then reload.</p><button class="btn" type="button" onclick="location.reload()">Reload</button></div>`;
    }, 15000);
  }).observe($app, { childList: true });
  route();
}
addEventListener("popstate", route);
document.addEventListener("click", e => {
  const s = e.target.closest("[data-scroll]");
  if (s) {
    const t = document.getElementById(s.dataset.scroll);
    if (t) { e.preventDefault(); t.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block:"start" }); }
    return;
  }
  const a = e.target.closest("a[data-link]");
  if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(a.getAttribute("href")); }
});

/* The front page has its own maroon-and-gold look; every other page keeps the app look */
function setTheme(home){
  document.body.classList.toggle("home", home);
}
const isHome = () => onRoot() && !/^\/(c|g|join|staff|school|consent|register|signin|me|teacher|practice|admin|account|privacy|terms)(\/|$)/.test(location.pathname);

function route(){
  document.body.classList.remove("ws-art");   // the workshop backdrop belongs to its sign-up page only
  if (!sb) return;
  if (KM?.active() && !KM.guard()) return;
  clearInterval(poll); setTheme(isHome()); document.title = "" + BN + "";
  renderNav(); scrollTo(0,0);
  const p = location.pathname, hs = hostSlug();
  let m;
  if (user) { const sd = /^\/teacher/.test(p) ? "t" : /^\/practice/.test(p) ? "s" : ""; if (sd) try { localStorage.setItem("gs-side", sd); } catch (e) {} }
  if (hs && (p === "/" || p === "")) return viewGroup(hs);
  if ((m = p.match(/^\/g\/([a-z0-9-]+)\/?$/))) return viewGroup(m[1]);
  if ((m = p.match(/^\/(?:register|join|consent)\/([a-f0-9]{24,64})\/?$/))) return viewRegister(m[1]);
  if ((m = p.match(/^\/buddy\/([a-f0-9]{24,64})\/?$/))) return viewBuddy(m[1]);
  if ((m = p.match(/^\/c\/([a-z0-9]{8,16})\/?$/))) return viewClassJoin(m[1]);
  if (p === "/privacy" || p === "/privacy/") return viewLegal("privacy");
  if (p === "/about" || p === "/about/") return viewAbout();
  if ((m = p.match(/^\/terms\/(teacher|parent|student)\/?$/))) return viewLegal(m[1]);
  if ((m = p.match(/^\/staff\/([a-f0-9]{24,64})\/?$/))) return viewJoin(m[1]);
  if (p === "/school/new" || p === "/school/new/") return viewSchoolRegister();
  if (p === "/signin") return viewSignIn();
  if (p === "/account") return viewAccount();
  if (p === "/admin" || p === "/admin/") return viewAdmin();
  if (p === "/me") return redirect(homeSide());
  if (p === "/join") return viewJoinCode();
  if ((m = p.match(/^\/practice(?:\/(notes|chat|who))?\/?$/))) return viewDesk(m[1] || "");
  if ((m = p.match(/^\/teacher(?:\/(students|classes|workshops|chat|page|approve|team|hours|more)(?:\/([0-9a-f-]{36}))?)?\/?$/))) return viewTeacher(m[1] || "", m[2] || "");
  if (p === "/v2") return viewHome(2);
  if (p === "/v1") return viewHome(1);
  return viewHomeSimple();
}
function renderNav(){
  const items = [];
  if (isHome() && location.pathname === "/") items.push(`<span class="navlinks"><a href="#about" data-scroll="about" class="navlink">About</a></span>`);
  else if (isHome()) items.push(`<span class="navlinks">
    <a href="#classes" data-scroll="classes" class="navlink">Classes</a><a href="#teachers" data-scroll="teachers" class="navlink">For Teachers</a>
    <a href="#students" data-scroll="students" class="navlink">For Students</a><a href="#about" data-scroll="about" class="navlink">About</a></span>`);
  if (user) {
    if (roles.family && roles.teacher) {   // both: one clear switch that shows which side you are on
      const side = /^\/practice/.test(location.pathname) ? "s" : /^\/teacher/.test(location.pathname) ? "t" : /^\/admin/.test(location.pathname) ? "a" : "";
      const seg = (href, text, on) => `<a href="${href}" data-link class="seg-b${on ? " on" : ""}"${on ? ' aria-current="true"' : ""}>${text}</a>`;
      items.push(`<span class="seg" role="group" aria-label="You are in">${seg("/teacher", "Teacher", side === "t")}${seg("/practice", roles.kids ? "Family" : "Student", side === "s")}${roles.admin ? seg("/admin", "Admin", side === "a") : ""}</span>`);
    } else {
      if (roles.family) items.push(link("/practice", "Practice", "btn small ghost"));
      if (roles.teacher || (!roles.family && !roles.admin)) items.push(link("/teacher", "Dashboard", "btn small ghost"));
    }
    // Admins always see Admin in the header (SURESH could not find it while also a teacher and a student, 19 Dec 2026).
    if (roles.admin && !(roles.family && roles.teacher)) items.push(link("/admin", "Admin", "btn small ghost"));
    items.push(`<a href="/account" data-link class="btn small ghost icon" aria-label="Account" title="Account"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/></svg></a>`);
    items.push(`<button class="btn small ghost icon" id="signout" type="button" aria-label="Sign out" title="Sign out"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg></button>`);
  } else {
    items.push(link("/signin", "Sign in", "btn small ghost"));
    if (isHome() && PS) items.push(link("/school/new", "Get started", "btn small"));   // Gurushishya: Sign in only; Register is on the page itself
  }
  $nav.innerHTML = items.join("");
  const so = document.getElementById("signout");
  if (so) so.onclick = async () => { await sb.auth.signOut(); user = null; roles = { teacher:false, family:false, admin:false }; onRoot() ? go("/") : location.href = siteUrl("/"); };
}

/* ---------- setup notice (before Supabase is connected) ---------- */
function viewSetup(){
  $app.innerHTML = `<section class="hero"><span class="eyebrow">Almost ready</span><h1>${BN} needs its database</h1>
  <p class="lead">The site is installed. To switch it on, create the free Supabase project and fill in <strong>config.js</strong>. The steps are in SETUP.md.</p></section>`;
}

/* Front page, matched to the Gurushishya logo: ivory, maroon and gold. What it is, and where to tap.
   Everything else is inside after sign-in. */
const LOTUS = `<svg class="gs-lotus" viewBox="0 0 48 22" aria-hidden="true"><path d="M24 2c4.2 5 4.2 11.5 0 17-4.2-5.5-4.2-12 0-17zM24 19c-6.5 0-12-3.2-15-9 6.5 0 12 3.2 15 9zm0 0c6.5 0 12-3.2 15-9-6.5 0-12 3.2-15 9z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
const GS_WAYS = [
  ["Learn", "Your teacher shares lessons, class notes and homework in one place.",
    `<path d="M3 5.5C6 4 9 4 12 6c3-2 6-2 9-.5V19c-3-1.5-6-1.5-9 .5-3-2-6-2-9-.5z"/><path d="M12 6v13.5"/>`],
  ["Practise Daily", "A few minutes every day. Press Start, practise, press Stop.",
    `<path d="M12 3c2.2 2.6 2.2 4.8 0 6.6-2.2-1.8-2.2-4 0-6.6z"/><path d="M3.5 12.5h17c-.9 4.3-4.3 7-8.5 7s-7.6-2.7-8.5-7z"/><path d="M20.5 12.5 22 11"/>`],
  ["Progress", "Teachers and families see the improvement, week by week.",
    `<path d="M3 20h5v-5h5v-5h5V5h3"/><path d="M17.5 5H21v3.5"/>`]
];
/* Where a signed-in person lands: the side they used last if they have both (like Google Classroom), else their only side. */
function homeSide(){
  let last = ""; try { last = localStorage.getItem("gs-side") || ""; } catch (e) {}
  if (roles.teacher && roles.family) return last === "s" ? "/practice" : "/teacher";
  return roles.teacher ? "/teacher" : roles.family ? "/practice" : roles.admin ? "/admin" : "/join";
}
function viewHomePS(){
  document.title = "Practysync · Practice makes perfect";
  if (user) return redirect(homeSide());
  $app.innerHTML = `<section class="ps-home" aria-labelledby="h-title">
    <h1 id="h-title" class="ps-logo"><img src="/assets/ps/logo.png" alt="Practysync. Practice makes perfect." width="720" height="556"></h1>
    <p class="ps-lead">Teachers set the practice. Students tap Start.</p>
    <div class="ps-ctas">${link("/signin?next=/teacher&new=1", `<span>I'm a teacher</span>`, "ps-btn primary")}${link("/signin", `<span>Sign in</span>`, "ps-btn plain")}</div>
    <p class="hint ps-hint">Student or parent? Open the link your teacher sent you.</p>
  </section>`;
}
/* Front page, new layout (Dec 2026), on preview only with ?home=new until approved:
   two sign-in buttons for teachers and for students or parents, and one "Register your school" for new schools.
   The earlier layout below stays as it is. */
function viewHomeSchool(){
  document.title = BN + " · Practise together every day";
  const studentHref = roles.family ? "/practice" : "/signin?next=/practice";
  $app.innerHTML = `
  <section class="gs2-hero gs3" aria-labelledby="h-title">
    <div class="wrap gs2-hero-in">
      <div class="gs2-intro gs3-in">
        <h1 id="h-title" class="gs2-logo"><img src="/assets/gs-logo.png" alt="${BN}" width="880" height="520"></h1>
        <p class="gs2-tag">Teachers and students, practising together every day</p>
        <div class="gs2-orn">${LOTUS}</div>
        <div class="gs3-school gs3-school-top">
          <span>Starting a school or a class?</span>
          ${link("/school/new", `<span>Register your school</span>${IC.chev}`, "gs3-reg")}
        </div>
        <div class="gs3-ctas">
          ${user ? link(homeSide(), `<span>Open my dashboard</span>${IC.chev}`, "gs2-btn maroon") : `${link("/signin?next=/teacher", `${IC.teacher}<span>I'm a School or Teacher</span>${IC.chev}`, "gs2-btn maroon")}
          ${link(studentHref, `${IC.student}<span>I'm a Student or Parent</span>${IC.chev}`, "gs2-btn ivory")}`}
        </div>
        ${user ? "" : `<p class="gs3-hint">New student? Open the link your teacher sent you.</p>`}
      </div>
    </div>
  </section>`;
}

function viewHomeSimple(){
  if (PS3) return viewHomePS();
  if (!PS && !/[?&]home=old\b/.test(location.search)) return viewHomeSchool();   // earlier layout kept at /?home=old
  document.title = PS ? "Practysync · Practice makes perfect" : "" + BN + " · Learn, practise and improve";
  const studentHref = roles.family ? "/practice" : "/signin?next=/practice";
  $app.innerHTML = `
  <section class="gs2-hero" aria-labelledby="h-title">
    <div class="wrap gs2-hero-in">
      <div class="gs2-intro">
        <h1 id="h-title" class="gs2-logo">${PS ? `<img src="/assets/ps5/logo.png" alt="Practysync. Practice makes perfect." width="760" height="640">` : `<img src="/assets/gs-logo.png" alt="${BN}" width="880" height="520">`}</h1>
        ${PS ? `<p class="gs2-tag ps-slogan"><span>One platform</span><span>Practice tracked</span><span>Routine built</span><span>Discipline grown</span></p>
        <div class="gs2-orn">${LOTUS}</div>`
        : `<p class="gs2-tag">A simple way to learn, practise and improve</p>
        <div class="gs2-orn">${LOTUS}</div>
        <p class="gs2-lead">One simple platform for teachers and students.</p>`}
        <div class="gs2-ctas">${link("/teacher", `${IC.teacher}<span>I'm a Teacher</span>${IC.chev}`, "gs2-btn maroon")}${link(studentHref, `${IC.student}<span>I'm a Student</span>${IC.chev}`, "gs2-btn ivory")}</div>
      </div>
    </div>
  </section>
  <section class="gs2-ways" aria-label="How ${BN} works"><div class="wrap gs2-ways-in">
    ${GS_WAYS.map(([t, d, ic]) => `<div class="gs2-way"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg><div><h2>${t}</h2><p>${d}</p></div></div>`).join("")}
  </div></section>
  <section id="about" class="gs2-about"><div class="wrap gs2-about-in">
    <img class="gs2-about-glow" src="/assets/gs-glow.jpg" alt="" width="540" height="281">
    <span class="gs2-eyebrow">About us</span>
    <h2 class="gs2-motto">A Digital Kalai Koodam for the Modern Learner</h2>
    <p>${BN} is a simple system for learning and steady improvement. Teachers guide, students practise a little every day, and everyone can see the progress.</p>
    <p>Teachers and students sign in to find their classes, practice, notes and messages.</p>
  </div></section>`;
}

/* ---------- homepage ---------- */
const catStrip = () => `<div class="h-cats" role="group" aria-label="Find classes by type">
      ${FAMILIES.map(f => `<button type="button" class="h-cat" data-fam="${f.k}">${f.icon}<span>${f.label}</span></button>`).join("")}
    </div>`;
const heroText = () => `
      <div class="h-lockup"><img src="/assets/mark-maroon-320.png" alt="" width="132" height="132"><h1 id="h-title">${BN}</h1></div>
      <p class="h-tag"><span aria-hidden="true"></span>The Practice Platform for Every Passion<span aria-hidden="true"></span></p>
      <p class="h-band">Learn<i aria-hidden="true">◆</i>Practise Daily<i aria-hidden="true">◆</i>Progress</p>
      <p class="h-lead">A simple and powerful platform for teachers and students across music, dance, movement, arts and many more classes.</p>`;
/* Front page, layout 1: painted sky with the performers scene below it */
const heroV1 = () => `
  <section class="h-hero" aria-labelledby="h-title">
    <div class="h-sky"><div class="wrap h-sky-in">${heroText()}</div></div>
    <div class="h-scene"><img src="/assets/hero-scene.jpg" srcset="/assets/hero-scene-800.jpg 800w, /assets/hero-scene.jpg 1199w" sizes="100vw" width="1199" height="328"
      alt="Students practising flute, Bharatanatyam, Karlakattai, painting and yoga in a temple courtyard at sunset"></div>
    <div class="wrap wide h-cats-wrap">${catStrip()}</div>
  </section>`;
/* Front page, layout 2: the full temple-hall picture behind everything */
const heroV2 = () => `
  <section class="v2-hero" aria-labelledby="h-title">
    <picture class="v2-bg">
      <source media="(max-width: 600px)" srcset="/assets/bg-tall-600.jpg 600w, /assets/bg-tall.jpg 941w" sizes="100vw">
      <img src="/assets/bg-wide.jpg" srcset="/assets/bg-wide-1100.jpg 1100w, /assets/bg-wide.jpg 1672w" sizes="100vw" width="1672" height="941"
        alt="Students practising flute, Bharatanatyam, Karlakattai, painting and yoga in a temple hall at sunset">
    </picture>
    <div class="wrap wide v2-top">${heroText()}</div>
    <div class="wrap wide v2-cats-wrap">${catStrip()}</div>
  </section>`;

async function viewHome(layout = 1){
  document.title = "" + BN + " · The Practice Platform for Every Passion";
  const studentBtn = roles.family
    ? link("/practice", `${IC.student}<span>I'm a Student</span>${IC.chev}`, "h-btn cream")
    : `<a href="#students" data-scroll="students" class="h-btn cream">${IC.student}<span>I'm a Student</span>${IC.chev}</a>`;
  $app.innerHTML = `
  ${layout === 2 ? heroV2() : heroV1()}
  <section class="h-maroon"><div class="wrap wide h-maroon-in">
    <ul class="h-feats">
      <li>${IC.people}<div><h2>Run Your Classes</h2><p>Manage students, lessons and practice plans.</p></div></li>
      <li>${IC.calendar}<div><h2>Build a Daily Practice Habit</h2><p>Short, guided practice between lessons.</p></div></li>
      <li>${IC.chart}<div><h2>Track Real Progress</h2><p>Stay consistent and see the improvement.</p></div></li>
    </ul>
    <div class="h-ctas">${link("/teacher", `${IC.teacher}<span>I'm a Teacher</span>${IC.chev}`, "h-btn gold")}${studentBtn}</div>
    <p class="h-motto"><span aria-hidden="true"></span>A Digital Kalai Koodam for the Modern Learner<span aria-hidden="true"></span></p>
  </div></section>

  <section id="classes" class="h-sec"><div class="wrap wide h-col">
    <div><span class="h-eyebrow">Classes</span><h2 class="h-h2" id="cls-title">Find a class</h2></div>
    <div class="chips" id="chips" role="group" aria-label="Filter classes"></div>
    <div class="grid" id="groups">${LOADING}</div>
  </div></section>

  <section id="teachers" class="h-sec alt"><div class="wrap wide h-two">
    <div class="h-col"><span class="h-eyebrow">For teachers</span><h2 class="h-h2">Keep your class going between lessons</h2>
      <p class="h-p">${BN} gives every teacher their own page, a class link for families, and a simple view of who practised this week.</p>
      <div>${link("/teacher", "Create your group page", "h-btn gold small")}</div></div>
    <ol class="h-steps">
      <li><div><strong>Create your group page</strong><span>Your classes, timetable and a way for new students to ask about joining.</span></div></li>
      <li><div><strong>Share the class link on WhatsApp</strong><span>Families join in a minute with the child's name.</span></div></li>
      <li><div><strong>Set the week's practice</strong><span>See who practised each day, and who needs a gentle nudge.</span></div></li>
    </ol>
  </div></section>

  <section id="students" class="h-sec"><div class="wrap wide h-two">
    <div class="h-col"><span class="h-eyebrow">For students and parents</span><h2 class="h-h2">A little practice, every day</h2>
      <p class="h-p">Your teacher sets a short practice for the week. Open ${BN}, start the timer, and tick the day. Your teacher sees it too.</p>
      <div>${roles.family ? link("/practice", "Go to my practice", "h-btn gold small") : link("/signin?next=/practice", "Sign in to practise", "h-btn gold small")}</div></div>
    <ol class="h-steps">
      <li><div><strong>Get the class link from your teacher</strong><span>It usually comes on WhatsApp.</span></div></li>
      <li><div><strong>Join with just a name</strong><span>Parents give consent for children. We never ask for age, school or address.</span></div></li>
      <li><div><strong>Practise and tick it off</strong><span>Build a streak, and join online classes from the same place.</span></div></li>
    </ol>
  </div></section>

  <section id="about" class="h-sec alt"><div class="wrap h-col h-about">
    <span class="h-eyebrow">About ${BN}</span><h2 class="h-h2">A digital Kalai Koodam</h2>
    <p class="h-p">In Tamil, a kalai koodam is a hall where the arts are taught and practised. ${BN} brings that hall online. Teachers of dance, music, Karlakattai, yoga, art and more run their classes in one place, and students keep up the daily practice that turns lessons into skill.</p>
    <p class="h-p"><em>Guru</em> and <em>shishya</em>: the teacher and the student, learning together.</p>
  </div></section>`;

  const box = document.getElementById("groups"), chips = document.getElementById("chips"), title = document.getElementById("cls-title");
  let pick = "all", data = [];
  const draw = () => {
    const used = FAMILIES.filter(f => f.k === pick || data.some(g => artsOf(g).some(a => f.types.includes(a))));
    chips.innerHTML = [`<button type="button" class="chip" data-k="all" aria-pressed="${pick === "all"}">All</button>`,
      ...used.map(f => `<button type="button" class="chip" data-k="${f.k}" aria-pressed="${f.k === pick}">${f.label}</button>`)].join("");
    const fam = FAMILIES.find(f => f.k === pick);
    title.textContent = fam ? `${fam.label} classes` : "Find a class";
    const list = data.filter(g => !fam || artsOf(g).some(a => fam.types.includes(a)));
    box.innerHTML = list.length ? list.map(g => `
      <a class="card" style="text-decoration:none" href="${groupUrl(g.slug)}" ${C.rootDomain ? "" : "data-link"}>
        <span class="row" style="gap:8px"><span class="dot" style="background:${schoolDot(g)}"></span><span class="eyebrow">${esc(schoolArtLabel(g))}</span></span>
        <h3>${esc(g.name)}</h3>
        <span class="muted">${esc(g.teacher_name)} · ${g.is_online ? "Online" : ""}${g.is_online && g.location ? " and " : ""}${esc(g.location || "")}</span>
      </a>`).join("")
      : `<div class="empty">${fam ? `No ${esc(fam.label.toLowerCase())} listed yet.` : "No classes listed yet."} Teachers can create their group page in a few minutes.</div>`;
    chips.querySelectorAll(".chip").forEach(b => b.onclick = () => { pick = b.dataset.k; draw(); });
  };
  document.querySelectorAll(".h-cat").forEach(b => b.onclick = () => {
    pick = b.dataset.fam; draw();
    document.getElementById("classes").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  const res = await sb.from("groups").select("slug,name,art_type,art_other,teacher_name,location,is_online,classes(art_type,art_other)").eq("approved", true).order("name");
  if (res.error) { box.innerHTML = `<p class="notice">${esc(friendly(res.error))}</p>`; return; }
  data = res.data || []; draw();
}

/* ---------- public group page ---------- */
async function viewGroup(slug){
  $app.innerHTML = LOADING;
  const { data: g } = await sb.from("groups").select("*").eq("slug", slug).maybeSingle();
  if (!g) { $app.innerHTML = `<section class="hero"><h1>Page not found</h1><p class="lead">This class page isn't available. It may not be approved yet.</p>${link("/","See all classes","btn ghost")}</section>`; return; }
  document.title = g.name + " · " + BN + "";
  const { data: all0 } = await sb.from("classes").select("id,name,day_of_week,start_time,duration_min,kind,on_date,end_date,place,art_type,art_other").eq("group_id", g.id).order("day_of_week").order("start_time");
  const all = await withCodes(g.id, all0 || []);   // only workshop links come back for visitors
  g.classes = all0 || [];
  // Weekly classes go in the timetable; workshops (one-off events) get their own list with a Register link, until they are over.
  const today = new Date().toISOString().slice(0, 10);
  const classes = (all || []).filter(k => k.kind !== "workshop");
  const shops = (all || []).filter(k => k.kind === "workshop" && (k.end_date || k.on_date || "") >= today).sort((a, b) => (a.on_date || "").localeCompare(b.on_date || ""));
  const mine = user && user.id === g.owner_id;
  $app.innerHTML = `
    ${!g.approved && mine ? `<p class="notice">Only you can see this page for now. It goes public once ${BN} approves it.</p>` : ""}
    <section class="hero"><span class="row" style="gap:8px"><span class="dot" style="background:${schoolDot(g)}"></span><span class="eyebrow">${esc(schoolArtLabel(g))}</span></span>
      <h1>${esc(g.name)}</h1>
      ${g.location || g.is_online ? `<p class="lead">${[g.location ? esc(g.location) : "", g.is_online ? "Online classes" : ""].filter(Boolean).join(" · ")}</p>` : ""}</section>
    ${g.bio ? `<section class="card"><h2>About</h2><p style="margin:0;white-space:pre-line;max-width:65ch">${esc(g.bio)}</p></section>` : ""}
    ${shops.length ? `<section class="card"><h2>Workshops</h2><ul class="pub-ws">${shops.map(k => `<li><div><strong>${esc(k.name)}</strong><span>${wsWhen(k)}${k.place ? ` · ${esc(k.place)}` : ""}</span></div>${k.join_code ? link("/c/" + k.join_code, "Register", "btn small") : ""}</li>`).join("")}</ul></section>` : ""}
    <section class="card"><h2>Timetable</h2>
      ${classes && classes.length ? `<div class="scroll"><table class="tt"><thead><tr><th>Class</th><th>Day</th><th>Time</th><th>Length</th></tr></thead><tbody>
        ${classes.map(k => `<tr><td>${esc(k.name)}</td><td>${DAYS[k.day_of_week]}</td><td>${fmtTime(k.start_time)}</td><td>${k.duration_min} min</td></tr>`).join("")}
      </tbody></table></div>` : `<div class="empty">No classes listed yet.</div>`}
    </section>
    <section class="card"><h2>Ask about classes</h2>
      <form id="enq"><div class="two">
        <label for="enq-name">Your name<input id="enq-name" required maxlength="80" autocomplete="name"></label>
        <label for="enq-contact">Email or phone<input id="enq-contact" required maxlength="120" autocomplete="email"></label></div>
        <label for="enq-msg">Message<textarea id="enq-msg" maxlength="1000" placeholder="Which class are you interested in? For a child, please share their age group only."></textarea></label>
        <div class="row"><button class="btn" type="submit">Send</button><span id="enq-out" class="muted" role="status"></span></div>
      </form></section>`;
  document.getElementById("enq").onsubmit = async e => {
    e.preventDefault();
    const out = document.getElementById("enq-out"), b = e.target.querySelector("button"); b.disabled = true;
    const { error } = await sb.from("enquiries").insert({ group_id: g.id, name: val("enq-name"), contact: val("enq-contact"), message: val("enq-msg") || null });
    b.disabled = false;
    if (error) { out.textContent = g.approved ? friendly(error) : "Enquiries open once the page is approved."; return; }
    e.target.reset(); out.textContent = "Sent. The teacher will get back to you.";
  };
}

/* ======================= SIGN IN (Google, Facebook, email) ======================= */
const FOLDER_ADD = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v5M9.5 13.5h5"/></svg>`;
const SCHOOL_ICON = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10l9-6 9 6"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5M12 4V2h3"/></svg>`;
const ADD_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7M19 8v6M16 11h6"/></svg>`;
const FB_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#fff"/><path fill="#1877F2" d="M13.4 24v-8.4h2.8l.4-3.3h-3.2v-2.1c0-.9.3-1.6 1.6-1.6h1.7V5.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.2v3.3H10V24z"/></svg>`;
const G_ICON = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>`;
let gisPromise = null;
function loadGis(){
  if (!gisPromise) gisPromise = new Promise((res, rej) => {
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = res; s.onerror = () => { gisPromise = null; rej(new Error("Google sign-in could not load")); };
    document.head.appendChild(s);
  });
  return gisPromise;
}
async function sha256hex(t){ const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }

let linkError = "";
/* Privacy Policy and the agreements. They open in a new tab from the forms, so a half-filled form is never lost. */
const LG = window.LEGAL;
const legalLink = (k, text) => `<a href="${siteUrl(k === "privacy" ? "/privacy" : "/terms/" + k)}" target="_blank" rel="noopener">${text}</a>`;
function viewLegal(k){
  const pg = LG && LG.pages[k]; if (!pg) return viewHomeSimple();
  document.title = pg.title + " \u00b7 " + BN;
  const others = Object.keys(LG.pages).filter(x => x !== k).map(x => `<a href="${x === "privacy" ? "/privacy" : "/terms/" + x}" data-link>${LG.pages[x].title}</a>`).join("");
  $app.innerHTML = `<article class="card narrow wide legal"><span class="eyebrow">${BN}</span><h1 class="page-h">${pg.title}</h1>
    <p class="muted m0">Last updated: ${LG.updated}</p>${pg.body(BN)}
    <nav class="lg-more" aria-label="Other pages"><span>Also read:</span>${others}</nav></article>`;
}

/* ---------- About (footer link, SURESH 19 Dec 2026) ---------- */
function viewAbout(){
  document.title = "About · " + BN;
  const li = a => `<ul>${a.map(x => `<li>${x}</li>`).join("")}</ul>`;
  $app.innerHTML = `<article class="card narrow wide legal about">
    <span class="eyebrow">About</span><h1 class="page-h">${BN}</h1>
    <p class="lead m0">Teachers and students, practising together every day.</p>
    <p>A class meets once a week, but the real learning happens in the days between. ${BN} helps teachers of the arts and their students keep up that daily practice, and keeps the teacher, the student and the family in step.</p>
    <h2>The name</h2>
    <p><em>Guru</em> is the teacher and <em>shishya</em> is the student: learning passed on from one to the other. In Tamil, a <em>kalai koodam</em> is a hall where the arts are taught and practised. ${BN} brings that hall online.</p>
    <h2>For schools and teachers</h2>
    ${li(["One place for your school: your classes, your students and your school page.",
      "A class link and class code to share on WhatsApp. Families register their children, and you approve each one.",
      "Set what to practise each week, post homework and notes, and see who practised.",
      "Message families, mark a cancelled class, and keep track of teaching hours."])}
    <h2>For students and families</h2>
    ${li(["See what to practise this week and start a practice timer.",
      "Build a daily streak and watch the minutes add up.",
      "Message the teacher, and see homework and notes in one place.",
      "A simple screen for children, with the parent in charge."])}
    <h2>The arts</h2>
    <p>Bharatanatyam and other dance, Veena, Mridangam, Violin, Flute, Vocal, Karlakattai, Silambam, yoga, art and more. Each class chooses what it teaches.</p>
    <h2>Safety and privacy</h2>
    ${li(["Parents register their children and give consent. The teacher approves each student.",
      "We keep as little as we can. We never sell personal information and we show no advertising.",
      "Families see only their own classes. Teachers see only their own students.",
      `Read the full ${link("/privacy", "Privacy Policy", "")}.`])}
    <h2>Who we are</h2>
    <p>${BN} is made in Ontario, Canada, for the Tamil arts community and for everyone learning a traditional art. Questions or ideas? Email <a href="mailto:${LEGAL_EMAIL()}">${LEGAL_EMAIL()}</a>.</p>
    <div class="row">${link("/school/new", "Register your school", "btn")}${link("/join", "Join with a class code", "btn ghost")}</div>
  </article>`;
}

// Every file picker gets an × at the end of the chosen file, like Gmail and WhatsApp attachments, so a wrong file
// can be taken off before saving (SURESH, 19 Dec 2026).
document.addEventListener("change", e => {
  const f = e.target; if (!(f instanceof HTMLInputElement) || f.type !== "file") return;
  let wrap = f.parentElement && f.parentElement.classList.contains("file-wrap") ? f.parentElement : null;
  if (!wrap) { wrap = document.createElement("span"); wrap.className = "file-wrap"; f.before(wrap); wrap.appendChild(f); }
  let x = wrap.querySelector(".file-x");
  if (!f.files || !f.files.length) { if (x) x.remove(); return; }
  if (!x) { x = document.createElement("button"); x.type = "button"; x.className = "file-x"; x.setAttribute("aria-label", "Remove file"); x.title = "Remove file"; x.textContent = "\u00d7";
    x.onclick = ev => { ev.preventDefault(); f.value = ""; x.remove(); f.focus(); }; wrap.appendChild(x); }
});

function signInBlock(nextArg, startMode = "password", extra = null, opts = {}){
  const nx = () => typeof nextArg === "function" ? nextArg() : nextArg;
  // Google: a full-page sign-in (like Facebook below). The pop-up button stayed blank in the phone app, so it is no longer used.
  const gHtml = C.googleClientId ? `<button type="button" class="btn gg" id="si-google">${G_ICON}<span>Continue with Google</span></button>` : "";
  const fbHtml = C.facebookLogin ? `<button type="button" class="btn fb" id="si-fb">${FB_ICON}<span>Continue with Facebook</span></button>` : "";
  const social = !!(gHtml || fbHtml);
  const html = `<div class="signin">${gHtml}${fbHtml}
    ${social ? `<div class="or"><span>or use your email</span></div>` : ""}
    <form id="si" novalidate>
      <label for="si-email">Email<input id="si-email" type="email" required autocomplete="email" maxlength="120"></label>
      <label for="si-pass" id="si-pass-wrap">Password<input id="si-pass" type="password" autocomplete="current-password" minlength="8" maxlength="72"></label>
      <label for="si-pass2" id="si-pass2-wrap" hidden>Confirm password<input id="si-pass2" type="password" autocomplete="new-password" minlength="8" maxlength="72"></label>
      <label class="check" for="si-agree" id="si-agree-wrap" hidden><input id="si-agree" type="checkbox"><span>I have read and agree to the ${legalLink("teacher", "Teacher Agreement")} and the ${legalLink("privacy", "Privacy Policy")}.</span></label>
      <button class="btn" type="submit" id="si-go">Sign in</button>
    </form>
    <div class="si-alt" id="si-alt"></div>
    <div id="si-out" role="status"></div></div>`;
  let mode = startMode;
  const api = {};
  function setMode(m){
    mode = m;
    const pw = document.getElementById("si-pass"), wrap = document.getElementById("si-pass-wrap"), go_ = document.getElementById("si-go");
    wrap.hidden = m === "link" || m === "forgot";
    const w2 = document.getElementById("si-pass2-wrap"); w2.hidden = m !== "signup"; document.getElementById("si-pass2").value = "";
    const ag = document.getElementById("si-agree-wrap"); ag.hidden = !(m === "signup" && location.pathname === "/signin"); document.getElementById("si-agree").checked = false;
    if (api.onMode) api.onMode(m);
    pw.autocomplete = m === "signup" ? "new-password" : "current-password";
    wrap.firstChild.textContent = m === "signup" ? "Choose a password (8 or more characters)" : "Password";
    go_.textContent = { password: "Sign in", link: "Email me a sign-in link", signup: "Create account", forgot: "Email me a reset link" }[m];
    const a = (id, t) => `<button type="button" class="link-btn" data-m="${id}">${t}</button>`;
    document.getElementById("si-alt").innerHTML = {
      password: `${a("forgot", "Forgot password?")}${opts.noCreate ? "" : `<button type="button" class="btn ghost si-create" data-m="signup">${ADD_ICON}<span>Create an account</span></button>`}`,
      link: `${a("password", "Back to sign in")}`,
      signup: `${a("password", "Back to sign in")}`,
      forgot: `${a("password", "Back to sign in")}`
    }[m];
    document.querySelectorAll("#si-alt [data-m]").forEach(b => b.onclick = () => { document.getElementById("si-out").innerHTML = ""; setMode(b.dataset.m); });
    const box = document.querySelector(".signin"); if (box) { box.classList.remove("swap"); void box.offsetWidth; box.classList.add("swap"); }
  }
  async function wire(){
    const out = document.getElementById("si-out"), fail = m => out.innerHTML = `<div class="notice">${esc(m)}</div>`, ok = m => out.innerHTML = `<div class="notice ok">${esc(m)}</div>`;
    setMode(mode);
    if (linkError) { linkError = ""; setMode("password");
      // Most often an older email was opened (each new sign-up sends a new link and the old ones stop working),
      // or the account was erased since. Like Slack and Notion: offer a fresh link right here.
      out.innerHTML = `<div class="notice stack"><p class="m0"><strong>That email link no longer works.</strong> Each link works once, and only the newest email counts. If you already confirmed your email, just sign in with your email and password.</p>
        <p class="m0">Or get a new link:</p>
        <div class="row"><label class="sr" for="si-rs">Your email</label><input id="si-rs" type="email" autocomplete="email" placeholder="Your email" style="flex:1;min-width:200px"><button class="btn small" type="button" id="si-rs-go">Send a new link</button></div>
        <div id="si-rs-out" role="status"></div></div>`;
      document.getElementById("si-rs-go").onclick = async () => {
        const em = val("si-rs"), o = document.getElementById("si-rs-out"), b = document.getElementById("si-rs-go");
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { o.textContent = "Please check the email address."; return; }
        b.disabled = true; const { error } = await sb.auth.resend({ type: "signup", email: em, options: { emailRedirectTo: siteUrl(nx()) } }); b.disabled = false;
        o.innerHTML = error ? `<span class="hint">${esc(/already|confirmed/i.test(error.message || "") ? "This email is already confirmed. Just sign in above." : friendly(error))}</span>`
          : `<span class="hint"><strong>Sent.</strong> Open the newest email from ${BN} and tap the link once.</span>`; };
    }
    document.getElementById("si").onsubmit = async e => {
      e.preventDefault();
      const email = val("si-email"), pass = document.getElementById("si-pass").value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Please check the email address.");
      if (emailTypo(email)) return fail(emailTypo(email));
      if ((mode === "password" || mode === "signup") && pass.length < 8) return fail(mode === "signup" ? "Please choose a password with at least 8 characters." : "Please type your password.");
      if (mode === "signup" && document.getElementById("si-pass2").value !== pass) { document.getElementById("si-pass2").focus(); return fail("The two passwords don't match. Please type them again."); }
      const mustAgree = mode === "signup" && !document.getElementById("si-agree-wrap").hidden;
      if (mustAgree && !document.getElementById("si-agree").checked) { document.getElementById("si-agree").focus(); return fail("Please tick the box to agree to the Teacher Agreement and the Privacy Policy."); }
      const b = document.getElementById("si-go"); b.disabled = true;
      let r;
      if (mode === "password") r = await sb.auth.signInWithPassword({ email, password: pass });
      else if (mode === "signup") r = await sb.auth.signUp({ email, password: pass, options: { emailRedirectTo: siteUrl(nx()), data: { has_password: true, ...(mustAgree ? { agreed_teacher: new Date().toISOString() } : {}), ...(extra || {}) } } });
      else if (mode === "forgot") r = await sb.auth.resetPasswordForEmail(email, { redirectTo: siteUrl("/account") });
      else r = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: siteUrl(nx()), ...(extra ? { data: extra } : {}) } });
      b.disabled = false;
      if (r.error) { fail(friendly(r.error)); if (/email not confirmed/i.test(r.error.message || "")) out.insertAdjacentHTML("beforeend", resendBtn(email, siteUrl(nx()))); return; }
      if (mode === "password") return;                       // signed in: the page moves on by itself
      if (mode === "signup") {
        if (r.data?.session) return;
        // Supabase answers "ok" for an email that already has an account, but sends nothing. Spot that and say so.
        if (r.data?.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0) {
          // They already have an account (for example a parent adding a second child): if the password is right, just sign them in.
          const again = await sb.auth.signInWithPassword({ email, password: pass });
          if (!again.error) return;
          setMode("password"); document.getElementById("si-pass").value = "";
          return fail("You already have a " + BN + " account with this email. Sign in with your password below. No password yet, or forgotten it? Tap \"Forgot password?\".");
        }
        ok("Account created. Check your email and tap the link to confirm it. After that you can sign in with your password.");
        out.insertAdjacentHTML("beforeend", resendBtn(email, siteUrl(nx())));
        return;
      }
      if (mode === "forgot") return ok("Check your email and tap the link. It opens a page where you choose a new password.");
      ok("Check your email and tap the link to continue. It may be in your spam folder.");
    };
    const fb = document.getElementById("si-fb");
    if (fb) fb.onclick = async () => { const { error } = await sb.auth.signInWithOAuth({ provider: "facebook", options: { redirectTo: siteUrl(nx()) } }); if (error) fail(friendly(error)); };
    const gEl = document.getElementById("si-google");
    if (gEl) gEl.onclick = async () => { const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: siteUrl(nx()), queryParams: { prompt: "select_account" } } }); if (error) fail(friendly(error)); };
  }
  api.html = html; api.wire = wire; api.setMode = setMode;
  return api;
}
/* One sign-in page for everyone (SURESH, 18 Dec 2026). No teacher/parent tabs: one email can hold every role, so after sign-in
   each person lands on their own side (see homeSide). Families join by their teacher's link; new schools use Register your school. */
function viewSignIn(){
  const land = () => { const n = safeNext(); return n === "/teacher" || n === "/practice" ? "/me" : n; };
  if (user) return redirect(land());
  const q = new URLSearchParams(location.search), admin = /^\/admin/.test(safeNext()), isNew = q.has("new");
  // Someone who arrives from a teacher's or school's link (class, invite, buddy) can always create an account here.
  const invited = /^\/(c|staff|buddy|join|invite)\//.test(safeNext());
  const b = signInBlock(land, "password", null, { noCreate: admin && !isNew });   // anyone can create an account (SURESH, 18 Dec 2026)
  document.title = "Sign in · " + BN;
  const h0 = admin ? "Admin sign in" : "Sign in";
  $app.innerHTML = `<section class="card narrow si-card${admin ? " si-admin" : ""}"><h1 class="page-h si-h" id="si-h">${h0}</h1>${b.html}
    ${admin ? "" : `<p class="si-new">New school or class? ${link("/school/new", "Register your school")}</p>
    <p class="si-new hint m0">Parent or student? Use your teacher's link, or create an account and enter the class code.</p>`}</section>`;
  const h = document.getElementById("si-h");
  b.onMode = m => { h.textContent = m === "signup" ? "Create an account" : m === "forgot" ? "Reset password" : h0; };
  b.wire();
  if (isNew) b.setMode("signup");
}
/* ---------- Join a class with its code (stage 36), like Google Classroom's "Join class" ---------- */
function viewJoinCode(){
  if (!user) return go("/signin?new=1&next=/join");
  document.title = "Join a class · " + BN;
  $app.innerHTML = `<section class="card narrow stack jc-card">
    <h1 class="page-h">Join a class</h1>
    <p class="m0">Have a class code from your teacher? Type it below. Then register yourself or your child, and the teacher approves.</p>
    <form id="jc" class="stack" novalidate>
      <label for="jc-code">Class code<span class="hint">8 letters and numbers, like 4AEC 9A9B. Ask your teacher for it.</span><input id="jc-code" class="jc-input" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="Type the code" required></label>
      <button class="btn" type="submit">Find my class</button>
      <div id="jc-out" role="status"></div>
    </form>
    <p class="hint m0">Got a link instead? Just open it.</p>
    ${roles.teacher ? "" : `<p class="hint m0 jc-school">Starting a school? ${link("/school/new", "Register your school")}</p>`}
  </section>`;
  const inp = document.getElementById("jc-code"); inp.focus();
  document.getElementById("jc").onsubmit = async e => {
    e.preventDefault(); const b = e.target.querySelector("button"), out = document.getElementById("jc-out");
    const code = inp.value.replace(/[^A-Za-z0-9]/g, "");
    if (code.length < 8) { out.innerHTML = `<div class="notice">A class code has 8 letters and numbers. Please check it.</div>`; return; }
    b.disabled = true;
    const { data, error } = await sb.rpc("find_class", { code });
    b.disabled = false;
    if (error) { out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    if (!data) { out.innerHTML = `<div class="notice">No class has that code. Please check it with your teacher.</div>`; inp.select(); return; }
    go("/c/" + data);
  };
}
/* ---------- Practice buddies (adult students only) ---------- */
const BUDDY_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.8"/><path d="M1.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5M15.5 14.2c3.4-.6 6.5 1.9 6.5 5.3"/></svg>`;
const CHEERS = { well_done: "Well done", beating: "You're beating me!", practise_today: "Let's practise today" };
const LOTUS_FIN = `<svg class="pr-lotus" viewBox="0 0 48 30" aria-hidden="true"><path d="M24 2c5 6 5 14 0 21-5-7-5-15 0-21zM24 23c-8 0-14-4-18-11 8 0 14 4 18 11zm0 0c8 0 14-4 18-11-8 0-14 4-18 11z"/></svg>`;
const CROWN = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/><path d="M5 19h14"/></svg>`;
/* Practice Race (stage25.sql): buddies race through the week, Monday to Sunday; the lotus is the week's goal. */
async function buddyCard(box, cur, g){
  const today = ymd(today0());
  const [list, race, cheers] = await Promise.all([sb.rpc("buddy_list", { student: cur.id, today }), sb.rpc("buddy_race", { student: cur.id, today }), sb.rpc("my_cheers", { student: cur.id })]);
  if (list.error || !box.isConnected) return;
  const rows = list.data || [], others = rows.filter(r => !r.me);
  box.hidden = false;
  const raceOn = !race.error && others.length;
  const R = (race.data || []).map(r => ({ ...r, name: r.me ? "You" : r.first_name })).sort((a, b) => b.minutes - a.minutes || (a.me ? -1 : 1));
  const goal = 210, top = Math.max(goal, ...R.map(r => r.minutes)), pos = m => Math.max(0, Math.min(1, m / top));
  const dow = (today0().getDay() + 6) % 7, left = 6 - dow;
  const lead = R[0], second = R[1];
  let banner = "";
  if (raceOn) {
    if (!lead || lead.minutes === 0) banner = "New week, new race! Who will practise first?";
    else if (second && second.minutes === lead.minutes) banner = "A tie at the top! Who will practise today?";
    else banner = `<strong>${lead.me ? "You are" : esc(lead.name) + " is"} in front</strong>, ${fmtMins(lead.minutes - (second ? second.minutes : 0))} ahead!`;
  }
  const meI = R.findIndex(r => r.me), me = R[meI], above = meI > 0 ? R[meI - 1] : null;
  let catchLine = "", catchSub = "";
  if (raceOn && me) {
    if (above && above.minutes > me.minutes) { catchLine = `${fmtMins(above.minutes - me.minutes)} to catch ${esc(above.name)}!`; catchSub = me.today_done ? "Nice work today. A bit more and you're past them." : "One practice today could do it."; }
    else if (above) { catchLine = `Level with ${esc(above.name)}!`; catchSub = "Practise today to move ahead."; }
    else if (second) { catchLine = second.minutes === me.minutes ? "Level at the top!" : `Keep going, ${esc(second.name)} is ${fmtMins(me.minutes - second.minutes)} behind.`; catchSub = me.minutes >= goal ? "You reached the lotus this week!" : `${fmtMins(Math.max(0, goal - me.minutes))} more to reach the lotus.`; }
  }
  const lane = r => `<li class="pr-lane${r.me ? " me" : ""}"><div class="row between pr-who"><strong>${esc(r.me ? "You (" + cur.first_name + ")" : r.name)}</strong><span class="hint">${fmtMins(r.minutes)}${r.today_done ? " · today ✓" : ""}</span></div>
      <div class="pr-track" style="--p:${pos(r.minutes).toFixed(3)}"><span class="pr-line"></span><span class="pr-fill"></span>
        <span class="pr-runner${r === lead && lead.minutes > 0 && !(second && second.minutes === lead.minutes) ? " pr-lead" : ""}" style="background:${r.me ? "#2f4f8a" : avColor(r.name)}">${r.me ? "You" : esc(r.name.charAt(0).toUpperCase())}</span>${LOTUS_FIN}</div></li>`;
  const got = (cheers.data || []);
  const buddySel = R.filter(r => !r.me && r.sid);
  box.innerHTML = `${raceOn ? `<div class="pr">
      <div class="row between pr-head"><div><span class="eyebrow">This week</span><h2 class="m0">Practice Race</h2></div><span class="pill pr-days">${left === 0 ? "Last day!" : (left + 1) + " days left"}</span></div>
      ${got.length ? `<ul class="pr-got">${got.slice(0, 3).map(c => `<li><strong>${esc(c.from_name)}</strong> cheered you: “${esc(CHEERS[c.kind] || "")}” <span class="hint">${timeAgo(c.at)}</span></li>`).join("")}</ul>` : ""}
      <div class="pr-banner">${CROWN}<span>${banner}</span></div>
      <ul class="pr-lanes">${R.map(lane).join("")}</ul>
      ${catchLine ? `<div class="pr-catch"><strong>${catchLine}</strong><span class="hint">${catchSub}</span></div>` : ""}
      <button class="btn pr-go" type="button" id="pr-go">Start practice</button>
      ${buddySel.length ? `<div class="pr-cheer"><span class="hint">Cheer ${buddySel.length === 1 ? esc(buddySel[0].name) : "a buddy"}</span>
        ${buddySel.length > 1 ? `<label class="sr-only" for="pr-to">Buddy</label><select id="pr-to">${buddySel.map(r => `<option value="${r.sid}">${esc(r.name)}</option>`).join("")}</select>` : ""}
        <div class="chips">${Object.entries(CHEERS).map(([k, t]) => `<button class="chip pr-c" type="button" data-cheer="${k}">${esc(t)}</button>`).join("")}</div><span class="hint" id="pr-cout" role="status"></span></div>` : ""}
      <p class="hint m0">The lotus is the week's goal, ${fmtMins(goal)} (30 min a day). A fresh race every Monday. Up to 3 hours a day count. Only your buddies see this.</p>
    </div>` : ""}
    <div class="row between"><h2${raceOn ? ' class="pr-sub"' : ""}>${raceOn ? "Your buddies" : "Practice buddies"}</h2><button class="btn small with-ico" type="button" id="bd-inv">${BUDDY_ICON}<span>Invite</span></button></div>
    ${others.length ? `<ul class="bd-names">${others.map(r => `<li>${avatar(r.first_name, 28)}<span>${esc(r.first_name)}</span><button class="bd-x" type="button" data-rm="${r.id}" aria-label="Remove ${esc(r.first_name)} as a buddy" title="Remove">×</button></li>`).join("")}</ul>`
      : `<p class="muted m0">Practise alongside a classmate. Invite another adult student from ${esc(g.name || "your school")}, and you can race each other through the week in the Practice Race.</p>`}
    <div id="bd-out" role="status"></div>`;
  const out = box.querySelector("#bd-out");
  const goBtn = box.querySelector("#pr-go");
  if (goBtn) goBtn.onclick = () => { const s = document.getElementById("go"); if (s) { s.scrollIntoView({ behavior: "smooth", block: "center" }); if (!s.hidden && !s.disabled) s.focus(); } };
  box.querySelectorAll("[data-cheer]").forEach(b => b.onclick = async () => {
    const to = box.querySelector("#pr-to")?.value || (buddySel[0] && buddySel[0].sid), o = box.querySelector("#pr-cout");
    b.disabled = true;
    const { error: err } = await sb.rpc("send_cheer", { student: cur.id, buddy_student: to, kind: b.dataset.cheer });
    b.disabled = false; o.textContent = err ? friendly(err) : "Sent!";
  });
  box.querySelector("#bd-inv").onclick = async e => {
    const btn = e.currentTarget; btn.disabled = true;   // keep the button: e.currentTarget is empty after an await
    const { data: tok, error: err } = await sb.rpc("buddy_invite", { student: cur.id });
    btn.disabled = false;
    if (err) { out.innerHTML = `<div class="notice">${esc(friendly(err))}</div>`; return; }
    openBuddyInvite(siteUrl("/buddy/" + tok), cur.first_name, g.name);
  };
  box.querySelectorAll("[data-rm]").forEach(b => b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Remove?"; b.classList.add("sure"); return; }
    const { error: err } = await sb.rpc("buddy_remove", { buddy: b.dataset.rm });
    if (err) { out.innerHTML = `<div class="notice">${esc(friendly(err))}</div>`; return; }
    buddyCard(box, cur, g);
  });
}
function openBuddyInvite(url, name, school){
  const text = `Hi! It's ${name}. Let's be practice buddies on ${BN}${school ? ` (${school})` : ""}. We will each see how many days the other has practised, to keep each other going.\n\nTap to join: ${url}`;
  const dlg = document.createElement("dialog"); dlg.className = "dlg"; dlg.setAttribute("aria-labelledby", "bdlg-h");
  dlg.innerHTML = `<div class="dlg-in"><h2 id="bdlg-h">Invite a practice buddy</h2>
    <div class="msg-preview">${esc(text)}</div>
    <div class="send-btns"><a class="btn wa" target="_blank" rel="noopener" href="${wa(text)}">WhatsApp</a><button class="btn ghost" type="button" data-copy>Copy message</button></div>
    <div class="sent-note" data-note role="status" hidden></div>
    <div class="row between"><span class="hint">For adult students of the same school. The link works for 14 days and you can send it to several people.</span><button class="btn small ghost" type="button" data-close>Done</button></div></div>`;
  document.body.appendChild(dlg);
  const note = dlg.querySelector("[data-note]");
  dlg.querySelector("[data-copy]").onclick = async () => {
    let ok = true; try { await navigator.clipboard.writeText(text); } catch (e) { ok = false; }
    note.hidden = false; note.textContent = ok ? "Copied. Paste it into a message to your classmate." : "Press and hold the message above to copy it.";
  };
  dlg.querySelector("[data-close]").onclick = () => dlg.close();
  dlg.addEventListener("close", () => dlg.remove());
  dlg.showModal();
}
async function viewBuddy(token){
  if (!user) return go("/signin?next=/buddy/" + token);
  document.title = "Practice buddies · " + BN + "";
  $app.innerHTML = LOADING;
  const [info, mine] = await Promise.all([
    sb.rpc("buddy_info", { token }),
    sb.from("students").select("id,first_name,classes(name,groups(name))").eq("guardian_id", user.id).eq("status", "active").eq("is_adult", true).order("created_at")
  ]);
  const inv = (info.data || [])[0], me = (mine.data || []).filter(r => r.classes);
  const wrap = body => { $app.innerHTML = `<section class="card narrow"><h1 class="page-h setup-h"><span class="si-ico setup-ico">${BUDDY_ICON}</span><span>Practice buddies</span></h1>${body}</section>`; };
  if (!inv) return wrap(`<p class="notice m0">This invite is not working any more. Please ask your classmate for a new one.</p>${link("/practice", "Go to my practice", "btn ghost")}`);
  if (!me.length) return wrap(`<p class="notice m0">Practice buddies are for adult students of ${esc(inv.group_name)}. This account has no adult student there yet.</p>${link("/practice", "Go to my practice", "btn ghost")}`);
  wrap(`<p class="m0"><strong>${esc(inv.first_name)}</strong> from ${esc(inv.class_name)} (${esc(inv.group_name)}) invites you to be practice buddies.</p>
    <p class="muted m0">You will each see the other's name and how many days and minutes they practised in the last 7 days. Nothing else is shared, and you can remove a buddy at any time.</p>
    ${me.length > 1 ? `<label for="bd-me">Join as<select id="bd-me">${me.map(r => `<option value="${r.id}">${esc(r.first_name)} · ${esc(r.classes.name)}</option>`).join("")}</select></label>` : ""}
    <div class="row"><button class="btn" type="button" id="bd-yes">Yes, be buddies</button>${link("/practice", "No, thank you", "btn ghost")}</div>
    <div id="bd-out" role="status"></div>`);
  document.getElementById("bd-yes").onclick = async e => {
    const sid = me.length > 1 ? document.getElementById("bd-me").value : me[0].id;
    const btn = e.currentTarget; btn.disabled = true;
    const { error } = await sb.rpc("buddy_accept", { token, student: sid });
    if (error) { btn.disabled = false; document.getElementById("bd-out").innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    store.set("riyaz.enrol", sid); go("/practice");
  };
}

/* Account: set or change the password (also where "Forgot password?" links land) */
/* ---------- Teacher notification settings (Account page) ----------
   Saved on the teacher's account (user_metadata.notify). Sending them needs the scheduled sender (not built yet). */
const NOTIFY_DEFAULT = {
  when: "daily", time: "20:00", day: "0", before: "evening",
  what: { missed: true, practised: false, waiting: true, messages: true },
  onlyIfMissed: true, streak: "off",
  student: "off", studentTime: "19:00",
  how: { app: true, email: false, phone: false }
};
const notifyPrefs = () => {
  const n = (user && user.user_metadata && user.user_metadata.notify) || {};
  return { ...NOTIFY_DEFAULT, ...n, what: { ...NOTIFY_DEFAULT.what, ...(n.what || {}) }, how: { ...NOTIFY_DEFAULT.how, ...(n.how || {}) } };
};
function notifyCard(){
  const n = notifyPrefs(), sel = (v, x) => v === x ? "selected" : "", chk = v => v ? "checked" : "";
  const times = Array.from({ length: 17 }, (_, i) => { const h = i + 6, v = String(h).padStart(2, "0") + ":00";
    return `<option value="${v}">${h === 12 ? "12 noon" : h > 12 ? (h - 12) + " pm" : h + " am"}</option>`; }).join("");
  const timeSel = (id, v) => `<select id="${id}">${times.replace(`value="${v}"`, `value="${v}" selected`)}</select>`;
  const radio = (v, label, extra = "") => `<label class="nt-opt"><input type="radio" name="nt-when" value="${v}" ${chk(n.when === v)}><span>${label}</span>${extra}</label>`;
  return `<section class="card narrow nt" id="nt">
    <span class="eyebrow">Settings</span><h2 class="page-h nt-h">Notifications</h2>
    <p class="muted m0">Choose when ${BN} tells you about your students, so it doesn't pop up all the time.</p>

    <fieldset class="nt-box"><legend>Practice summary</legend>
      ${radio("off", "Off")}
      ${radio("daily", "Every day", `<span class="nt-at">at ${timeSel("nt-time-daily", n.when === "daily" ? n.time : "20:00")}</span>`)}
      ${radio("2days", "Every 2 days", `<span class="nt-at">at ${timeSel("nt-time-2days", n.when === "2days" ? n.time : "20:00")}</span>`)}
      ${radio("weekly", "Once a week", `<span class="nt-at">on <select id="nt-day">${DAYS.map((d, i) => `<option value="${i}" ${sel(String(i), n.day)}>${d}</option>`).join("")}</select> at ${timeSel("nt-time-weekly", n.when === "weekly" ? n.time : "19:00")}</span>`)}
      ${radio("class", "Before each class", `<span class="nt-at"><select id="nt-before">
        <option value="1h" ${sel("1h", n.before)}>1 hour before</option><option value="3h" ${sel("3h", n.before)}>3 hours before</option>
        <option value="evening" ${sel("evening", n.before)}>The evening before</option></select></span>`)}
    </fieldset>

    <fieldset class="nt-box" data-nt-on><legend>What to include</legend>
      <label class="check"><input type="checkbox" id="nt-w-missed" ${chk(n.what.missed)}><span>Who missed practice</span></label>
      <label class="check"><input type="checkbox" id="nt-w-practised" ${chk(n.what.practised)}><span>Who practised, and for how long</span></label>
      <label class="check"><input type="checkbox" id="nt-w-waiting" ${chk(n.what.waiting)}><span>Students who haven't registered yet</span></label>
      <label class="check"><input type="checkbox" id="nt-w-messages" ${chk(n.what.messages)}><span>New messages from families</span></label>
      <label class="check nt-only"><input type="checkbox" id="nt-only" ${chk(n.onlyIfMissed)}><span>Skip the summary when everyone practised</span></label>
    </fieldset>

    <fieldset class="nt-box"><legend>Straight away</legend>
      <label class="nt-row">Tell me when a student misses
        <select id="nt-streak"><option value="off" ${sel("off", n.streak)}>(never)</option><option value="2" ${sel("2", n.streak)}>2 days in a row</option>
          <option value="3" ${sel("3", n.streak)}>3 days in a row</option><option value="7" ${sel("7", n.streak)}>a whole week</option></select></label>
    </fieldset>

    <fieldset class="nt-box"><legend>Remind students automatically</legend>
      <label class="nt-row">Remind anyone who hasn't practised yet
        <select id="nt-student"><option value="off" ${sel("off", n.student)}>Off</option><option value="daily" ${sel("daily", n.student)}>Every day</option></select></label>
      <label class="nt-row nt-at" data-nt-stu>at ${timeSel("nt-student-time", n.studentTime)}</label>
      <p class="hint m0">A short, friendly reminder, sent once a day at most. Never to a student who has already practised.</p>
    </fieldset>

    <fieldset class="nt-box"><legend>How to tell me</legend>
      <label class="check"><input type="checkbox" id="nt-h-app" ${chk(n.how.app)}><span>In ${BN}, on my dashboard</span></label>
      <label class="check"><input type="checkbox" id="nt-h-email" ${chk(n.how.email)}><span>By email to ${esc(user.email || "my email")}</span></label>
      <label class="check"><input type="checkbox" id="nt-h-phone" ${chk(n.how.phone)}><span>Phone notification <span class="soon-tag">coming soon</span></span></label>
    </fieldset>
    <div class="row"><button class="btn" type="button" id="nt-save">Save notification settings</button></div>
    <div id="nt-out" role="status"></div>
  </section>`;
}
function wireNotify(){
  const $ = id => document.getElementById(id), box = $("nt"), out = $("nt-out");
  const when = () => (box.querySelector('input[name="nt-when"]:checked') || {}).value || "off";
  const paint = () => {
    const w = when();
    box.querySelectorAll(".nt-opt").forEach(o => o.classList.toggle("on", o.querySelector("input").checked));
    box.querySelector("[data-nt-on]").classList.toggle("dim", w === "off");
    box.querySelector("[data-nt-stu]").hidden = $("nt-student").value === "off";
  };
  box.querySelectorAll("input, select").forEach(el => el.addEventListener("change", () => { paint(); out.innerHTML = ""; }));
  paint();
  $("nt-save").onclick = async e => {
    const btn = e.currentTarget, w = when();
    const n = { when: w, time: w === "daily" || w === "2days" || w === "weekly" ? $("nt-time-" + w).value : notifyPrefs().time,
      day: $("nt-day").value, before: $("nt-before").value,
      what: { missed: $("nt-w-missed").checked, practised: $("nt-w-practised").checked, waiting: $("nt-w-waiting").checked, messages: $("nt-w-messages").checked },
      onlyIfMissed: $("nt-only").checked, streak: $("nt-streak").value,
      student: $("nt-student").value, studentTime: $("nt-student-time").value,
      how: { app: $("nt-h-app").checked, email: $("nt-h-email").checked, phone: $("nt-h-phone").checked } };
    if (w !== "off" && !n.how.app && !n.how.email && !n.how.phone) { out.innerHTML = `<div class="notice">Please choose at least one way to be told.</div>`; return; }
    btn.disabled = true;
    const { data, error } = await sb.auth.updateUser({ data: { notify: n } });
    btn.disabled = false;
    if (error) { out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    if (data?.user) user = data.user;
    out.innerHTML = `<div class="notice ok">Saved.</div>`;
  };
}

function viewAccount(){
  if (!user) return go("/signin?next=/account");
  document.title = "Account · " + BN + "";
  const reset = /reset=1/.test(location.search), has = !!user.user_metadata?.has_password;
  const open = reset || !has;
  const kinds = [roles.admin && (roles.fullAdmin ? "Admin" : "Admin (approvals)"), roles.teacher && "Teacher", roles.family && "Student / parent"].filter(Boolean).join(" · ");
  $app.innerHTML = `<section class="card narrow"><span class="eyebrow">Account</span><h1 class="page-h">${reset ? "Choose a new password" : "Your account"}</h1>
    <dl class="acct"><div><dt>Signed in as</dt><dd>${esc(user.email || "")}</dd></div>${kinds ? `<div><dt>You are</dt><dd>${kinds}</dd></div>` : ""}</dl>
    <details class="acct-pw" ${open ? "open" : ""}><summary>${has ? "Change password" : "Set a password"}</summary>
    ${has || reset ? "" : `<p class="hint m0">With a password you can sign in any time, without waiting for an email.</p>`}
    <form id="pw" novalidate>
      <label for="pw-1">New password (8 or more characters)<input id="pw-1" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></label>
      <label for="pw-2">Type it again<input id="pw-2" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></label>
      <button class="btn" type="submit">Save password</button>
      <div id="pw-out" role="status"></div>
    </form></details>
    <div class="row"><button class="btn small ghost" type="button" id="acct-out">Sign out</button></div></section>
    ${roles.owner ? "" : `<section class="card narrow"><h2>Start your own school or class</h2><p class="m0">Use this same account. Your ${roles.family ? "practice" : "teaching"} stays as it is, and a school side is added.</p>
      <div class="row">${link("/school/new", `${SCHOOL_ICON}<span>Register a school</span>`, "btn with-ico")}</div></section>`}
    ${roles.teacher ? `<section class="card narrow th-acct" id="acct-hours" hidden></section>` : ""}
    ${roles.teacher && roles.fullAdmin ? notifyCard() : ""}`;
  if (roles.teacher) accountHours(document.getElementById("acct-hours"));     // admins only until the sender is built
  if (roles.teacher && roles.fullAdmin) wireNotify();
  document.getElementById("acct-out").onclick = () => document.getElementById("signout")?.click();
  const out = document.getElementById("pw-out");
  document.getElementById("pw").onsubmit = async e => {
    e.preventDefault();
    const a = document.getElementById("pw-1").value, b2 = document.getElementById("pw-2").value;
    if (a.length < 8) { out.innerHTML = `<div class="notice">Please use at least 8 characters.</div>`; return; }
    if (a !== b2) { out.innerHTML = `<div class="notice">The two passwords don't match.</div>`; return; }
    const btn = e.target.querySelector("button"); btn.disabled = true;
    const { data, error } = await sb.auth.updateUser({ password: a, data: { has_password: true } });
    btn.disabled = false;
    if (error) { out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    if (data?.user) user = data.user;
    // Done: show a clear finished screen (and finish a registration left half-way, if there is one)
    let pending = "";
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("gs.reg.")) { pending = k.slice(7); break; } } } catch (er) {}
    document.querySelector(".card.narrow").innerHTML = `<span class="eyebrow">Account</span><h1 class="page-h">Password saved ✓</h1>
      <p class="m0">From now on, sign in with <strong>${esc(user.email || "")}</strong> and your new password. No email needed.</p>
      ${pending ? `<div class="notice ok"><strong>You have a registration to finish.</strong><br>Tap below and it completes by itself.</div>${link("/register/" + pending, "Finish registration", "btn big")}` : ""}
      <div class="row">${roles.admin ? link("/admin", "Admin", "btn small ghost") : ""}${roles.teacher || !roles.family ? link("/teacher", "Dashboard", "btn small ghost") : ""}${roles.family ? link("/practice", "Practice", "btn small ghost") : ""}</div>`;
  };
}
const notWorking = () => { $app.innerHTML = `<section class="card narrow"><h1 class="page-h">This link isn't working</h1>
  <p class="muted m0">It may be old or already used. Please ask your teacher to send a new one.</p>${link("/", "Go to " + BN + "", "btn ghost")}</section>`; };

/* ======================= REGISTRATION: one link from the teacher =======================
   The parent (or an adult student) fills in the student's first name, email and mobile,
   gives consent, signs in, and the student is joined. Old /consent and /join links land here too. */
// "Don't have another email?" Gmail plus-address tip, shown only when tapped.
const plusTip = (tag = "school") => `<details class="plus-tip"><summary>Don't have another email?</summary>
  <p class="m0">If you use Gmail, add <strong>+${tag}</strong> before the @. For example, if your email is <strong>name@gmail.com</strong>, type <strong>name+${tag}@gmail.com</strong> (with the plus sign). It's a separate ${BN} account, but the emails still arrive in your same inbox.</p></details>`;

async function viewRegister(token){
  if (!onRoot()) { location.href = siteUrl("/register/" + token); return; }
  $app.innerHTML = LOADING;
  const { data } = await sb.rpc("invite_info", { token });
  const k = data && data[0];
  if (!k) return notWorking();
  if (k.mine) return redirect("/practice");
  const adult = k.is_adult, KEY = "gs.reg." + token, first = k.first_name;
  const head = `<div class="reg-head">${PS ? `<img class="reg-mark ps-mark" ${PS_MARK}>` : `<img class="reg-mark" src="/assets/gs-emblem.png" alt="" width="240" height="134">`}
    <div><span class="eyebrow">${adult ? "Registration" : "Registration and consent"}</span>
    <h1 class="page-h">${adult ? `Join ${esc(k.class_name)}` : `Register ${esc(first)} for ${esc(k.class_name)}`}</h1>
    <p class="muted m0">${esc(k.group_name)} with ${esc(k.teacher_name)} · ${DAYS[k.day_of_week]}s at ${fmtTime(k.start_time)}</p></div></div>`;
  const steps = n => `<ol class="reg-steps">${["Details and password", "Confirm", "Start practising"].map((t, i) =>
    `<li class="${i < n ? "done" : i === n ? "now" : ""}"${i === n ? ' aria-current="step"' : ""}><b>${i < n ? "✓" : i + 1}</b><span>${t}</span></li>`).join("")}</ol>`;
  const say = (t, ok) => { $app.innerHTML = `<section class="card narrow reg">${head}<div class="notice${ok ? " ok" : ""}">${t}</div></section>`; };
  if (k.status === "declined") return say(`You said no, so ${esc(first)} won't be added. If you change your mind, ask ${esc(k.teacher_name)} for a new link.`, true);
  if (k.status === "active") return say("This link has already been used. If that wasn't you, please ask the teacher for a new one.");
  let saved = null; try { saved = JSON.parse(store.get(KEY) || "null"); } catch (e) {}
  const carried = user?.user_metadata?.reg;
  if (!saved && carried && carried.token === token && carried.name) saved = { name: carried.name, email: carried.email || user.email, phone: carried.phone || "", ok: true };
  const finish = async v => {
    const { data: sid, error } = await sb.rpc("register_student", { token, student_name: v.name, email: v.email, phone: v.phone, agree: true });
    if (error) return form(v, friendly(error));
    store.del(KEY); roles.family = true; store.set("riyaz.enrol", sid);
    if (user?.user_metadata?.reg) sb.auth.updateUser({ data: { reg: null } }).catch(() => {});
    $app.innerHTML = `<section class="card narrow reg">${head}${steps(2)}
      <div class="notice ok"><strong>Thank you. ${adult ? "You're registered." : `${esc(v.name)} is registered.`}</strong><br>
        ${adult ? "Your" : `${esc(v.name)}'s`} practice page is ready. ${esc(k.teacher_name)} will see the practice each day.</div>
      ${link("/practice", adult ? "Start practising" : `Open ${esc(v.name)}'s practice`, "btn big")}</section>`;
  };
  function form(v, err){
    $app.innerHTML = `<section class="card narrow reg">${head}${steps(0)}
      <form id="rf" novalidate>
        <label for="rf-name">${adult ? "Your name" : "Student's name"}<input id="rf-name" required maxlength="40" autocomplete="${adult ? "given-name" : "off"}" value="${esc(v.name)}"></label>
        ${adult ? "" : `<p class="hint m0 reg-note">First name only. We never ask for age, school or address.</p>`}
        <div class="two">
          <label for="rf-email">${adult ? "Your email" : "Parent's email"}<input id="rf-email" type="email" required maxlength="120" autocomplete="email" value="${esc(v.email)}"></label>
          <label for="rf-phone">${adult ? "Your mobile" : "Parent's mobile"} <span class="opt">(optional)</span><input id="rf-phone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" placeholder="416 555 0100" value="${esc(v.phone)}"></label>
        </div>
        ${user ? "" : `<div class="two">
          <label for="rf-pass">Create a password<input id="rf-pass" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label>
          <label for="rf-pass2">Confirm password<input id="rf-pass2" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label>
        </div>`}
        <div class="facts">
          <div><strong>What ${BN} keeps</strong><span>${adult ? "Your" : "The student's"} name, the days and minutes of practice, and messages with ${esc(k.teacher_name)}.</span></div>
          <div><strong>Who can see it</strong><span>Only ${adult ? "you" : "your family"} and ${esc(k.teacher_name)}. Other students can't.</span></div>
        </div>
        <label class="check" for="rf-ok"><input id="rf-ok" type="checkbox" ${v.ok ? "checked" : ""}><span>${adult
          ? `I am 18 or older. I agree to the ${legalLink("student", "Adult Student Agreement")} and the ${legalLink("privacy", "Privacy Policy")}.`
          : `I am this child's parent or guardian. I agree to the ${legalLink("parent", "Parent Consent")} and the ${legalLink("privacy", "Privacy Policy")}, and to ${BN} keeping my child's name, practice and messages with the teacher.`}</span></label>
        <div class="row"><button class="btn" type="submit">Register and start</button>
          ${!adult && k.step === "consent" ? `<button class="btn ghost" type="button" id="rf-no">No, thank you</button>` : ""}</div>
        <div id="rf-out" role="status">${err ? `<div class="notice">${esc(err)}</div>` : ""}</div>
      </form></section>`;
    const out = document.getElementById("rf-out"), bad = (m, id) => { out.innerHTML = `<div class="notice">${esc(m)}</div>`; if (id) document.getElementById(id).focus(); };
    document.getElementById("rf").onsubmit = async e => {
      e.preventDefault();
      const nv = { name: val("rf-name").replace(/\s+/g, " "), email: val("rf-email"), phone: val("rf-phone"), ok: document.getElementById("rf-ok").checked };
      if (!nv.name) return bad(adult ? "Please type your name." : "Please type the student's name.", "rf-name");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nv.email)) return bad("Please check the email address.", "rf-email");
      if (emailTypo(nv.email)) return bad(emailTypo(nv.email), "rf-email");
      if (nv.phone && !/^\+?[0-9 ().-]{7,20}$/.test(nv.phone)) return bad("Please check the mobile number, or leave it empty.", "rf-phone");
      if (!nv.ok) return bad(adult ? "Please tick the box to agree." : "Please tick the box to give consent.", "rf-ok");
      const go2 = e.target.querySelector("button[type=submit]");
      if (user) { go2.disabled = true; return finish(nv); }
      // Not signed in yet: the same form creates the account, so there is one step, not two.
      const pass = document.getElementById("rf-pass").value;
      if (pass.length < 8) return bad("Please choose a password with at least 8 characters.", "rf-pass");
      if (document.getElementById("rf-pass2").value !== pass) return bad("The two passwords don't match. Please type them again.", "rf-pass2");
      go2.disabled = true; out.innerHTML = "";
      store.set(KEY, JSON.stringify(nv));
      const r = await sb.auth.signUp({ email: nv.email, password: pass, options: { emailRedirectTo: siteUrl("/register/" + token),
        data: { has_password: true, reg: { token, name: nv.name, email: nv.email, phone: nv.phone, agreed_at: new Date().toISOString() } } } });
      if (r.error) { go2.disabled = false; return bad(friendly(r.error)); }
      if (r.data?.session) return;   // signed in: the page finishes the registration by itself
      if (r.data?.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0) {
        // This email already has an account (a parent adding another child): the right password signs them in.
        const again = await sb.auth.signInWithPassword({ email: nv.email, password: pass });
        if (!again.error) return;
        go2.disabled = false;
        out.innerHTML = `<div class="notice">This email already has a ${BN} account. Type that account's password in both boxes, or <button class="link-btn" type="button" id="rf-have">sign in or reset the password</button>.</div>`;
        document.getElementById("rf-have").onclick = () => signInStep(nv, "password");
        return;
      }
      $app.innerHTML = `<section class="card narrow reg">${head}${steps(1)}
        <div class="notice ok"><strong>Almost done. Check your email.</strong><br>We sent a message to ${esc(nv.email)}. Tap the link in it once and ${adult ? "your" : esc(nv.name) + "'s"} practice page opens.</div>${resendBtn(nv.email, siteUrl("/register/" + token))}</section>`;
    };
    const no = document.getElementById("rf-no");
    if (no) no.onclick = async () => {
      if (!no.dataset.sure) { no.dataset.sure = "1"; no.textContent = "Tap again to say no"; return; }
      const { error } = await sb.rpc("answer_consent", { token, parent_name: "", agree: false });
      if (error) return bad(friendly(error));
      store.del(KEY); say(`Thanks for letting us know. ${esc(first)} won't be added to the class.`, true);
    };
  }
  function signInStep(v, startMode = "signup"){
    // The details travel with the new account too, so confirming from another browser (the Gmail app) still finishes the registration.
    const b = signInBlock("/register/" + token, startMode, { reg: { token, name: v.name, email: v.email, phone: v.phone } });
    $app.innerHTML = `<section class="card narrow reg">${head}${steps(1)}
      <p class="m0"><strong>Sign in</strong> to open ${adult ? "your" : esc(v.name) + "'s"} practice page.</p>
      ${b.html}
      <p class="hint m0">Details: ${[v.name, v.email, v.phone].filter(Boolean).map(esc).join(" · ")} <button class="link-btn" type="button" id="rf-edit">Change</button></p></section>`;
    b.wire();
    const em = document.getElementById("si-email"); if (em && !em.value) em.value = v.email;
    document.getElementById("rf-edit").onclick = () => form(v);
  }
  if (user && saved && saved.ok) { $app.innerHTML = `<section class="card narrow reg">${head}<p class="muted m0">Finishing your registration…</p></section>`; return finish(saved); }
  if (!user && saved && saved.ok) return linkError ? signInStep(saved, "password") : form(saved);
  form(saved || { name: first, email: user?.email || "", phone: "", ok: false });
}

/* ======================= SHARED BITS ======================= */
const store = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k, v){ try { localStorage.setItem(k, v); } catch(e){} }, del(k){ try { localStorage.removeItem(k); } catch(e){} } };
let poll = null;
const AV = ["#9a2a22","#b07a18","#6e0f0c","#8a5a2b","#4f6b3a","#7a3b5c","#2f5d6c","#c4651a"];
const avColor = n => AV[[...String(n).toLowerCase()].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
const avatar = (n, size = 44) => `<span class="avatar" style="background:${avColor(n)};width:${size}px;height:${size}px;font-size:${Math.round(size*.42)}px" aria-hidden="true">${esc(String(n).trim().charAt(0).toUpperCase())}</span>`;
const fmtMins = m => m >= 60 ? `${Math.floor(m/60)} h${m % 60 ? " " + (m % 60) + " min" : ""}` : `${m} min`;
const timeAgo = t => { const d = new Date(t), s = (Date.now() - d) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.floor(s/60) + " min ago"; if (s < 86400) return Math.floor(s/3600) + " h ago"; if (s < 7*86400) return d.toLocaleDateString(undefined,{weekday:"short"}); return d.toLocaleDateString(undefined,{day:"numeric",month:"short"}); };
const POST_KINDS = { homework: { label: "Homework", cls: "hw" }, class_note: { label: "Class notes", cls: "cn" }, post: { label: "Announcement", cls: "an" } };
/* Editing a post or chat message (stage 30). The save carries the version the screen showed (edited_at, or
   created_at if never edited); if someone else changed it meanwhile, the server refuses and we redraw. */
const EDIT_MINUTES = 15;
const editedTag = m => m.edited_at ? " · Edited" : "";
const canEditChat = m => m.sender_id === user?.id && Date.now() - new Date(m.created_at) < EDIT_MINUTES * 60000;
function editInPlace(p, m, after){
  if (!p || p.querySelector("form")) return;
  const old = p.innerHTML;
  p.innerHTML = `<form class="edit-form"><label class="sr" for="ed-${m.id}">Edit</label><textarea id="ed-${m.id}" rows="3" maxlength="2000" required></textarea>
    <div class="row"><button class="btn small" type="submit">Save</button><button class="btn small ghost" type="button" data-cancel>Cancel</button><span class="hint" role="status" data-eo></span></div></form>`;
  const f = p.querySelector("form"), ta = f.querySelector("textarea"), eo = f.querySelector("[data-eo]");
  ta.value = m.body; ta.focus();
  f.querySelector("[data-cancel]").onclick = () => { p.innerHTML = old; };
  f.onsubmit = async e => {
    e.preventDefault(); if (!ta.value.trim()) return; const b = f.querySelector("button"); b.disabled = true; eo.textContent = "";
    const { error } = await sb.rpc("edit_post", { msg: m.id, new_body: ta.value, seen: m.edited_at || m.created_at });
    b.disabled = false;
    if (error) { eo.textContent = friendly(error); if (/Someone else changed/.test(error.message || "")) setTimeout(after, 2500); return; }
    after();
  };
}
function bestStreak(done, classDay, days = 56){
  let best = 0, run = 0;
  for (let i = days; i >= 0; i--) { const d = addDays(today0(), -i); if (d.getDay() === classDay) continue; if (done.has(ymd(d))) { run++; best = Math.max(best, run); } else run = 0; }
  return best;
}
const tabsNav = (items, active, label) => `<nav class="tabs" aria-label="${label}">${items.map(([href, text, badge]) =>
  `<a href="${href}" data-link class="tab" ${href === active ? 'aria-current="page"' : ""}>${text}${badge ? `<span class="badge">${badge}</span>` : ""}</a>`).join("")}</nav>`;

/* Chat thread used by teachers and families */
async function chatThread(el, s, asTeacher, otherName){
  let shown = [];
  const draw = async () => {
    if (!el.isConnected) { clearInterval(poll); return; }
    const { data } = await sb.from("chat_messages").select("id,body,from_teacher,sender_id,created_at,edited_at,read_at").eq("student_id", s.id).eq("kind", "chat").order("created_at");
    if (el.querySelector(".chat-list .edit-form")) return;   // don't redraw while a message is being edited
    shown = data || [];
    const list = el.querySelector(".chat-list"), atEnd = !list || list.scrollTop + list.clientHeight >= list.scrollHeight - 30;
    const msgs = data || [];
    const html = msgs.length ? msgs.map(m => { const mine = m.from_teacher === asTeacher;
      return `<div class="bubble ${mine ? "me" : "them"}" data-mid="${m.id}"><p>${esc(m.body)}</p><span>${mine ? "You" : esc(otherName)} · ${timeAgo(m.created_at)}${editedTag(m)}${mine && m.read_at ? " · Seen" : ""}${asTeacher && canEditChat(m) ? ` <button class="link-btn" type="button" data-editmsg="${m.id}">Edit</button>` : ""}</span></div>`; }).join("")
      : `<div class="empty">No messages yet. Say hello!</div>`;
    if (list) { list.innerHTML = html; if (atEnd) list.scrollTop = list.scrollHeight;
      list.querySelectorAll("[data-editmsg]").forEach(b => b.onclick = () => { const m = shown.find(x => x.id === b.dataset.editmsg);
        if (!canEditChat(m)) { b.replaceWith(" · editing time is over"); return; }
        editInPlace(b.closest(".bubble").querySelector("p"), m, draw); }); }
    if (msgs.some(m => m.from_teacher !== asTeacher && !m.read_at)) await sb.rpc("mark_chat_read", { student: s.id, as_teacher: asTeacher });
  };
  el.innerHTML = `<div class="chat"><div class="chat-list" aria-live="polite">${LOADING}</div>
    <form class="chat-form"><label class="sr" for="cm-${s.id}">Message</label><textarea id="cm-${s.id}" rows="2" maxlength="2000" placeholder="Write a message…" required></textarea>
    <button class="btn" type="submit">Send</button></form><div class="out" role="status"></div></div>`;
  el.querySelector(".chat-form").onsubmit = async e => {
    e.preventDefault(); const ta = e.target.querySelector("textarea"), b = e.target.querySelector("button"); if (!ta.value.trim()) return; b.disabled = true;
    const { error } = await sb.rpc("send_chat", { student: s.id, body: ta.value, as_teacher: asTeacher });
    b.disabled = false;
    if (error) { el.querySelector(".out").innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    ta.value = ""; await draw(); const l = el.querySelector(".chat-list"); l.scrollTop = l.scrollHeight;
  };
  el.querySelector("textarea").onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.target.form.requestSubmit(); };
  await draw(); const l = el.querySelector(".chat-list"); l.scrollTop = l.scrollHeight;
  clearInterval(poll); poll = setInterval(() => { if (!document.hidden) draw(); }, 15000);
}

/* ======================= STUDENT DESK (the practice app) ======================= */
let wake = null;
async function keepAwake(){ try { wake = await navigator.wakeLock?.request("screen"); } catch(e){} }
function chime(){ try { const a = new (window.AudioContext||window.webkitAudioContext)(); [0,.25,.5].forEach((o,i)=>{ const g=a.createGain(), s=a.createOscillator(); s.frequency.value=[660,880,990][i]; s.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.2,a.currentTime+o); g.gain.exponentialRampToValueAtTime(.001,a.currentTime+o+.6); s.start(a.currentTime+o); s.stop(a.currentTime+o+.6); }); } catch(e){} }
function streak(done, classDay){
  let d = today0(), n = 0;
  if (!done.has(ymd(d))) d = addDays(d, -1);
  for (let i = 0; i < 90; i++) { if (d.getDay() === classDay) { d = addDays(d, -1); continue; } if (!done.has(ymd(d))) break; n++; d = addDays(d, -1); }
  return n;
}
function classOpenNow(k){
  const now = new Date(), [h,m] = k.start_time.split(":").map(Number), st = h*60+m, cur = now.getHours()*60+now.getMinutes();
  return now.getDay() === k.day_of_week && cur >= st - 10 && cur <= st + k.duration_min;
}
/* The next class, skipping days the teacher marked "Class cancelled" (cx = set of "YYYY-MM-DD"). off = the cancelled days skipped. */
function nextClassText(k, cx){
  const [h,m] = k.start_time.split(":").map(Number), now = new Date();
  let diff = (k.day_of_week - now.getDay() + 7) % 7;
  if (diff === 0 && now.getHours()*60 + now.getMinutes() > h*60 + m + k.duration_min) diff = 7;
  const off = [];
  while (cx && cx.has(ymd(addDays(today0(), diff))) && off.length < 10) { off.push(addDays(today0(), diff)); diff += 7; }
  const text = (diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : shortDate(addDays(today0(), diff))) + ", " + fmtTime(k.start_time);
  return cx ? { text, off } : text;
}
const FLAME = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/></svg>`;

/* A running practice timer stays alive while the student moves between Practice, Homework & notes and Chat.
   It still pauses when they leave Gurushishya (another app, tab or window) or go to a page outside /practice. */
let liveTK = null, liveInt = null;
const tGet = TK => { try { const t = JSON.parse(store.get(TK) || "null"); return t && typeof t === "object" ? t : null; } catch (e) { return null; } };
const tSecs = t => !t ? 0 : Math.floor((t.acc + (t.start ? Date.now() - t.start : 0)) / 1000);
function livePause(TK){ const t = tGet(TK); if (t && t.start) { t.acc += Date.now() - t.start; t.start = null; t.paused = true; store.set(TK, JSON.stringify(t)); try { wake?.release(); } catch (e) {} } }
function liveTimer(TK){
  liveTK = TK; clearInterval(liveInt);
  liveInt = setInterval(() => {
    const t = tGet(TK); if (!t || !t.start) { clearInterval(liveInt); return; }
    if (!/^\/practice(\/|$)/.test(location.pathname)) { livePause(TK); clearInterval(liveInt); return; }
    t.beat = Date.now(); store.set(TK, JSON.stringify(t));
  }, 1000);
}
const liveAway = () => { if (liveTK && !document.getElementById("clock")) { livePause(liveTK); const c = document.getElementById("t-chip"); if (c) c.dispatchEvent(new Event("repaint")); } };
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") liveAway(); });
addEventListener("blur", liveAway); addEventListener("pagehide", liveAway);
/* The small timer strip shown on the notes and chat tabs */
function timerChip(pane, TK){
  let t = tGet(TK); if (!t) return;
  if (t.start && Date.now() - (t.beat || t.start) > 5000) { t.acc += Math.max(0, (t.beat || t.start) - t.start); t.start = null; t.paused = true; store.set(TK, JSON.stringify(t)); }
  const el = document.createElement("div"); el.id = "t-chip"; el.className = "t-chip"; el.setAttribute("role", "status"); pane.before(el);
  const paint = () => { t = tGet(TK); if (!t) { el.remove(); return; }
    el.classList.toggle("paused", !t.start);
    el.innerHTML = `<span class="t-dot" aria-hidden="true"></span><span>${t.start ? "Practising" : "Timer paused"} · <strong>${mmss(tSecs(t))}</strong></span>${link("/practice", t.start ? "Back to timer" : "Resume on timer", "btn tiny")}`; };
  el.addEventListener("repaint", paint);
  if (t.start) { liveTimer(TK); keepAwake(); }
  const iv = setInterval(() => { if (!el.isConnected) { clearInterval(iv); return; } paint(); }, 1000); paint();
}

/* "Who's practising?" — one card per child (or adult) on this account, with each of their classes this week */
async function whoPicker(people, enrols, ses){
  document.title = "Who's practising? · " + BN + "";
  const ids = enrols.map(r => r.id), t0 = today0(), tk = ymd(t0);
  const { data: logs } = await sb.from("practice_logs").select("student_id,day,minutes").in("student_id", ids).gte("day", ymd(addDays(t0, -8)));
  const L = logs || [];
  const weekOf = e => { const k = e.classes, ws = weekStartFor(k.day_of_week), mine = L.filter(l => l.student_id === e.id);
    const daysSince = Array.from({ length: 6 }, (_, i) => ymd(addDays(ws, i + 1))).filter(d => d <= tk);
    return { n: daysSince.filter(d => mine.some(l => l.day === d)).length, m: mine.filter(l => l.day >= ymd(ws)).reduce((a, l) => a + (l.minutes || 0), 0), today: mine.some(l => l.day === tk), classDay: t0.getDay() === k.day_of_week }; };
  $app.innerHTML = `
    <section class="who-head">${MARK}
      <div><span class="eyebrow">Practice</span><h1 class="page-h">Who's practising?</h1><p class="muted m0">Tap your name to start. Handing the phone to a child? Tap their name, then <strong>Kid mode</strong>.</p></div></section>
    <div class="who-grid">${people.map(p => `<button type="button" class="who-card" data-who="${esc(p.key)}">${avatar(p.name, 72)}<strong>${esc(p.name)}</strong>
        <span class="who-cls">${p.enrols.map(e => { const w = weekOf(e); return `<span>${esc(e.classes.name)} · ${w.today ? "✓ done today" : w.classDay ? "class today" : "not yet today"}</span>`; }).join("")}</span></button>`).join("")}</div>
    <section class="card"><h2>This week, for parents</h2>
      <div class="scroll"><table class="fam"><thead><tr><th>Who</th><th>Class</th><th>Days</th><th>Minutes</th><th>Today</th></tr></thead><tbody>
      ${people.map(p => p.enrols.map((e, i) => { const w = weekOf(e), g = e.classes.groups || {};
        return `<tr>${i === 0 ? `<th scope="row" rowspan="${p.enrols.length}">${esc(p.name)}</th>` : ""}<td>${esc(e.classes.name)}<br><span class="hint">${esc(g.teacher_name || "")}</span></td><td class="num">${w.n} of 6</td><td class="num">${fmtMins(w.m)}</td><td>${w.today ? `<span class="pill ok">Done</span>` : w.classDay ? `<span class="pill grey">Class</span>` : `<span class="pill wait">Not yet</span>`}</td></tr>`; }).join("")).join("")}
      </tbody></table></div>
      <p class="hint m0">Each child's homework, notes and chat with their teacher are inside their own page.</p></section>`;
  $app.querySelectorAll("[data-who]").forEach(b => b.onclick = () => {
    const p = people.find(x => x.key === b.dataset.who), last = p.enrols.find(e => e.id === store.get("riyaz.enrol"));
    store.set("riyaz.enrol", (last || p.enrols[0]).id); ses.set("gs.who", p.key); go("/practice");
  });
}

/* Record a short piece of practice and send it to the teacher. Audio only. */
async function recordCard(box, cur, k, g, person, kidMode){
  const max = k.rec_max_sec || 30, child = !cur.is_adult;
  const draw = async () => {
    if (!cur.rec_ok_at) {
      box.innerHTML = kidMode ? `<h2>Record your practice</h2><p class="muted m0">Ask your parent to switch on recordings first.</p>`
        : `<h2>Record your practice</h2>
        <p class="m0">${esc(g.teacher_name)} can listen to short recordings of ${child ? esc(cur.first_name) + "'s" : "your"} practice (up to ${secs(max)}).</p>
        <p class="hint m0">Audio only. Kept for ${REC_KEEP_DAYS} days. Only ${child ? "you, the teacher" : "you, your teacher"} and ${BN}'s lead administrator can hear them, and you can delete them any time. See the ${legalLink("privacy", "Privacy Policy")}.</p>
        <label class="check"><input type="checkbox" id="rec-agree"><span>${child ? `I am ${esc(cur.first_name)}'s parent or guardian and I allow voice recordings of ${esc(cur.first_name)}'s practice.` : "I allow recordings of my practice."}</span></label>
        <div class="row"><button class="btn" type="button" id="rec-allow" disabled>Allow recordings</button><span class="hint" id="rec-msg" role="status"></span></div>`;
      const a = box.querySelector("#rec-agree"), b = box.querySelector("#rec-allow");
      if (a) { a.onchange = () => b.disabled = !a.checked;
        b.onclick = async () => { b.disabled = true; const { data, error } = await sb.rpc("set_recording_ok", { student: cur.id, allow: true });
          if (error) { b.disabled = false; box.querySelector("#rec-msg").textContent = friendly(error); return; }
          cur.rec_ok_at = data || new Date().toISOString(); draw(); }; }
      return;
    }
    let { data: list } = await sb.from("recordings").select("id,path,seconds,created_at,heard_at").eq("student_id", cur.id).order("created_at", { ascending: false }).limit(20);
    list = await dropOldRecordings(list || []);
    const today = list.filter(r => Date.now() - new Date(r.created_at) < 864e5).length, left = Math.max(0, REC_PER_DAY - today);
    const can = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    box.innerHTML = `<div class="row between"><h2>Record your practice</h2><span class="hint">Up to ${secs(max)}</span></div>
      ${!can ? `<p class="notice m0">Recording doesn't work in this browser. Please open ${BN} in Chrome, or update your phone.</p>`
        : left ? `<p class="hint m0">Record only your practice. Anyone talking nearby will be heard too.</p>
          <div class="rec-ctl"><button class="btn rec-btn" type="button" id="rec-go">${ICO.mic || "●"}<span>Record</span></button>
            <span class="rec-time" id="rec-time" aria-live="polite"></span></div>
          <div id="rec-take" hidden></div>`
        : `<p class="hint m0">You've sent ${REC_PER_DAY} recordings today. You can record again tomorrow.</p>`}
      <div id="rec-msg" role="status"></div>
      ${list.length ? `<h3 class="rec-h">Sent to ${esc(g.teacher_name)}</h3><ul class="rec-list">${list.map(r => `<li>
          <span>${new Date(r.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · ${secs(r.seconds)}</span>
          ${r.heard_at ? `<span class="pill ok">Heard</span>` : `<span class="pill grey">Not heard yet</span>`}
          <button class="btn tiny ghost" type="button" data-play="${r.id}">Play</button>
          ${kidMode ? "" : `<button class="btn tiny ghost" type="button" data-rdel="${r.id}">Delete</button>`}</li>`).join("")}</ul>` : ""}
      ${kidMode ? "" : `<p class="hint m0"><button class="link-btn" type="button" id="rec-off">Stop allowing recordings</button></p>`}`;
    const msg = box.querySelector("#rec-msg");
    box.querySelectorAll("[data-play]").forEach(b => b.onclick = async () => {
      const r = list.find(x => x.id === b.dataset.play), u = await recUrl(r.path);
      if (!u) { msg.textContent = "Couldn't open that recording."; return; }
      const au = document.createElement("audio"); au.controls = true; au.src = u; au.className = "rec-audio"; b.replaceWith(au); au.play().catch(() => {});
    });
    box.querySelectorAll("[data-rdel]").forEach(b => b.onclick = async () => {
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again"; return; }
      const r = list.find(x => x.id === b.dataset.rdel); b.disabled = true;
      await sb.storage.from("recordings").remove([r.path]); await sb.from("recordings").delete().eq("id", r.id); draw();
    });
    const off = box.querySelector("#rec-off");
    if (off) off.onclick = async () => {
      if (!off.dataset.sure) { off.dataset.sure = "1"; off.textContent = "Tap again to stop (sent recordings stay until you delete them)"; return; }
      await sb.rpc("set_recording_ok", { student: cur.id, allow: false }); cur.rec_ok_at = null; draw();
    };
    const go = box.querySelector("#rec-go"); if (!go) return;
    const timeEl = box.querySelector("#rec-time"), take = box.querySelector("#rec-take");
    let mr = null, stream = null, chunks = [], t0 = 0, iv = null, stopAt = null, blob = null, took = 0;
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
    const stop = () => { if (mr && mr.state !== "inactive") mr.stop(); };
    go.onclick = async () => {
      if (mr && mr.state === "recording") return stop();
      msg.textContent = ""; take.hidden = true; take.innerHTML = "";
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (e) { msg.innerHTML = `<p class="notice m0">${BN} needs your permission to use the microphone. Allow it in the browser and try again.</p>`; return; }
      chunks = []; mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48000 } : undefined);
      mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = () => {
        clearInterval(iv); clearTimeout(stopAt); stream.getTracks().forEach(t => t.stop());
        took = Math.max(1, Math.min(max, Math.round((Date.now() - t0) / 1000)));
        blob = new Blob(chunks, { type: (mr.mimeType || type || "audio/webm").split(";")[0] });
        go.classList.remove("on"); go.querySelector("span").textContent = "Record again"; timeEl.textContent = "";
        take.hidden = false;
        take.innerHTML = `<audio controls src="${URL.createObjectURL(blob)}" class="rec-audio"></audio>
          <div class="row"><button class="btn" type="button" id="rec-send">Send to ${esc(g.teacher_name)}</button><button class="btn ghost small" type="button" id="rec-drop">Delete</button><span class="hint">${secs(took)}</span></div>`;
        take.querySelector("#rec-drop").onclick = () => { blob = null; take.hidden = true; take.innerHTML = ""; go.querySelector("span").textContent = "Record"; };
        take.querySelector("#rec-send").onclick = async e => {
          const b = e.currentTarget; b.disabled = true; b.textContent = "Sending…";
          const mime = blob.type || "audio/webm", ext = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
          const path = `${cur.id}/${crypto.randomUUID()}.${ext}`;
          const up = await sb.storage.from("recordings").upload(path, blob, { contentType: mime });
          if (up.error) { b.disabled = false; b.textContent = "Try again"; msg.innerHTML = `<p class="notice m0">${esc(friendly(up.error))}</p>`; return; }
          const r = await sb.from("recordings").insert({ student_id: cur.id, class_id: k.id, path, seconds: took, mime });
          if (r.error) { await sb.storage.from("recordings").remove([path]); b.disabled = false; b.textContent = "Try again"; msg.innerHTML = `<p class="notice m0">${esc(friendly(r.error))}</p>`; return; }
          draw().then(() => { const m = box.querySelector("#rec-msg"); if (m) m.innerHTML = `<p class="notice ok m0">Sent. ${esc(g.teacher_name)} can listen to it now.</p>`; });
        };
      };
      mr.start(); t0 = Date.now(); go.classList.add("on"); go.querySelector("span").textContent = "Stop";
      iv = setInterval(() => { const n = Math.floor((Date.now() - t0) / 1000); timeEl.textContent = `${secs(n)} of ${secs(max)}`; }, 250);
      stopAt = setTimeout(stop, max * 1000);
    };
  };
  draw();
}

async function viewDesk(tab = ""){
  if (!onRoot()) { location.href = siteUrl("/practice"); return; }
  if (!user) return go("/signin?next=/practice");
  $app.innerHTML = LOADING;
  const { data: rows, error } = await sb.from("students")
    .select("id,first_name,is_adult,class_id,rec_ok_at,classes(id,name,kind,on_date,end_date,place,day_of_week,start_time,duration_min,rec_max_sec,archived_at,groups(name,teacher_name,features))")
    .eq("guardian_id", user.id).eq("status", "active").order("created_at");
  if (error) { $app.innerHTML = `<p class="notice">${esc(friendly(error))}</p>`; return; }
  const enrols = (rows || []).filter(r => r.classes && r.classes.kind !== "workshop" && !r.classes.archived_at);
  const ended = (rows || []).filter(r => r.classes && r.classes.archived_at);   // archived by the school (stage 41)
  const endedCard = ended.length ? `<section class="card" data-kid-hide><h2>Ended classes</h2><ul class="req-list">${ended.map(r => `<li><strong>${esc(r.classes.name)}</strong> · ${esc(r.is_adult ? "You" : r.first_name)} <span class="hint">at ${esc(r.classes.groups?.name || "")} has ended. The practice record is kept.</span></li>`).join("")}</ul></section>` : "";
  const todayY = ymd(today0()), wsMine = (rows || []).filter(r => r.classes && r.classes.kind === "workshop" && (r.classes.end_date || r.classes.on_date) >= todayY)
    .sort((a, b) => a.classes.on_date.localeCompare(b.classes.on_date));
  const wsCard = wsMine.length ? `<section class="card ws-mine" data-kid-hide><h2>Your workshops</h2><ul class="req-list">${wsMine.map(r => `<li><strong>${esc(r.classes.name)}</strong> · ${esc(r.is_adult ? "You" : r.first_name)}
      <span class="hint sl-sub">${wsWhen(r.classes)}${r.classes.place ? " · " + esc(r.classes.place) : ""} · ${esc(r.classes.groups?.name || "")}</span></li>`).join("")}</ul></section>` : "";
  const [{ data: pend }, { data: reqs }] = await Promise.all([sb.rpc("my_pending_children"),
    sb.from("students").select("id,first_name,is_adult,classes(name,groups(name))").eq("guardian_id", user.id).eq("status", "requested").order("created_at")]);
  const waitingCard = (reqs || []).length ? `<section class="card req-wait" data-kid-hide><h2>Waiting for the teacher</h2>
    <ul class="req-list">${reqs.map(r => `<li><strong>${esc(r.is_adult ? "You" : r.first_name)}</strong> · ${esc(r.classes?.name || "")} at ${esc(r.classes?.groups?.name || "")}</li>`).join("")}</ul>
    <p class="hint m0">The teacher will approve your request. Then the class shows up here.</p></section>` : "";
  const approvals = (pend || []).length ? `<section class="card appr" data-kid-hide><h2>Approval needed</h2>
    ${pend.map(c => `<div class="appr-row"><p class="m0"><strong>${esc(c.group_name)}</strong> wants to add <strong>${esc(c.first_name)}</strong> to <strong>${esc(c.class_name)}</strong> with ${esc(c.teacher_name)} (${DAYS[c.day_of_week]}s at ${fmtTime(c.start_time)}).</p>
      <p class="hint m0">By approving, you confirm you are ${esc(c.first_name)}'s parent or guardian and agree to the ${legalLink("parent", "Parent Consent")}.</p>
      <div class="row"><button class="btn" type="button" data-appr="${c.id}">Approve</button><span class="hint" role="status"></span></div></div>`).join("")}</section>` : "";
  const wireApprovals = () => document.querySelectorAll("[data-appr]").forEach(b => b.onclick = async () => {
    b.disabled = true; const out = b.nextElementSibling;
    const { error } = await sb.rpc("approve_child", { student: b.dataset.appr });
    if (error) { b.disabled = false; out.textContent = friendly(error); return; }
    roles.family = true; roles.kids = true; roles.pending = Math.max(0, (roles.pending || 1) - 1); viewDesk(tab);
  });
  if (!enrols.length) { $app.innerHTML = `${approvals}${waitingCard}${wsCard}${endedCard}<section class="card narrow"><h1 class="page-h">No classes yet</h1>
    <p class="muted m0">${pend && pend.length ? "Approve the request above to start." : (reqs || []).length ? "Your class will open here once the teacher approves." : "Open your teacher's link, or enter the class code."}</p>
    ${link("/join", "Enter a class code", "btn")}</section>`; wireApprovals(); return; }
  // One profile per first name; each profile can have several classes
  const people = [];
  enrols.forEach(r => { const key = r.first_name.trim().toLowerCase(); let p = people.find(x => x.key === key); if (!p) people.push(p = { key, name: r.first_name.trim(), enrols: [] }); p.enrols.push(r); });
  // Families with more than one child: "Who's practising?" first, so a parent can hand the phone to a child.
  const ses = { get: k2 => { try { return sessionStorage.getItem(k2); } catch (e) { return null; } }, set: (k2, v) => { try { sessionStorage.setItem(k2, v); } catch (e) {} } };
  const kid = KM?.active() ? people.find(p => p.key === KM.who().key) || null : null;
  if (!kid && people.length > 1 && (tab === "who" || (tab === "" && !ses.get("gs.who")))) return whoPicker(people, enrols, ses);
  if (tab === "who" || (kid && tab === "chat")) tab = "";
  let cur = enrols.find(r => r.id === store.get("riyaz.enrol")) || enrols[0];
  if (kid && !kid.enrols.includes(cur)) cur = kid.enrols[0];
  const person = people.find(p => p.enrols.includes(cur));
  store.set("riyaz.enrol", cur.id);
  const k = cur.classes, g = k.groups || {};
  const ids = enrols.map(r => r.id);
  const [logsR, taskR, linkR, postsR, unreadR] = await Promise.all([
    sb.from("practice_logs").select("student_id,day,minutes,sessions").in("student_id", ids).gte("day", ymd(addDays(today0(), -70))),
    sb.from("practice_tasks").select("*").eq("class_id", k.id).lte("week_start", ymd(today0())).order("week_start", { ascending: false }).limit(1),
    sb.from("class_links").select("meeting_url").eq("class_id", k.id),
    sb.from("chat_messages").select("id,kind,body,created_at,edited_at").eq("class_id", k.id).is("student_id", null).order("created_at", { ascending: false }).limit(50),
    sb.from("chat_messages").select("id", { count: "exact", head: true }).eq("student_id", cur.id).eq("from_teacher", true).is("read_at", null)
  ]);
  const logs = logsR.data || [], task = (taskR.data || [])[0], url = (linkR.data || [])[0]?.meeting_url, posts = postsR.data || [];
  const myLogs = logs.filter(l => l.student_id === cur.id), done = new Set(myLogs.map(l => l.day));
  const personLogs = logs.filter(l => person.enrols.some(e => e.id === l.student_id));
  const monthKey = ymd(today0()).slice(0, 7), monthMins = personLogs.filter(l => l.day.startsWith(monthKey)).reduce((a, l) => a + (l.minutes || 0), 0);
  const st = streak(done, k.day_of_week);
  const seenKey = "riyaz.seen." + cur.id, seen = store.get(seenKey) || "";
  const newPosts = posts.filter(p => p.created_at > seen).length, unread = unreadR.count || 0;

  $app.innerHTML = `${approvals}${waitingCard}${wsCard}${endedCard}
    <section class="me-head">
      <div class="row" style="gap:12px;flex-wrap:nowrap">${avatar(person.name, 56)}
        <div style="min-width:0"><h1 class="page-h">${esc(person.name)}</h1>
          <span class="muted">${st ? `${st}-day streak · ` : ""}${fmtMins(monthMins)} this month</span></div></div>
      <div class="row who-switch" data-kid-hide>${people.length > 1 ? `<span class="hint">Not ${esc(person.name)}?</span>${link("/practice/who", "Switch person", "btn small ghost")}` : ""}${link("/join", "Join another class", "btn small ghost")}
        ${KM && feat(g, "kidmode") ? `<button class="btn small" type="button" id="kid-go">${ICO.lock}<span>Kid mode</span></button>` : ""}</div>
    </section>
    ${person.enrols.length > 1 ? `<div class="chips" role="group" aria-label="Choose a class">${person.enrols.map(e => `<button type="button" class="chip" data-enrol="${e.id}" aria-pressed="${e === cur}">${esc(e.classes.name)}</button>`).join("")}</div>` : ""}
    <p class="muted m0 cls-line"><strong>${esc(k.name)}</strong> · ${esc(g.name)} with ${esc(g.teacher_name)}</p>
    ${tabsNav([["/practice", "Practice"], ["/practice/notes", "Homework & notes", newPosts]].concat(kid || !feat(g, "chat") ? [] : [["/practice/chat", "Chat", unread]]), "/practice" + (tab ? "/" + tab : ""), "Student menu")}
    <div id="pane"></div>`;
  $app.querySelectorAll("[data-person]").forEach(b => b.onclick = () => { const p = people.find(x => x.key === b.dataset.person); store.set("riyaz.enrol", p.enrols[0].id); viewDesk(tab); });
  $app.querySelectorAll("[data-enrol]").forEach(b => b.onclick = () => { store.set("riyaz.enrol", b.dataset.enrol); viewDesk(tab); });
  const kg = document.getElementById("kid-go"); if (kg) kg.onclick = () => KM.start({ name: person.name, key: person.key });
  const pane = document.getElementById("pane");
  const TKc = "riyaz.timer." + cur.id;
  if (liveTK && liveTK !== TKc) livePause(liveTK);          // switched class or person: the other timer pauses
  if (tab) timerChip(pane, TKc);

  const pfiles = feat(g, "files") && (tab === "notes" || !tab) ? await postFiles(posts.slice(0, tab === "notes" ? 50 : 10).map(p => p.id)) : {};
  if (tab === "notes") {
    pane.innerHTML = `<div class="stack" style="gap:12px">${posts.length ? posts.map(p => `<article class="post ${POST_KINDS[p.kind].cls}${p.created_at > seen ? " new" : ""}">
          <div class="row between"><span class="pill ${POST_KINDS[p.kind].cls}">${POST_KINDS[p.kind].label}</span><span class="hint">${timeAgo(p.created_at)}${editedTag(p)}${p.created_at > seen ? " · New" : ""}</span></div>
          <p>${esc(p.body)}</p>${filesHtml(pfiles[p.id])}</article>`).join("") : `<div class="empty">Nothing here yet. Your teacher's homework and class notes will appear here.</div>`}</div>`;
    if (posts[0]) store.set(seenKey, posts[0].created_at);
    return;
  }
  if (tab === "chat") {
    pane.innerHTML = `<div class="card"><h2>Chat with ${esc(g.teacher_name)}</h2><div id="thread"></div></div>`;
    return chatThread(document.getElementById("thread"), cur, false, g.teacher_name);
  }

  // ---- Practice tab: Start / Stop ----
  const goal = task?.minutes || 10, TK = "riyaz.timer." + cur.id, ws = weekStartFor(k.day_of_week), t0 = today0();
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const minsOn = key => myLogs.filter(l => l.day === key).reduce((a, l) => a + (l.minutes || 0), 0);
  const todayLog = myLogs.find(l => l.day === ymd(t0));
  const weekDays = days.slice(1).filter(d => done.has(ymd(d))).length, weekMins = days.reduce((a, d) => a + minsOn(ymd(d)), 0);
  const latestHw = posts.find(p => p.kind === "homework");
  const cxR = await sb.from("class_cancellations").select("day").eq("class_id", k.id).gte("day", ymd(t0));
  const nx = nextClassText(k, new Set((cxR.data || []).map(r => r.day)));
  const offNote = nx.off.length ? `<p class="m0 cx-note"><strong>Class cancelled:</strong> ${nx.off.map(d => esc(d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }))).join(", ")}</p>` : "";
  const openNow = url && classOpenNow(k) && !nx.off.some(d => ymd(d) === ymd(t0));
  const classCard = `<section class="card class-card">${offNote}${openNow ? `<a class="btn big teal" data-kid-allow href="${esc(url)}" target="_blank" rel="noopener">Join online class now</a>`
      : `<p class="m0"><strong>Next class:</strong> ${nx.text}${url ? `<br><span class="hint">The green Join button appears here 10 minutes before class.</span>` : ""}</p>`}</section>`;
  pane.innerHTML = `${url || nx.off.length ? classCard : ""}
    <section class="practice">
      <span class="eyebrow light">This week's practice · goal ${goal} min a day</span>
      <p class="task-title">${task ? esc(task.title) : "Practise what you learned in class."}</p>
      ${task?.demo_url ? `<a class="demo" data-kid-hide href="${esc(task.demo_url)}" target="_blank" rel="noopener">Watch the demo</a>` : ""}
      <div class="ring-wrap">
        <svg class="ring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="ring-bg"/><circle cx="60" cy="60" r="52" class="ring-fg" id="ring" stroke-dasharray="326.7" stroke-dashoffset="326.7" transform="rotate(-90 60 60)"/></svg>
        <div class="ring-text"><span class="clock" id="clock">0:00</span><span class="hint light" id="goal-txt">of ${goal} min</span></div>
      </div>
      <div class="row center"><button class="btn big start" type="button" id="go">Start</button><button class="btn ghost light small" type="button" id="cancel" hidden>Cancel</button></div>
      ${feat(g, "recordings") ? `<div class="row center"><button class="btn ghost light small rec-quick" type="button" id="go-rec">${ICO.mic || ""}<span>Record</span></button></div>` : ""}
      <div id="p-out" role="status"></div>
    </section>
    <section class="card">
      <div class="row between"><h2>This week</h2><span class="count">${weekDays} of 6 days · ${fmtMins(weekMins)}</span></div>
      <div class="week">${days.map((d, i) => { const key = ymd(d), on = done.has(key), m = minsOn(key);
        if (i === 0) return `<div class="day class"><span>${SHORT[d.getDay()]}</span><b>${d.getDate()}</b><small>Class</small></div>`;
        return `<div class="day${on ? " done" : ""}${+d === +t0 ? " today" : ""}${d > t0 ? " later" : ""}" role="img" aria-label="${DAYS[d.getDay()]} ${d.getDate()}${on ? `, practised ${m} minutes` : ""}"><span>${SHORT[d.getDay()]}</span><b>${d.getDate()}</b><small>${on ? (m ? m + "m" : "✓") : ""}</small></div>`; }).join("")}</div>
      <p class="hint m0">${todayLog ? `Today: ${fmtMins(todayLog.minutes || 0)}${todayLog.sessions > 1 ? ` in ${todayLog.sessions} sessions` : ""}.` : "Not practised yet today."}</p>
    </section>
    ${feat(g, "recordings") ? `<section class="card rec-card" id="rec"></section>` : ""}
    ${cur.is_adult && !kid && feat(g, "buddies") ? `<section class="card" id="buddies" data-kid-hide hidden></section>` : ""}
    ${latestHw ? `<section class="card"><div class="row between"><h2>Latest homework</h2>${link("/practice/notes", "All notes", "btn small ghost")}</div><p class="m0" style="white-space:pre-line">${esc(latestHw.body)}</p>${filesHtml(pfiles[latestHw.id])}</section>` : ""}
    ${url ? "" : classCard}`;

  if (document.getElementById("buddies")) buddyCard(document.getElementById("buddies"), cur, g);
  if (document.getElementById("rec")) recordCard(document.getElementById("rec"), cur, k, g, person, !!kid);
  // Record button on the timer: uses the same recorder (and the same parent permission) as the "Record your practice" card.
  const goRec = document.getElementById("go-rec"), recBox = document.getElementById("rec");
  if (goRec && recBox) {
    const lab = goRec.querySelector("span");
    new MutationObserver(() => {
      const rg = recBox.querySelector("#rec-go"), on = !!(rg && rg.classList.contains("on"));
      goRec.classList.toggle("on", on); lab.textContent = on ? "Stop recording" : "Record";
      const take = recBox.querySelector("#rec-take");
      if (!on && take && !take.hidden && !take.dataset.shown) { take.dataset.shown = "1"; recBox.scrollIntoView({ behavior: "smooth", block: "center" }); }
    }).observe(recBox, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden"] });
    goRec.onclick = () => {
      const rg = recBox.querySelector("#rec-go");
      if (!rg) { recBox.scrollIntoView({ behavior: "smooth", block: "center" }); recBox.classList.remove("flash"); void recBox.offsetWidth; recBox.classList.add("flash"); return; }
      window.__recAt = Date.now();          // the microphone prompt must not pause the practice timer
      rg.click();
    };
  }
  wireApprovals();
  const out = document.getElementById("p-out"), goBtn = document.getElementById("go"), cancel = document.getElementById("cancel");
  const ring = document.getElementById("ring"), clock = document.getElementById("clock"), goalTxt = document.getElementById("goal-txt");
  // The timer only counts while this screen is open and in front. Leaving it (another app, tab or window,
  // or the screen turning off) pauses it; the student taps Resume when they're back.
  // Saved as { acc: ms counted so far, start: when the current stretch began (null = paused), beat: last tick }.
  let tick = null, chimed = false;
  const read = () => { const raw = store.get(TK); if (!raw) return null;
    if (/^\d+$/.test(raw)) return { acc: 0, start: null, beat: 0, paused: true, acc0: Date.now() - +raw };   // older format
    try { return JSON.parse(raw); } catch (e) { return null; } };
  const write = t => t ? store.set(TK, JSON.stringify(t)) : store.del(TK);
  const elapsed = t => !t ? 0 : t.acc + (t.start ? Date.now() - t.start : 0);
  let T = read();
  if (T && T.acc0 != null) { T = { acc: 0, start: null, beat: 0, paused: true }; write(T); }          // can't tell how long an old timer really ran
  if (T && T.start && Date.now() - (T.beat || T.start) > 5000) { T.acc += Math.max(0, (T.beat || T.start) - T.start); T.start = null; T.paused = true; write(T); }  // the page was closed while running
  const pause = () => {
    if (!T || !T.start) return;
    T.acc += Date.now() - T.start; T.start = null; T.paused = true; write(T); clearInterval(tick);
    try { wake?.release(); } catch (e) {}
    paint();
  };
  const resume = () => { T.start = Date.now(); T.beat = T.start; T.paused = false; write(T); out.innerHTML = ""; keepAwake(); run(); liveTimer(TK); };
  const paint = () => {
    const secs = Math.floor(elapsed(T) / 1000), running = !!(T && T.start), paused = !!(T && !T.start);
    clock.textContent = mmss(secs);
    ring.setAttribute("stroke-dashoffset", String(326.7 * (1 - Math.min(1, secs / (goal * 60)))));
    ring.classList.toggle("paused", paused);
    goalTxt.textContent = paused ? "Paused" : `of ${goal} min`;
    if (running && !chimed && secs >= goal * 60) { chimed = true; chime(); out.innerHTML = `<div class="notice ok">Goal reached! Keep going or press Stop to save.</div>`; }
    if (paused && !out.innerHTML) out.innerHTML = `<div class="notice">Paused. The timer runs while ${BN} is open on your practice or notes. Tap <strong>Resume</strong> to carry on, or <strong>Save</strong> to keep the time so far.</div>`;
    goBtn.textContent = running ? "Stop" : paused ? "Resume" : "Start";
    goBtn.classList.toggle("stop", running);
    cancel.hidden = !T; save.hidden = !paused;
  };
  const save = document.createElement("button"); save.type = "button"; save.className = "btn ghost light small"; save.textContent = "Save"; save.hidden = true;
  cancel.before(save);
  const run = () => { clearInterval(tick); tick = setInterval(() => {
      if (!clock.isConnected) { clearInterval(tick); return; }
      if (T && T.start) { T.beat = Date.now(); write(T); }
      paint(); }, 1000); paint(); };
  const finish = async () => {
    const mins = Math.min(300, Math.round(elapsed(T) / 60000));
    if (mins < 1) { out.innerHTML = `<div class="notice">Practise for at least a minute to save it. Keep going, or press Cancel.</div>`; return; }
    goBtn.disabled = save.disabled = true;
    const { error } = await sb.rpc("add_practice", { student: cur.id, mins, on_day: ymd(today0()) });
    goBtn.disabled = save.disabled = false;
    if (error) { out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    T = null; write(null); clearInterval(tick); try { wake?.release(); } catch (e) {}
    viewDesk(""); setTimeout(() => { const o = document.getElementById("p-out"); if (o) o.innerHTML = `<div class="notice ok">Saved ${fmtMins(mins)}. Well done, ${esc(person.name)}! ${esc(g.teacher_name)} will see it.</div>`; }, 400);
  };
  goBtn.onclick = () => {
    if (!T) { T = { acc: 0, start: Date.now(), beat: Date.now(), paused: false }; write(T); chimed = false; out.innerHTML = ""; keepAwake(); run(); liveTimer(TK); return; }
    if (!T.start) return resume();
    pause(); out.innerHTML = ""; finish();
  };
  save.onclick = () => finish();
  cancel.onclick = () => { if (!cancel.dataset.sure) { cancel.dataset.sure = "1"; cancel.textContent = "Tap again to cancel"; return; }
    T = null; write(null); clearInterval(tick); out.innerHTML = ""; cancel.dataset.sure = ""; cancel.textContent = "Cancel"; try { wake?.release(); } catch (e) {} paint(); };
  // Leaving the screen pauses the timer
  const away = () => { if (Date.now() - (window.__recAt || 0) < 8000 && document.visibilityState === "visible") return;   // microphone prompt, not leaving
    if (!clock.isConnected) { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("blur", away); window.removeEventListener("pagehide", away); return; } pause(); };
  const onVis = () => { if (document.visibilityState === "hidden") away(); };
  document.addEventListener("visibilitychange", onVis); window.addEventListener("blur", away); window.addEventListener("pagehide", away);
  if (T && T.start) { keepAwake(); liveTimer(TK); run(); } else paint();   // still running: came back from notes or chat
  // Practice is recorded only with the Start and Stop timer: no ticking days or adding minutes by hand.
}

/* ======================= TEACHER PORTAL ======================= */
const STATUS = {
  waiting_consent: { label: "Waiting to register", cls: "wait" },
  consented: { label: "Parent said yes", cls: "info" },
  invited: { label: "Waiting to register", cls: "wait" },
  active: { label: "Registered", cls: "ok" },
  declined: { label: "Parent said no", cls: "grey" },
  withdrawn: { label: "Request withdrawn", cls: "grey" },
  requested: { label: "Asking to join", cls: "wait" }
};
const statusPill = s => `<span class="pill ${STATUS[s.status]?.cls || ""}">${STATUS[s.status]?.label || esc(s.status)}</span>`;
const waDigits = p => { let d = String(p || "").replace(/\D/g, ""); if (d.length === 10) d = "1" + d; return d; };
const nextStep = s => s.status === "waiting_consent" ? { which: "consent", label: s.consent_sent_at ? "Send again" : "Send registration link" }
  : s.status === "consented" ? { which: "join", label: "Send registration link" }
  : s.status === "invited" ? { which: "join", label: s.join_sent_at ? "Send again" : "Send registration link" } : null;

// The registration message. bold = true wraps key words in *stars*, which WhatsApp shows as bold.
function inviteText(s, which, g, k, bold){
  const url = siteUrl("/register/" + (which === "consent" ? s.consent_token : s.join_token));
  const B = t => bold ? `*${t}*` : t, when = `${DAYS[k.day_of_week]}s at ${fmtTime(k.start_time)}`;
  const sign = `Warm regards,\n${g.teacher_name}\n${g.name}`;
  if (s.is_adult) return [
    `${B("" + BN + "")} | ${g.name}`, ``,
    `Hello ${s.first_name},`, ``,
    `You're invited to join ${B(k.name)} (${when}) on ${BN}, where students keep track of their daily practice between classes.`, ``,
    `Please register here. It takes about a minute:`, url, ``,
    `If you have any questions, just reply to this message.`, ``, sign].join("\n");
  return [
    `${B("" + BN + "")} | ${g.name}`, ``,
    `Hello${s.contact_name ? " " + s.contact_name : ""},`, ``,
    `I'd like to add ${B(s.first_name)} to my ${B(k.name)} class (${when}) on ${BN}, where students keep track of their daily practice between classes.`, ``,
    `As ${s.first_name}'s parent or guardian, please register and give your consent here. It takes about a minute:`, url, ``,
    `${BN} keeps only ${s.first_name}'s name and practice record, and only you and I can see them.`, ``,
    `If you have any questions, just reply to this message.`, ``, sign].join("\n");
}
function openInvite(s, which, g, k, onDone){
  const text = inviteText(s, which, g, k), waText = inviteText(s, which, g, k, true), phone = s.contact_phone, email = s.contact_email;
  const subject = s.is_adult ? `${g.name}: your registration for ${k.name}` : `${g.name}: please register ${s.first_name} for ${k.name}`;
  const dlg = document.createElement("dialog"); dlg.className = "dlg"; dlg.setAttribute("aria-labelledby", "dlg-h");
  dlg.innerHTML = `<div class="dlg-in">
    <h2 id="dlg-h">Send ${esc(s.is_adult ? s.first_name : s.contact_name || "the parent")} the registration link</h2>
    <p class="muted m0">${phone || email ? "Choose how to send it. Your WhatsApp, messages or email opens with this message ready. Just press send." : "No mobile number or email is saved for them. Copy the message and send it your own way, or add their details on the Students tab."}</p>
    <div class="msg-preview">${esc(text)}</div>
    <div class="send-btns">
      ${phone ? `<a class="btn wa" data-send target="_blank" rel="noopener" href="https://wa.me/${waDigits(phone)}?text=${encodeURIComponent(waText)}">WhatsApp</a>` : ""}
      ${phone ? `<a class="btn ghost" data-send href="sms:${esc(phone.replace(/[^\d+]/g, ""))}?&body=${encodeURIComponent(text)}">Text message</a>` : ""}
      ${email ? `<a class="btn ghost" data-send href="mailto:${esc(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}">Email</a>` : ""}
      <button class="btn ghost" type="button" data-copy>Copy message</button>
    </div>
    <div class="sent-note" data-note role="status" hidden></div>
    <div class="row between"><span class="hint">${[phone, email].filter(Boolean).map(esc).join(" · ")}</span><button class="btn small ghost" type="button" data-close>Cancel</button></div>
  </div>`;
  document.body.appendChild(dlg);
  let sent = false;
  const closeBtn = dlg.querySelector("[data-close]");
  const mark = async () => { if (sent) return; sent = true; closeBtn.textContent = "Done"; closeBtn.classList.remove("ghost"); await sb.rpc("mark_invite_sent", { student: s.id, which }); };
  const note = dlg.querySelector("[data-note]");
  const remind = how => { note.hidden = false; note.innerHTML = how === "copy"
    ? `<strong>Message copied.</strong> Paste it into WhatsApp, a text or an email to ${esc(s.is_adult ? s.first_name : s.contact_name || "the parent")}, and send it.`
    : `<strong>One more step:</strong> ${how} has opened with the message ready. <strong>Press Send there</strong>, or it won't be delivered. ${BN} doesn't send it for you.`; };
  dlg.querySelectorAll("[data-send]").forEach(a => a.addEventListener("click", () => { mark(); remind(a.classList.contains("wa") ? "WhatsApp" : a.href.startsWith("sms:") ? "Your messages app" : "Your email"); }));
  dlg.querySelector("[data-copy]").onclick = e => { mark(); copy(text, e.currentTarget); remind("copy"); };
  const close = () => { dlg.close(); dlg.remove(); if (onDone) onDone(); };
  dlg.querySelector("[data-close]").onclick = close;
  dlg.addEventListener("cancel", e => { e.preventDefault(); close(); });
  dlg.showModal();
}

/* Manage one student: withdraw a request, send a new link, or delete them (and their records) */
const PENDING = ["waiting_consent", "consented", "invited"];
function openManage(s, g, D, again, after){
  const pending = PENDING.includes(s.status), active = s.status === "active", nm = esc(s.first_name);
  const acts = [];
  if (pending) acts.push({ id: "withdraw", cls: "ghost", label: "Withdraw the request", note: "The link you sent stops working. " + nm + " stays on your list as \"withdrawn\", so you can send a new link later." });
  if (s.status === "withdrawn" || s.status === "declined") acts.push({ id: "relink", cls: "", label: "Send a new link", note: "Makes a fresh registration link. Any old link stays switched off." });
  acts.push(active
    ? { id: "delete", cls: "ghost danger", label: `Delete ${s.first_name} and all their records`, note: `Removes ${nm} from your class, with their practice record, chat and your notes. This can't be undone.` }
    : { id: "delete", cls: "ghost danger", label: "Delete this request", note: `Removes ${nm} from your list completely. Any link you sent stops working.` });
  const others = (D.classes || []).filter(k => k.id !== s.class_id);
  const moveBox = others.length && (active || pending) ? `<div class="mg-item"><label for="mv-to">Move to another class<select id="mv-to">${others.map(k => `<option value="${k.id}">${esc(k.name)} · ${DAYS[k.day_of_week]}s ${fmtTime(k.start_time)}</option>`).join("")}</select></label>
      <button class="btn" type="button" data-act="move">Move ${s.first_name.length > 20 ? "" : nm}</button><p class="hint m0">${nm}'s practice record moves too. Nothing is lost.</p></div>` : "";
  const dlg = document.createElement("dialog"); dlg.className = "dlg"; dlg.setAttribute("aria-labelledby", "dlg-h");
  dlg.innerHTML = `<div class="dlg-in">
    <h2 id="dlg-h">${nm}</h2>
    <p class="muted m0">${esc(D.classOf(s.class_id).name)} · ${STATUS[s.status]?.label || esc(s.status)}</p>
    <div class="mg-list">${moveBox}${acts.map(a => `<div class="mg-item"><button class="btn ${a.cls}" type="button" data-act="${a.id}">${a.label}</button><p class="hint m0">${a.note}</p></div>`).join("")}</div>
    <div class="out" role="status"></div>
    <div class="row" style="justify-content:flex-end"><button class="btn small ghost" type="button" data-close>Cancel</button></div></div>`;
  document.body.appendChild(dlg);
  const out = dlg.querySelector(".out");
  let changed = "";
  const close = () => { dlg.close(); dlg.remove(); if (changed) (after ? after(changed) : again()); };
  dlg.querySelector("[data-close]").onclick = close;
  dlg.addEventListener("cancel", e => { e.preventDefault(); close(); });
  dlg.querySelectorAll("[data-act]").forEach(b => b.onclick = async () => {
    const a = b.dataset.act;
    if ((a === "delete" || a === "withdraw") && !b.dataset.sure) { b.dataset.sure = "1"; b.textContent = a === "delete" ? "Tap again to delete" : "Tap again to withdraw"; return; }
    dlg.querySelectorAll("[data-act]").forEach(x => x.disabled = true);
    const r = a === "move" ? await sb.rpc("move_student", { student: s.id, to_class: dlg.querySelector("#mv-to").value })
      : a === "withdraw" ? await sb.rpc("withdraw_invite", { student: s.id })
      : a === "relink" ? await sb.rpc("new_invite_links", { student: s.id })
      : await sb.from("students").delete().eq("id", s.id);
    if (r.error) { out.innerHTML = `<div class="notice">${esc(friendly(r.error))}</div>`; dlg.querySelectorAll("[data-act]").forEach(x => x.disabled = false); return; }
    changed = a;
    out.innerHTML = `<div class="notice ok">${a === "move" ? `${nm} is now in ${esc(D.classOf(dlg.querySelector("#mv-to").value).name)}.` : a === "withdraw" ? "Request withdrawn. The link no longer works." : a === "relink" ? "New link ready. Tap \"Send registration link\" to send it." : `${nm} has been deleted.`}</div>`;
    setTimeout(close, 1200);
  });
  dlg.showModal();
}

async function loadGroup(g){
  const none = { data: [] };
  const { data: classes0 } = await sb.from("classes").select(KCOLS).eq("group_id", g.id).order("day_of_week").order("start_time");
  const classes = await withCodes(g.id, classes0 || []);
  const mineK = k => !g.staff || (g.staff.teacher && k.teacher_id === user.id) || g.staff.classIds.includes(k.id);
  const archived = (classes || []).filter(k => mineK(k) && k.archived_at && k.kind !== "workshop");   // stage 41: archived, kept for restore
  const allK = (classes || []).filter(k => mineK(k) && !k.archived_at), cl = allK.filter(k => k.kind !== "workshop"), cids = cl.map(k => k.id);
  const wsK = allK.filter(k => k.kind === "workshop").sort((a, b) => (a.on_date || "").localeCompare(b.on_date || ""));
  const [links, studs, tasks, unread, recNew, wst] = await Promise.all([
    cids.length ? sb.from("class_links").select("*").in("class_id", cids) : none,
    cids.length ? sb.from("students").select("*").in("class_id", cids).order("first_name") : none,
    cids.length ? sb.from("practice_tasks").select("*").in("class_id", cids).lte("week_start", ymd(today0())).order("week_start", { ascending: false }) : none,
    sb.from("chat_messages").select("id", { count: "exact", head: true }).eq("group_id", g.id).eq("kind", "chat").eq("from_teacher", false).is("read_at", null),
    feat(g, "recordings") ? sb.from("recordings").select("student_id").eq("group_id", g.id).is("heard_at", null) : none,
    wsK.length ? sb.from("students").select("*").in("class_id", wsK.map(k => k.id)).order("created_at") : none
  ]);
  const st = studs.data || [], act = st.filter(s => s.status === "active").map(s => s.id);
  const logs = act.length ? ((await sb.from("practice_logs").select("student_id,day,minutes,sessions").in("student_id", act).gte("day", ymd(addDays(today0(), -63)))).data || []) : [];
  const D = { classes: cl, archived, workshops: wsK, wstuds: wst.data || [], links: links.data || [], studs: st, tasks: tasks.data || [], logs, unread: unread.count || 0, recNew: {} };
  (recNew.data || []).forEach(r => { D.recNew[r.student_id] = (D.recNew[r.student_id] || 0) + 1; });
  D.classOf = id => cl.find(k => k.id === id) || { name: "", day_of_week: 0, start_time: "00:00", duration_min: 60 };
  D.linkOf = id => D.links.find(l => l.class_id === id)?.meeting_url || "";
  D.done = sid => new Set(logs.filter(l => l.student_id === sid).map(l => l.day));
  D.mins = (sid, day) => logs.filter(l => l.student_id === sid && l.day === day).reduce((a, l) => a + (l.minutes || 0), 0);
  D.taskFor = cid => D.tasks.find(t => t.class_id === cid && t.week_start === ymd(weekStartFor(D.classOf(cid).day_of_week)));
  D.lastTask = cid => D.tasks.find(t => t.class_id === cid);
  D.weekOf = (sid, k) => { const ws = weekStartFor(k.day_of_week), ds = D.done(sid); let n = 0, m = 0;
    for (let i = 0; i < 7; i++) { const key = ymd(addDays(ws, i)); if (i > 0 && ds.has(key)) n++; m += D.mins(sid, key); } return { n, m }; };
  return D;
}
function needsNudge(s, ds, classDay){
  if (new Date(s.joined_at || s.created_at) > addDays(today0(), -3)) return false;
  let d = today0(), checked = 0;
  while (checked < 3) { if (ds.has(ymd(d))) return false; if (d.getDay() !== classDay) checked++; d = addDays(d, -1); }
  return true;
}

/* New version check: when we publish, people with the app already open see "A new version is ready. Tap to refresh."
   The site writes version.json at publish time (tools/brand-build.sh). Checked on opening, when the app comes back
   to the screen, and every 15 minutes. Nothing shows if the file is missing (local copies). */
(function () {
  let first = null, shown = false;
  const check = async () => {
    if (shown) return;
    try {
      const r = await fetch("/version.json", { cache: "no-store" }); if (!r.ok) return;
      const v = (await r.json()).v; if (!v) return;
      if (first === null) { first = v; return; }
      if (v !== first) show();
    } catch (e) {}
  };
  const show = () => {
    if (KM && KM.active && KM.active()) return;    // never interrupt a child's practice in Kid mode
    shown = true;
    const bar = document.createElement("div"); bar.className = "upd-bar"; bar.setAttribute("role", "status");
    bar.innerHTML = `<span>A new version of ${BN} is ready.</span><button class="btn small" type="button">Tap to refresh</button>`;
    bar.querySelector("button").onclick = () => location.reload();
    document.body.appendChild(bar);
  };
  check();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
  setInterval(check, 15 * 60 * 1000);
})();

/* Per-school switches, set by the admin (stage11.sql). A switch that was never set uses the default here,
   so a new feature can ship switched off and be turned on school by school. */
const FEATURES = [
  ["buddies", "Practice buddies", true],
  ["chat", "Chat", true],
  ["kidmode", "Kid mode", true],
  ["team", "Several teachers", true],
  ["hours", "Teaching hours (for schools that pay by the hour)", false],
  ["recordings", "Practice recordings", false],
  ["files", "Files on homework and notes", true]
];
const feat = (g, k) => { const f = (g && g.features) || {}, d = FEATURES.find(x => x[0] === k); return k in f ? f[k] === true : !!(d && d[2]); };

/* ---- Files on teachers' posts, and practice recordings ---- */
const REC_KEEP_DAYS = 90, REC_PER_DAY = 3;
const REC_LENGTHS = [[30, "30 seconds"], [60, "1 minute"], [120, "2 minutes"], [180, "3 minutes"]];
const FILE_TYPES = { "application/pdf": "PDF", "image/jpeg": "Picture", "image/png": "Picture", "image/webp": "Picture", "image/heic": "Picture" };
const secs = n => n < 60 ? `${n} sec` : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")} min`;
// Attachments for a list of posts: { message_id: [ {name, mime, url, path} ] } with links that work for an hour.
async function postFiles(ids){
  const out = {}; if (!ids.length) return out;
  const { data, error } = await sb.from("post_files").select("message_id,path,name,mime").in("message_id", ids);
  if (error || !data || !data.length) return out;
  const { data: urls } = await sb.storage.from("class-files").createSignedUrls(data.map(f => f.path), 3600);
  data.forEach((f, i) => { (out[f.message_id] = out[f.message_id] || []).push({ ...f, url: urls && urls[i] && urls[i].signedUrl }); });
  return out;
}
const filesHtml = list => !list || !list.length ? "" : `<div class="pf-list">${list.map(f => !f.url ? "" : f.mime.startsWith("image/")
  ? `<a class="pf-pic" href="${esc(f.url)}" target="_blank" rel="noopener"><img src="${esc(f.url)}" alt="${esc(f.name)}" loading="lazy"></a>`
  : `<a class="pf-doc" href="${esc(f.url)}" target="_blank" rel="noopener">${ICO.note}<span>${esc(f.name)}</span></a>`).join("")}</div>`;
async function attachFile(file, classId, messageId){
  if (!FILE_TYPES[file.type]) return "Only PDF files and pictures (JPG, PNG) can be attached.";
  if (file.size > 10485760) return "That file is bigger than 10 MB. Please pick a smaller one.";
  const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, "-").slice(-80) || "file";
  const path = `${classId}/${messageId}/${crypto.randomUUID()}-${safe}`;
  const up = await sb.storage.from("class-files").upload(path, file, { contentType: file.type });
  if (up.error) return friendly(up.error);
  const r = await sb.from("post_files").insert({ message_id: messageId, class_id: classId, path, name: file.name.slice(0, 120), mime: file.type, size: file.size });
  if (r.error) { await sb.storage.from("class-files").remove([path]); return friendly(r.error); }
  return "";
}
// Recordings kept longer than 90 days are removed by whoever can see them next.
async function dropOldRecordings(list){
  const old = list.filter(r => Date.now() - new Date(r.created_at) > REC_KEEP_DAYS * 864e5); if (!old.length) return list;
  await sb.storage.from("recordings").remove(old.map(r => r.path));
  await sb.from("recordings").delete().in("id", old.map(r => r.id));
  return list.filter(r => !old.includes(r));
}
async function recUrl(path){ const { data } = await sb.storage.from("recordings").createSignedUrl(path, 3600); return data && data.signedUrl; }

const TTABS = [["/teacher", "Overview"], ["/teacher/students", "Students"], ["/teacher/classes", "Classes"], ["/teacher/workshops", "Workshops"], ["/teacher/chat", "Chat"], ["/teacher/page", "My page"]];
async function viewTeacher(sub = "", id = ""){
  if (!onRoot()) { location.href = siteUrl("/teacher"); return; }
  if (!user) return go("/signin?next=/teacher");
  $app.innerHTML = LOADING;
  const [own, st] = await Promise.all([
    sb.from("groups").select("*").eq("owner_id", user.id).order("created_at"),
    sb.from("staff").select("name,role,class_id,ends_on,groups(*)").eq("user_id", user.id)]);
  const error = own.error;
  if (error) { $app.innerHTML = `<p class="notice">${esc(friendly(error))}</p>`; return; }
  // Schools where I am a teacher, assistant or substitute (not the owner). A substitute's access ends after its last day.
  // A deleted school (kept 30 days in case it's restored) is left out when the person has another school.
  const live = own.data.filter(x => !x.deleted_at);
  const groups = live.length ? live : [...own.data], todayKey = ymd(today0());
  (st.data || []).filter(r => r.groups && !r.groups.deleted_at && (!r.ends_on || r.ends_on >= todayKey)).forEach(r => {
    if (own.data.some(x => x.id === r.groups.id)) return;
    let x = groups.find(y => y.id === r.groups.id);
    if (!x) { x = { ...r.groups, staff: { teacher: false, classIds: [], name: r.name } }; groups.push(x); }
    if (r.role === "teacher") x.staff.teacher = true; else x.staff.classIds.push(r.class_id);
  });
  // The admin can open any school's dashboard to look (view only). Each visit is recorded in the admin log.
  if (roles.fullAdmin) {
    const all = await sb.from("groups").select("*").order("name");
    (all.data || []).filter(x => !x.deleted_at).forEach(x => { if (!groups.some(y => y.id === x.id)) groups.push({ ...x, adminView: true }); });
  }
  if (!groups.length) {
    const mine = await myApplication();
    if (mine.error) return viewNewGroup();                     // registrations table not there (old database): earlier behaviour
    if (!mine.data) return go(roles.admin ? "/admin" : "/join");   // nothing yet: enter a class code, or register a school from there   // an admin without a school of their own goes to the admin page
    if (mine.data.status === "declined") return applyDeclined();
    if (mine.data.status !== "approved") return applyWaiting();
    return viewNewGroup(false, mine.data);
  }
  if (groups.some(x => !x.adminView)) roles.teacher = true;
  // Open the school last chosen. Another school opened as admin is only remembered for this visit (browser tab),
  // so after registering their own school an admin lands on it, not on a school they looked at earlier.
  let admPick = ""; try { admPick = sessionStorage.getItem("gs.adm.pick") || ""; } catch (e) {}
  const lastG = store.get("riyaz.group");
  const g = groups.find(x => x.id === lastG && (!x.adminView || x.id === admPick)) || groups.find(x => !x.adminView) || groups.find(x => x.id === lastG) || groups[0];
  if (!g.adminView && g.suspended_at) return schoolPaused(g);
  if (!g.staff && !g.adminView && !g.approved) return schoolWaiting(g);
  if (g.adminView && sessionStorage.getItem("gs.adm.seen") !== g.id) { try { sessionStorage.setItem("gs.adm.seen", g.id); } catch (e) {} sb.rpc("admin_note", { action: "opened dashboard", target: g.id }).then(() => {}, () => {}); }
  const [D, adm, appl] = await Promise.all([loadGroup(g), roles.admin ? sb.rpc("admin_groups") : Promise.resolve({ data: null }), roles.admin ? sb.rpc("admin_applicants") : Promise.resolve({ data: null })]);
  const approvals = adm.data || []; approvals.people = appl.data || [];
  D.waitingTeachers = approvals.filter(x => !x.approved && !x.suspended_at && !x.deleted_at).length + approvals.people.filter(x => x.status === "pending").length;
  const chatOn = feat(g, "chat"), teamOn = feat(g, "team") && !st.error;   // Teachers tab: switched on for the school and stage10.sql applied
  const tt = TTABS.filter(([h]) => (chatOn || h !== "/teacher/chat") && (h !== "/teacher/workshops" || !g.staff || D.workshops.length));
  const hoursOn = feat(g, "team") && feat(g, "hours") && !st.error;    // teaching hours: off unless switched on for the school
  const baseTabs = g.staff ? [...tt.filter(([h]) => h !== "/teacher/classes" && h !== "/teacher/page"), ...(hoursOn ? [["/teacher/hours", "Hours"]] : [])]
    : teamOn ? [...tt.slice(0, 4), ["/teacher/team", "Teachers"], ...(hoursOn ? [["/teacher/hours", "Hours"]] : []), ...tt.slice(4)] : tt;
  if ((g.staff && (sub === "classes" || sub === "page")) || (sub === "team" && (g.staff || !teamOn)) || (sub === "hours" && !hoursOn) || (sub === "chat" && !chatOn)) return go("/teacher");
  // Fewer tabs for a new school (like ClassDojo's "More"): Workshops and Teachers stay under More until the school uses them.
  let tabs0 = baseTabs;
  if (!g.staff) {
    const staffN = teamOn ? (await sb.from("staff").select("id", { count: "exact", head: true }).eq("group_id", g.id)).count || 0 : 0;
    const used = { "/teacher/workshops": D.workshops.length > 0, "/teacher/team": staffN > 0 };
    const tucked = baseTabs.filter(([h]) => h in used && !used[h] && h !== "/teacher/" + sub);
    if (tucked.length) { tabs0 = [...baseTabs.filter(x => !tucked.includes(x)), ["/teacher/more", "More"]]; D.moreTabs = tucked; }
  }
  const tabs = roles.admin ? [...tabs0, ["/teacher/approve", "Approvals"]] : tabs0;
  const active = sub ? "/teacher/" + sub : "/teacher";
  // First name for the welcome; an email typed as the name becomes the part before @. The admin looking at a school sees its name.
  const first = g.adminView ? "" : String((g.staff ? g.staff.name : g.teacher_name) || "").trim().split(/\s+/)[0].replace(/@.*$/, "").slice(0, 24);
  document.title = "Dashboard · " + BN + "";
  $app.innerHTML = `<section class="dash-head">
      ${MARK}
      <div class="dash-title"><span class="eyebrow">Dashboard</span><h1 class="page-h">${first ? `Welcome, ${esc(first)}` : esc(g.name)}</h1>
        <p class="muted m0">${esc(g.name)} · ${today0().toLocaleDateString(undefined, { weekday:"long", day:"numeric", month:"long" })}${!g.staff && (g.plan || "free") !== "paid" ? ` <span class="plan-chip" title="Your school's current plan">${g.plan === "trial" ? "Trial plan" : "Free plan"}</span>` : ""}</p></div>
      <div class="row dash-tools">${groups.length > 1 ? `<label class="sr" for="grp">Choose group</label><select id="grp" class="grp">${groups.map(x => `<option value="${x.id}" ${x.id === g.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : ""}
      ${g.staff || g.adminView ? "" : link("/teacher/classes?add=1", `${FOLDER_ADD}<span>Add a class</span>`, "btn with-ico")}${g.adminView ? "" : TEACHER_ADDS ? link("/teacher/students?add=1", `${ADD_ICON}<span>Add a student</span>`, "btn with-ico add-stu")
        : `<button class="btn with-ico add-stu" type="button" disabled title="For now, families register themselves with your class link (Students, Invite).">${ADD_ICON}<span>Add a student</span></button>`}</div></section>
    ${g.adminView ? `<div class="ap-banner adm-view">${ICO.bell}<span><strong>Viewing as admin.</strong> You can look at everything here. Changes stay with the school. This visit is recorded.</span></div>` : ""}
    ${user.user_metadata?.has_password ? "" : `<div class="pw-tip"><span>Set a password so you can sign in any time without waiting for an email.</span>${link("/account", "Set password", "btn small ghost")}</div>`}
    ${D.waitingTeachers && sub !== "approve" ? `<div class="ap-banner">${ICO.bell}<span><strong>${D.waitingTeachers} new teacher${D.waitingTeachers === 1 ? " is" : "s are"} waiting for your approval</strong></span>${link("/teacher/approve", "Review", "btn small")}</div>` : ""}
    ${!g.staff && !g.adminView && sub === "" && (!D.classes.length || !D.studs.length || !g.approved) ? `<section class="card sr-todo">
      <h2 class="m0">Getting started</h2>${g.approved ? "" : `<p class="m0 sr-wait"><span class="pill wait">Waiting for approval</span> ${BN} will approve your school, usually within a day. You can set up classes now.</p>`}
      <ol class="sr-steps"><li class="done"><b>1</b><span>Register your school</span></li>
        ${feat(g, "team") ? `<li class="${D.classes.length ? "done" : ""}"><b>2</b><span>${D.classes.length ? "Add your teachers" : link("/teacher/team", "Add your teachers")} <span class="hint">(skip if you teach every class yourself)</span></span></li>` : ""}
        <li class="${D.classes.length ? "done" : ""}"><b>${feat(g, "team") ? 3 : 2}</b><span>${D.classes.length ? "Add your classes and pick who teaches each" : link("/teacher/classes?add=1", "Add your classes and pick who teaches each")}</span></li>
        <li class="${D.studs.length ? "done" : ""}"><b>${feat(g, "team") ? 4 : 3}</b><span>${D.classes.length && !D.studs.length ? link("/teacher/students", "Share your class link with families") : "Share your class link with families"}</span></li></ol></section>` : ""}
    ${tabsNav(tabs.map(([h, t]) => [h, t, h === "/teacher/chat" ? D.unread : h === "/teacher/approve" ? D.waitingTeachers : 0]), active, "Dashboard menu")}
    <div id="pane" class="stack"></div>`;
  const cur = $app.querySelector('.tab[aria-current="page"]');
  if (cur && cur.parentElement) cur.parentElement.scrollLeft = Math.max(0, cur.offsetLeft - 16);
  const sel = document.getElementById("grp");
  if (sel) sel.onchange = () => { store.set("riyaz.group", sel.value); try { sessionStorage.setItem("gs.adm.pick", sel.value); } catch (e) {} go("/teacher"); };
  const pane = document.getElementById("pane"), again = () => viewTeacher(sub, id);
  if (sub === "students" && id) return tReport(pane, g, D, id, again);
  if (sub === "students") return tStudents(pane, g, D, again);
  if (sub === "classes") return tClasses(pane, g, D, again);
  if (sub === "workshops") return tWorkshops(pane, g, D, again);
  if (sub === "chat") return tChat(pane, g, D, id);
  if (sub === "page") return tPage(pane, g, again);
  if (sub === "team") return tTeam(pane, g, D, again);
  if (sub === "hours") return tHours(pane, g, D, again);
  if (sub === "approve" && roles.admin) return tApprove(pane, approvals, again);
  if (sub === "more") return tMore(pane, D);
  return tOverview(pane, g, D, again);
}

/* More: the extra parts of the dashboard a school hasn't started using yet. Once used, each becomes its own tab. */
const MORE_INFO = {
  "/teacher/workshops": ["Workshops", "One-day or weekend events with a sign-up link anyone can use, even without an account. Good for posters and WhatsApp."],
  "/teacher/team": ["Teachers", "Invite other teachers to your school and choose who teaches each class."]
};
function tMore(pane, D){
  const list = D.moreTabs || [];
  pane.innerHTML = `<section class="card stack"><h2 class="m0">More</h2><p class="hint m0">Extra parts of ${BN}. Each one gets its own tab once you start using it.</p>
    <ul class="more-list">${list.map(([h]) => `<li>${link(h, `<strong>${MORE_INFO[h][0]}</strong><span class="hint">${MORE_INFO[h][1]}</span>`, "more-item")}</li>`).join("") || `<li class="hint">You're using everything already.</li>`}</ul></section>`;
}

/* Teachers tab (school owner only): invite teachers, pick each class's teacher, add an assistant or a substitute. */
const ROLE_NAME = { teacher: "Teacher", assistant: "Assistant", substitute: "Substitute" };
async function tTeam(pane, g, D, again){
  pane.innerHTML = LOADING;
  const m0 = ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [{ data, error }, refsR, hrsR] = await Promise.all([
    sb.from("staff").select("*").eq("group_id", g.id).order("created_at"),
    sb.from("staff_refs").select("*").eq("group_id", g.id),
    sb.from("teaching_hours").select("teacher_id,minutes,day").eq("group_id", g.id)]);
  const mem = await sb.rpc("staff_members", { g: g.id }), emailOf = Object.fromEntries((mem.data || []).map(m => [m.staff_id, m.email]));
  if (error) { pane.innerHTML = `<p class="notice">This part is not switched on yet. Please try again later.</p>`; return; }
  const refs = Object.fromEntries((refsR.data || []).map(r => [r.staff_id, r]));
  const hoursOf = uid => { const r = data.find(x => x.user_id === uid && x.role === "teacher");
    return teachTotals(D.classes.filter(k => k.teacher_id === uid), r && r.agreed_at ? new Date(r.agreed_at) : null, (hrsR.data || []).filter(h => h.teacher_id === uid), uid).month; };
  const staff = data || [], teachers = staff.filter(r => r.role === "teacher"), helpers = staff.filter(r => r.role !== "teacher");
  const joined = teachers.filter(r => r.user_id && r.confirmed);
  const roleWord = r => r.role === "teacher" ? "a teacher" : r.role === "assistant" ? "an assistant" : "a substitute teacher";
  const inviteText = r => `*Teacher invitation: ${g.name}*\n\nHello ${r.name},\n\n${g.teacher_name || g.name} has added you as ${roleWord(r)} at ${g.name} on ${BN}.\n\nPlease open this link to confirm you teach at ${g.name}:\n${siteUrl("/staff/" + r.token)}\n\nSign in with your personal email. After you join, you will see your classes and class times there.\n\nThank you,\n${g.name}`;
  const inviteMail = r => `mailto:?subject=${encodeURIComponent("Please confirm you teach at " + g.name)}&body=${encodeURIComponent(inviteText(r))}`;
  const justAdded = staff0 => { const id = (tTeam.last || ""); tTeam.last = ""; return staff0.find(r => r.id === id && !r.user_id); };
  const row = r => `<li class="tm-row"><div class="tm-who"><strong>${esc(r.name)}</strong>
      <span class="muted">${r.role === "teacher" ? "" : ROLE_NAME[r.role] + " · " + esc(D.classOf(r.class_id).name)}${r.role === "substitute" ? " · until " + new Date(r.ends_on + "T00:00:00").toLocaleDateString(undefined, { day:"numeric", month:"short" }) : ""}</span></div>
      ${r.user_id ? (r.confirmed ? `<span class="tm-pill ok">Joined</span>` : `<span class="tm-pill">Joined, not confirmed</span><button class="btn small" type="button" data-conf="${r.id}">Confirm</button>`) : `<span class="tm-pill">Invited</span><a class="btn wa small" target="_blank" rel="noopener" href="${wa(inviteText(r))}">WhatsApp</a><a class="btn ghost small" href="${inviteMail(r)}">Email</a><button class="btn ghost small" type="button" data-copy="${r.id}">Copy link</button>`}
      <button class="btn ghost small" type="button" data-rm="${r.id}" aria-label="Remove ${esc(r.name)}">Remove</button>
      ${r.user_id ? `<span class="hint tm-mail">${r.confirmed ? "Signed in as" : "Joined with"} <strong>${esc(emailOf[r.id] || "an account")}</strong>${r.confirmed ? "" : ". Confirm only if this is the right person."}</span>` : ""}
      ${r.role === "teacher" ? refBox(r, refs[r.id], r.user_id && SHOW_TEACHER_HOURS_TO_SCHOOL ? hoursOf(r.user_id) : null) : ""}</li>`;
  const tomorrow = ymd(addDays(today0(), 1));
  const fresh = justAdded(staff);
  pane.innerHTML = `
    ${fresh ? `<section class="card stack tm-fresh"><h2 class="m0">Now send ${esc(fresh.name)} the invite</h2>
      <p class="m0 muted">They open the link, sign in with their personal email and confirm. Then you tap Confirm here and pick their classes.</p>
      <div class="row"><a class="btn wa" target="_blank" rel="noopener" href="${wa(inviteText(fresh))}">Send on WhatsApp</a><a class="btn ghost" href="${inviteMail(fresh)}">Send by email</a><button class="btn ghost" type="button" data-tm-copy="${esc(siteUrl("/staff/" + fresh.token))}">Copy link</button></div>
      <details class="tm-prev"><summary>See the message</summary><pre class="tm-msg">${esc(inviteText(fresh))}</pre></details></section>` : ""}
    <section class="card stack"><h2 class="m0">Teachers</h2>
      <form id="tm-add" class="tm-form"><label class="sr" for="tm-name">Teacher's name</label><input id="tm-name" maxlength="60" placeholder="Teacher's name" autocomplete="off" required>
        <button class="btn" type="submit">Add teacher</button></form>
      ${teachers.length ? `<ul class="tm-list">${teachers.map(row).join("")}</ul>` : `<p class="muted m0">Add a teacher's name, then send them the link.</p>`}
      <div id="tm-out" role="status"></div></section>
    ${D.classes.length ? `<section class="card stack"><h2 class="m0">Who teaches each class</h2>
      <ul class="tm-list">${D.classes.map(k => `<li class="tm-row"><label class="tm-who" for="tc-${k.id}"><strong>${esc(k.name)}</strong></label>
        <select id="tc-${k.id}" data-class="${k.id}" class="tm-sel"><option value="">${esc(g.teacher_name || "Me")} (me)</option>${teachers.map(r => `<option value="${r.id}" ${k.teacher_staff === r.id || (!k.teacher_staff && k.teacher_id && k.teacher_id === r.user_id) ? "selected" : ""}>${esc(r.name)}${teacherState(r)}</option>`).join("")}</select></li>`).join("")}</ul>
      <p class="hint m0">You can pick a teacher you have invited. The class becomes theirs once they accept the invite and you confirm them.</p></section>
    <section class="card stack"><h2 class="m0">Assistants and substitutes</h2>
      <form id="tm-help" class="tm-form wrap"><label class="sr" for="th-name">Name</label><input id="th-name" maxlength="60" placeholder="Name" autocomplete="off" required>
        <label class="sr" for="th-class">Class</label><select id="th-class">${D.classes.map(k => `<option value="${k.id}">${esc(k.name)}</option>`).join("")}</select>
        <label class="sr" for="th-role">Role</label><select id="th-role"><option value="assistant">Assistant</option><option value="substitute">Substitute</option></select>
        <label class="tm-until" for="th-until" hidden>Until <input id="th-until" type="date" min="${ymd(today0())}" value="${tomorrow}"></label>
        <button class="btn" type="submit">Add</button></form>
      ${helpers.length ? `<ul class="tm-list">${helpers.map(row).join("")}</ul>` : `<p class="muted m0">An assistant helps with one class. A substitute covers one class until the date you choose.</p>`}</section>` : ""}`;
  const out = document.getElementById("tm-out"), fail = e => { out.innerHTML = `<div class="notice">${esc(friendly(e))}</div>`; };
  const clean = v => String(v || "").trim().replace(/\s+/g, " ");
  document.getElementById("tm-add").onsubmit = async e => { e.preventDefault();
    const name = clean(document.getElementById("tm-name").value); if (name.length < 2) return;
    const { data: nr, error } = await sb.from("staff").insert({ group_id: g.id, role: "teacher", name }).select("id").single(); if (error) return fail(error);
    tTeam.last = nr && nr.id; again(); };
  const hf = document.getElementById("tm-help");
  if (hf) {
    const role = document.getElementById("th-role"), until = document.querySelector(".tm-until");
    role.onchange = () => { until.hidden = role.value !== "substitute"; };
    hf.onsubmit = async e => { e.preventDefault();
      const name = clean(document.getElementById("th-name").value); if (name.length < 2) return;
      const sub = role.value === "substitute", ends = document.getElementById("th-until").value;
      if (sub && !ends) return fail("Please choose the last day for the substitute.");
      const { error } = await sb.from("staff").insert({ group_id: g.id, role: role.value, class_id: document.getElementById("th-class").value, name, ends_on: sub ? ends : null });
      if (error) return fail(error); again(); };
  }
  pane.querySelectorAll("[data-conf]").forEach(b => b.onclick = async () => {
    b.disabled = true; const { error } = await sb.from("staff").update({ confirmed: true }).eq("id", b.dataset.conf);
    if (error) { b.disabled = false; return fail(error); } again(); });
  pane.querySelectorAll("[data-ref]").forEach(f => f.onsubmit = async e => {
    e.preventDefault();
    const id = f.dataset.ref, v = k => f.querySelector(`[name=${k}]`), say = f.querySelector("[data-ref-out]");
    const row = { staff_id: id, group_id: g.id, ref_name: clean(v("rn").value), ref_contact: clean(v("rc").value),
      checked: v("ok").checked, note: v("nt").value.trim().slice(0, 500), updated_at: new Date().toISOString() };
    const { error } = await sb.from("staff_refs").upsert(row);
    say.textContent = error ? friendly(error) : "Saved";
    if (!error) { refs[id] = row; const pill = f.closest("details").querySelector("summary .tm-pill"); pill.className = "tm-pill" + (row.checked ? " ok" : ""); pill.textContent = row.checked ? "Reference checked" : row.ref_name ? "Reference added" : "No reference yet"; }
  });
  pane.querySelectorAll("[data-tm-copy]").forEach(b => b.onclick = e => copy(b.dataset.tmCopy, e.currentTarget));   // the invite link on its own, for any app
  pane.querySelectorAll("[data-rm]").forEach(b => b.onclick = async () => {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Tap again to remove"; return; }
    const { error } = await sb.from("staff").delete().eq("id", b.dataset.rm); if (error) return fail(error); again(); });
  pane.querySelectorAll("[data-copy]").forEach(b => b.onclick = async () => { const r = staff.find(x => x.id === b.dataset.copy);
    try { await navigator.clipboard.writeText(siteUrl("/staff/" + r.token)); b.textContent = "Copied"; } catch (e) { out.innerHTML = `<div class="notice">${esc(siteUrl("/staff/" + r.token))}</div>`; } });
  pane.querySelectorAll("[data-class]").forEach(sel => sel.onchange = async () => {
    const r = teachers.find(x => x.id === sel.value);
    const { error } = await sb.from("classes").update({ teacher_staff: r ? r.id : null, teacher_id: r && r.user_id ? r.user_id : null }).eq("id", sel.dataset.class); if (error) return fail(error);
    sel.classList.add("saved"); setTimeout(() => sel.classList.remove("saved"), 1200); });
}

const teacherState = r => r.user_id ? (r.confirmed ? "" : " (joined, confirm in Teachers)") : " (invite sent)";
/* Reference check for one teacher (school owner only), and their teaching hours this month. */
function refBox(r, ref, mins){
  ref = ref || {};
  const state = ref.checked ? ["ok", "Reference checked"] : ref.ref_name ? ["", "Reference added"] : ["", "No reference yet"];
  return `<details class="tm-ref"><summary><span class="tm-pill ${state[0]}">${state[1]}</span>${mins !== null ? `<span class="hint">${hrs(mins)} this month</span>` : ""}<span class="tm-open">Reference</span></summary>
    <form data-ref="${r.id}" class="tm-ref-f">
      <label>Referee's name<input name="rn" maxlength="80" value="${esc(ref.ref_name || "")}" placeholder="For example their own guru or a past school"></label>
      <label>Phone or email<input name="rc" maxlength="120" value="${esc(ref.ref_contact || "")}"></label>
      <label class="check"><input type="checkbox" name="ok" ${ref.checked ? "checked" : ""}><span>I have spoken to the referee</span></label>
      <label>Notes<textarea name="nt" maxlength="500" rows="2">${esc(ref.note || "")}</textarea></label>
      <div class="row"><button class="btn small" type="submit">Save reference</button><span class="hint" data-ref-out role="status"></span></div>
      <p class="hint m0">Only you and the ${BN} admin can see this.</p></form></details>`;
}
const fmtHours = m => { const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? " " + r + " min" : ""}` : `${r} min`; };

/* A school seeing its teachers' hours waits for a decision on consent (TODO.md). Until then each teacher sees only their own. */
const SHOW_TEACHER_HOURS_TO_SCHOOL = false;

/* ---------- Teaching hours, worked out from the class timetable ----------
   Hours belong to a person, not a school. Each weekly class counts once its start time has passed:
   - for the class's teacher (the school owner when no teacher is set), from the day the class was made or they joined;
   - not on a day marked "Class cancelled";
   - not for the teacher on days a substitute covered; the substitute gets those days instead;
   - for an assistant, every class they help with from the day they joined.
   Extra time a teacher adds (rehearsals, events) is added on top. */
function classDates(k, from, to){
  const out = [];
  if (!(from < to)) return out;
  const [hh, mm] = String(k.start_time || "00:00").split(":").map(Number);
  const d = new Date(from); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + ((k.day_of_week - d.getDay() + 7) % 7));
  for (let guard = 0; guard < 600; guard++, d.setDate(d.getDate() + 7)) {
    const st = new Date(d); st.setHours(hh, mm || 0, 0, 0);
    if (st > to) break; if (st >= from) out.push(st);
  }
  return out;
}
const periodStarts = () => { const n = new Date(); return { month: new Date(n.getFullYear(), n.getMonth(), 1), year: new Date(n.getFullYear(), 0, 1), all: new Date(2000, 0, 1) }; };
const staffWindow = s => [s.agreed_at ? new Date(s.agreed_at) : null, s.ends_on ? new Date(s.ends_on + "T23:59:59") : null];
const inWindow = (s, d) => { const [a, b] = staffWindow(s); return !!a && d >= a && (!b || d <= b); };
/* Every class one person taught. o = { uid, ownerId, classes, since, staff, cancelled } */
function personLessons(o){
  const now = new Date(), staff = o.staff || [], cut = new Set((o.cancelled || []).map(c => c.class_id + "|" + c.day));
  const off = (k, d) => cut.has(k.id + "|" + ymd(d));
  const subs = staff.filter(s => s.role === "substitute" && s.user_id && s.confirmed !== false && s.agreed_at);
  const out = [];
  (o.classes || []).forEach(k => {
    const made = new Date(k.created_at || 0);
    if ((k.teacher_id || o.ownerId) === o.uid) {
      classDates(k, new Date(Math.max(+made, +(o.since || 0))), now).forEach(d => {
        if (!off(k, d) && !subs.some(s => s.class_id === k.id && s.user_id !== o.uid && inWindow(s, d))) out.push({ k, at: d, role: "teacher" }); });
    }
    staff.filter(s => s.user_id === o.uid && s.class_id === k.id && s.confirmed !== false && s.agreed_at && (s.role === "substitute" || s.role === "assistant")).forEach(s => {
      const [a, b] = staffWindow(s);
      classDates(k, new Date(Math.max(+made, +a)), b && b < now ? b : now).forEach(d => { if (!off(k, d)) out.push({ k, at: d, role: s.role }); });
    });
  });
  return out;
}
/* Totals for this month, this year and in total, plus per class and month by month. */
function hourTotals(lessons, extra){
  const P = periodStarts(), out = { month: 0, year: 0, all: 0, perClass: [], months: [] };
  const byClass = new Map(), byMonth = new Map();
  const add = (at, mins, item) => {
    out.all += mins; if (at >= P.year) out.year += mins; if (at >= P.month) out.month += mins;
    const key = at.getFullYear() + "-" + String(at.getMonth() + 1).padStart(2, "0");
    if (!byMonth.has(key)) byMonth.set(key, { key, at: new Date(at.getFullYear(), at.getMonth(), 1), mins: 0, n: 0, items: [] });
    const m = byMonth.get(key); m.mins += mins; if (!item.extra) m.n++; m.items.push({ at, mins, ...item });
  };
  lessons.forEach(l => {
    const mins = l.k.duration_min || 60, key = l.k.id + "|" + l.role;
    if (!byClass.has(key)) byClass.set(key, { k: l.k, role: l.role, sessions: 0, mins: 0 });
    const c = byClass.get(key); c.sessions++; c.mins += mins;
    add(l.at, mins, { name: l.k.name, role: l.role });
  });
  (extra || []).forEach(h => add(new Date(h.day + "T00:00:00"), h.minutes, { name: h.note || "Extra time", extra: true }));
  out.perClass = [...byClass.values()];
  out.months = [...byMonth.values()].sort((a, b) => b.at - a.at);
  out.months.forEach(m => m.items.sort((a, b) => a.at - b.at));
  return out;
}
/* Kept for the owner's teacher list: the simple case of one teacher's own classes. */
function teachTotals(classes, since, extra, uid){
  return hourTotals(personLessons({ uid: uid || "x", ownerId: uid || "x", classes, since }), extra);
}
const hrs = m => { const h = Math.round(m / 6) / 10; return (Number.isInteger(h) ? h : h.toFixed(1)) + " h"; };   // 810 min -> "13.5 h"
const hoursRow = (t, label) => `<div class="th-grid"><div><span>This month</span><strong>${hrs(t.month)}</strong></div><div><span>This year</span><strong>${hrs(t.year)}</strong></div><div><span>${label || "In total"}</span><strong>${hrs(t.all)}</strong></div></div>`;
const ROLE_WORD = { substitute: "as substitute", assistant: "as assistant" };
const perClassList = t => t.perClass.length ? `<ul class="hr-list">${t.perClass.map(p => `<li><span>${esc(p.k.name)}</span><span class="hint">${p.sessions} ${p.sessions === 1 ? "class" : "classes"} of ${fmtHours(p.k.duration_min || 60)}${ROLE_WORD[p.role] ? " " + ROLE_WORD[p.role] : ""}</span><strong>${hrs(p.mins)}</strong></li>`).join("")}</ul>` : "";
/* Month by month; open a month to see each class and extra time. */
const monthsList = t => !t.months.length ? "" : `<details class="hr-extra hr-months"><summary>See month by month</summary>
  ${t.months.map(m => `<details class="hr-month"><summary><span>${m.at.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span><span class="hint">${m.n} ${m.n === 1 ? "class" : "classes"}</span><strong>${hrs(m.mins)}</strong></summary>
    <ul class="hr-list">${m.items.map(i => `<li><span>${shortDate(i.at)}</span><span>${esc(i.name)}${ROLE_WORD[i.role] ? ` <span class="hint">${ROLE_WORD[i.role]}</span>` : ""}${i.extra ? ` <span class="hint">extra</span>` : ""}</span><strong>${fmtHours(i.mins)}</strong></li>`).join("")}</ul></details>`).join("")}</details>`;
/* Reads that may not exist yet (several teachers and "Class cancelled" are switched on separately). */
const softRows = r => (r && !r.error && r.data) || [];

/* Hours tab. Each teacher sees their own hours. */
async function tHours(pane, g, D, again){
  pane.innerHTML = LOADING;
  const owner = !g.staff;
  const [{ data: classes }, hrsR, staffR, cancR] = await Promise.all([
    sb.from("classes").select(KCOLS).eq("group_id", g.id),
    sb.from("teaching_hours").select("*").eq("group_id", g.id).order("day", { ascending: false }),
    sb.from("staff").select("name,user_id,role,class_id,agreed_at,ends_on,confirmed").eq("group_id", g.id),
    sb.from("class_cancellations").select("class_id,day")]);
  if (hrsR.error) { pane.innerHTML = `<p class="notice">This part is not switched on yet. Please try again later.</p>`; return; }
  const cls = classes || [], extra = hrsR.data || [], staff = softRows(staffR), cancelled = softRows(cancR);
  const people = owner
    ? [{ id: g.owner_id, name: g.teacher_name || "You", since: null }, ...staff.filter(s => s.role === "teacher" && s.user_id).map(s => ({ id: s.user_id, name: s.name, since: s.agreed_at ? new Date(s.agreed_at) : null }))]
    : [{ id: user.id, name: g.staff.name, since: (t => t && t.agreed_at ? new Date(t.agreed_at) : null)(staff.find(s => s.user_id === user.id && s.role === "teacher")) }];
  const rows = people.map(p => ({ ...p, t: hourTotals(personLessons({ uid: p.id, ownerId: g.owner_id, classes: cls, since: p.since, staff, cancelled }), extra.filter(h => h.teacher_id === p.id)) }));
  const me = rows.find(r => r.id === user.id) || rows[0];
  const dayOpts = Array.from({ length: 14 }, (_, i) => addDays(today0(), -i)).map((d, i) => `<option value="${ymd(d)}">${i === 0 ? "Today" : i === 1 ? "Yesterday" : shortDate(d)}</option>`).join("");
  const lenOpts = [30, 45, 60, 90, 120, 180, 240, 360, 480].map(m => `<option value="${m}" ${m === 60 ? "selected" : ""}>${fmtHours(m)}</option>`).join("");
  const mineExtra = extra.filter(h => h.teacher_id === user.id);
  pane.innerHTML = `
    ${SHOW_TEACHER_HOURS_TO_SCHOOL && owner && rows.length > 1 ? `<section class="card stack"><h2 class="m0">Teachers' hours</h2>
      <p class="muted m0">Worked out from each teacher's class times. Useful for thanking volunteers and for awards.</p>
      <div class="th-wrap"><table class="th-table"><thead><tr><th>Teacher</th><th>This month</th><th>This year</th><th>In total</th></tr></thead>
        <tbody>${rows.sort((a, b) => b.t.all - a.t.all).map(r => `<tr><td>${esc(r.id === user.id ? r.name + " (you)" : r.name)}</td><td>${hrs(r.t.month)}</td><td>${hrs(r.t.year)}</td><td><strong>${hrs(r.t.all)}</strong></td></tr>`).join("")}</tbody></table></div></section>` : ""}
    <section class="card stack"><h2 class="m0">Your teaching hours</h2>
      ${me.t.all ? `${hoursRow(me.t)}${perClassList(me.t)}${monthsList(me.t)}
      <p class="hint m0">Counted from your class times. Cancelled classes are not counted.</p>`
      : `<p class="muted m0">Your hours will show here after your first class.</p>`}</section>
    <section class="card stack"><details class="hr-extra"><summary>Add extra time (rehearsal, event, workshop)</summary>
      <form id="hr-add" class="hr-form">
        <label>Day<select id="hr-day">${dayOpts}</select></label>
        <label>Time<select id="hr-len">${lenOpts}</select></label>
        <label class="hr-note">What was it<input id="hr-note" maxlength="200" placeholder="For example: annual day rehearsal" required></label>
        <button class="btn" type="submit">Add</button></form><div id="hr-out" role="status"></div>
      ${mineExtra.length ? `<ul class="hr-list">${mineExtra.map(h => `<li><span>${shortDate(new Date(h.day + "T00:00:00"))}</span><span>${esc(h.note || "")}</span><strong>${fmtHours(h.minutes)}</strong><button class="bd-x" type="button" data-hdel="${h.id}" aria-label="Remove this entry" title="Remove">×</button></li>`).join("")}</ul>` : ""}
    </details></section>`;
  document.getElementById("hr-add").onsubmit = async e => {
    e.preventDefault();
    const btn = e.currentTarget.querySelector("button"), out = document.getElementById("hr-out"); btn.disabled = true;
    const row = { group_id: g.id, day: document.getElementById("hr-day").value, minutes: +document.getElementById("hr-len").value, note: document.getElementById("hr-note").value.trim() };
    const { error } = await sb.from("teaching_hours").insert(row);
    btn.disabled = false;
    if (error) { out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    again();
  };
  pane.querySelectorAll("[data-hdel]").forEach(b => b.onclick = async () => {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Remove?"; b.classList.add("sure"); return; }
    const { error } = await sb.from("teaching_hours").delete().eq("id", b.dataset.hdel); if (!error) again();
  });
}

/* Account page: a person's teaching hours across every school, as owner, teacher, substitute or assistant.
   Stays hidden until at least one class has actually taken place. */
async function accountHours(box){
  const [own, st] = await Promise.all([
    sb.from("groups").select("id,name,owner_id").eq("owner_id", user.id),
    sb.from("staff").select("role,user_id,class_id,agreed_at,ends_on,confirmed,groups(id,name,owner_id)").eq("user_id", user.id)]);
  const mine = softRows(st).filter(r => r.groups);
  const schools = new Map();
  (own.data || []).forEach(g => schools.set(g.id, { g, since: null }));
  mine.forEach(r => { if (!schools.has(r.groups.id)) schools.set(r.groups.id, { g: r.groups, since: null }); if (r.role === "teacher" && r.agreed_at) schools.get(r.groups.id).since = new Date(r.agreed_at); });
  if (!schools.size || !box.isConnected) return;
  const ids = [...schools.keys()];
  const [{ data: classes }, ex, allStaff, cancR] = await Promise.all([
    sb.from("classes").select(KCOLS).in("group_id", ids),
    sb.from("teaching_hours").select("*").eq("teacher_id", user.id),
    sb.from("staff").select("group_id,role,user_id,class_id,agreed_at,ends_on,confirmed").in("group_id", ids),
    sb.from("class_cancellations").select("class_id,day")]);
  const staffRows = softRows(allStaff).length ? softRows(allStaff) : mine.map(r => ({ ...r, group_id: r.groups.id }));
  const parts = [...schools.values()].map(({ g, since }) => ({ g, t: hourTotals(personLessons({ uid: user.id, ownerId: g.owner_id, classes: (classes || []).filter(k => k.group_id === g.id), since,
    staff: staffRows.filter(s => s.group_id === g.id), cancelled: softRows(cancR) }), softRows(ex).filter(h => h.group_id === g.id)) }));
  const all = hourTotals([], []);
  parts.forEach(p => { all.month += p.t.month; all.year += p.t.year; all.all += p.t.all; all.perClass.push(...p.t.perClass); p.t.months.forEach(m => { const x = all.months.find(y => y.key === m.key); if (x) { x.mins += m.mins; x.n += m.n; x.items.push(...m.items); } else all.months.push({ ...m, items: [...m.items] }); }); });
  all.months.sort((a, b) => b.at - a.at); all.months.forEach(m => m.items.sort((a, b) => a.at - b.at));
  if (!all.all || !box.isConnected) return;               // nothing taught yet: no box
  box.hidden = false;
  box.innerHTML = `<span class="eyebrow">Teaching</span><h2 class="page-h nt-h">Your teaching hours</h2>${hoursRow(all)}
    ${parts.length > 1 ? `<ul class="hr-list">${parts.filter(p => p.t.all).map(p => `<li><span>${esc(p.g.name)}</span><span></span><strong>${hrs(p.t.all)}</strong></li>`).join("")}</ul>` : perClassList(all)}
    ${monthsList(all)}
    <p class="hint m0">Counted from your class times. Cancelled classes are not counted.</p>`;
}

/* A teacher, assistant or substitute opens the school's invite link. */
async function viewJoin(token){
  document.title = "Join a school · " + BN;
  $app.innerHTML = LOADING;
  const info = await sb.rpc("staff_info", { token }), inv = (info.data || [])[0];
  const wrap = body => { $app.innerHTML = `<section class="card narrow stack"><span class="eyebrow">Invitation</span><h1 class="page-h">Join ${inv ? esc(inv.group_name) : "a school"}</h1>${body}</section>`; };
  if (!inv) return wrap(`<p class="notice m0">This invite is not working any more. Please ask the school for a new one.</p>${link("/", "Home", "btn ghost")}`);
  const what = inv.role === "teacher" ? "a teacher" : inv.role === "assistant" ? `an assistant for ${esc(inv.class_name)}` : `a substitute teacher for ${esc(inv.class_name)} until ${new Date(inv.ends_on + "T00:00:00").toLocaleDateString(undefined, { day:"numeric", month:"long" })}`;
  const lead = `<p class="m0"><strong>${esc(inv.owner_name || inv.group_name)}</strong> invites <strong>${esc(inv.name)}</strong> to join ${esc(inv.group_name)} as ${what}.</p>`;
  if (!user) return wrap(`${lead}<p class="muted m0">Sign in to accept. If you are new, create an account first.</p>
    <div class="row">${link("/signin?new=1&next=/staff/" + token, "Create an account", "btn")}${link("/signin?next=/staff/" + token, "I have an account", "btn ghost")}</div>`);
  wrap(`${lead}
    <label class="check" for="jn-ok"><input id="jn-ok" type="checkbox"><span>I have read and agree to the ${legalLink("teacher", "Teacher Agreement")} and the ${legalLink("privacy", "Privacy Policy")}.</span></label>
    <div class="row"><button class="btn" type="button" id="jn-yes">Join ${esc(inv.group_name)}</button></div><div id="jn-out" role="status"></div>`);
  document.getElementById("jn-yes").onclick = async e => {
    const out = document.getElementById("jn-out");
    if (!document.getElementById("jn-ok").checked) { out.innerHTML = `<div class="notice">Please tick the box to agree.</div>`; return; }
    const btn = e.currentTarget; btn.disabled = true;
    const { data, error } = await sb.rpc("staff_accept", { token });
    if (error) { btn.disabled = false; out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    roles.teacher = true;
    wrap(`<p class="m0"><strong>Thank you. You have joined.</strong></p><p class="m0">${esc(inv.owner_name || inv.group_name)} will confirm you, and then your classes appear on your dashboard.</p><div class="row">${link("/teacher", "Go to my dashboard", "btn")}</div>`);
    if (data) store.set("riyaz.group", data);
  };
}

/* Online classes: teachers paste a Zoom / Meet / Teams link, or the whole invitation, and we keep the link */
const meetingLink = txt => { const all = String(txt || "").match(/https:\/\/[^\s<>"')]+/g) || [];
  return (all.find(u => /zoom\.(us|com)|meet\.google|teams\.(microsoft|live)|webex/i.test(u)) || all[0] || "").replace(/[.,;]+$/, ""); };
const meetingKind = u => /zoom\./i.test(u) ? "Zoom" : /meet\.google/i.test(u) ? "Google Meet" : /teams\./i.test(u) ? "Teams" : /webex/i.test(u) ? "Webex" : "Online";
const startsIn = (k, now = new Date()) => { const [h, m] = String(k.start_time || "0:0").split(":").map(Number); const t = new Date(now); t.setHours(h, m, 0, 0);
  const diff = Math.round((t - now) / 60000); if (diff > 90) return ""; if (diff > 0) return `starts in ${diff} min`;
  return diff > -(k.duration_min || 60) ? "on now" : "finished"; };

/* ---- Overview: who practised today, who hasn't, and a quick note or reminder ---- */
const lastPractice = ds => { let last = ""; ds.forEach(d => { if (d > last) last = d; }); return last; };
const ICO = {
  mic: svg(`<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>`),
  check: svg(`<path d="m5 12.5 4.5 4.5L19 7.5"/>`),
  clock: svg(`<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`),
  bell: svg(`<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>`),
  door: svg(`<path d="M5 20.5V9a7 7 0 0 1 14 0v11.5"/><path d="M3 20.5h18M12 13v3"/>`),
  note: svg(`<path d="M5 4.5h14v11l-4.5 4H5z"/><path d="M14.5 19.5v-4H19M8.5 9h7M8.5 12.5h4"/>`),
  lotus: svg(`<path d="M12 5c2.4 2.8 2.4 6.6 0 9.6-2.4-3-2.4-6.8 0-9.6z"/><path d="M12 14.6c-3.8 0-7-1.9-8.7-5.2 3.8 0 7 1.9 8.7 5.2zm0 0c3.8 0 7-1.9 8.7-5.2-3.8 0-7 1.9-8.7 5.2zM5 18h14"/>`),
  lock: svg(`<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5"/>`),
  folder: svg(`<path d="M3 7.5a2 2 0 0 1 2-2h4l2 2.2h8a2 2 0 0 1 2 2V17.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>`, ' class="f-closed"'),
  folderOpen: svg(`<path d="M3 17.5V7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v1.3"/><path d="M3 18.5l2.4-6.6a1.4 1.4 0 0 1 1.3-.9h13.6a1 1 0 0 1 .95 1.3L19.4 18.5a1.4 1.4 0 0 1-1.3 1H4a1 1 0 0 1-1-1z"/>`, ' class="f-open"'),
  gear: svg(`<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>`),
  video: svg(`<rect x="2.5" y="6.5" width="13" height="11" rx="2.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>`),
  people: IC.people, calendar: IC.calendar
};
function practiceState(s, D){
  const k = D.classOf(s.class_id), ds = D.done(s.id), t = ymd(today0());
  if (ds.has(t)) { const m = D.mins(s.id, t); return { key: "done", label: m ? `Practised · ${fmtMins(m)}` : "Practised today", icon: ICO.check }; }
  if (today0().getDay() === k.day_of_week) return { key: "class", label: "Class day", icon: ICO.door };
  if (needsNudge(s, ds, k.day_of_week)) { const l = lastPractice(ds);
    const ld = l ? new Date(l + "T00:00") : null, recent = ld && ld > addDays(today0(), -7);
    return { key: "remind", label: ld ? `Last practised ${ld.toLocaleDateString(undefined, recent ? { weekday:"short" } : { day:"numeric", month:"short" })}` : "Not started yet", icon: ICO.bell }; }
  return { key: "notyet", label: "Not yet today", icon: ICO.clock };
}
function weekDots(s, D){
  const k = D.classOf(s.class_id), ws = weekStartFor(k.day_of_week), ds = D.done(s.id), t = ymd(today0());
  return `<span class="wdots" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => { const d = addDays(ws, i), key = ymd(d);
    const c = i === 0 ? "cls" : ds.has(key) ? "on" : key > t ? "fut" : key === t ? "now" : "";
    return `<i class="${c}" title="${shortDate(d)}">${SHORT[d.getDay()].charAt(0)}</i>`; }).join("")}</span>`;
}
const reminderText = (list, g, D) => {
  const cls = new Set(list.map(s => s.class_id)), t = cls.size === 1 ? D.taskFor([...cls][0]) : null;
  return `Hi${list.length === 1 ? " " + list[0].first_name : ""}, a gentle reminder to practise today${t ? `: ${t.title} (${t.minutes} min)` : ""}. Press Start in ${BN} when you begin.\n${g.teacher_name}`;
};
const remindedKey = s => "gs.reminded." + s.id;
const remindedToday = s => store.get(remindedKey(s)) === ymd(today0());

/* One dialog for a note or a reminder, to one student or to many */
function openMessage(list, mode, g, D, onDone){
  const one = list.length === 1 ? list[0] : null;
  const names = list.map(s => s.first_name);
  const who = one ? one.first_name : names.length <= 3 ? names.join(", ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  const phone = one?.contact_phone, to = one ? (one.is_adult ? one.first_name : (one.contact_name || "the parent")) : "";
  const dlg = document.createElement("dialog"); dlg.className = "dlg"; dlg.setAttribute("aria-labelledby", "dlg-h");
  dlg.innerHTML = `<form class="dlg-in" method="dialog">
    <h2 id="dlg-h">${mode === "remind" ? `Remind ${esc(who)}` : `Send a note to ${esc(who)}`}</h2>
    <p class="muted m0">${one ? `${esc(one.first_name)} sees it in their ${BN} chat.` : "Each student gets it in their own " + BN + " chat. Students can't see each other."}</p>
    <label for="msg-text" class="sr">Message</label>
    <textarea id="msg-text" rows="5" maxlength="2000" required>${mode === "remind" ? esc(reminderText(list, g, D)) : ""}</textarea>
    <div class="row"><button class="btn" type="submit">${ICO.note}<span>Send in ${BN}</span></button>
      ${phone ? `<a class="btn ghost" data-wa target="_blank" rel="noopener" href="#">WhatsApp ${esc(to)}</a>` : ""}</div>
    <div class="out" role="status"></div>
    <div class="row between"><span class="hint">${phone ? esc(phone) : ""}</span><button class="btn small ghost" type="button" data-close>Close</button></div>
  </form>`;
  document.body.appendChild(dlg);
  const ta = dlg.querySelector("textarea"), out = dlg.querySelector(".out");
  const close = () => { dlg.close(); dlg.remove(); if (sent && onDone) onDone(); };
  let sent = false;
  const markReminded = () => { if (mode === "remind") list.forEach(s => store.set(remindedKey(s), ymd(today0()))); };
  dlg.querySelector("form").onsubmit = async e => {
    e.preventDefault(); const b = dlg.querySelector("button[type=submit]"); b.disabled = true;
    const { data: n, error } = await sb.rpc("message_students", { student_ids: list.map(s => s.id), body: ta.value });
    b.disabled = false;
    if (error) { out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    sent = true; markReminded();
    out.innerHTML = `<div class="notice ok">Sent${one ? "" : ` to ${n} student${n === 1 ? "" : "s"}`}. ${one ? esc(one.first_name) + " will" : "They'll"} see it in their chat.</div>`;
    setTimeout(close, 1400);
  };
  const waBtn = dlg.querySelector("[data-wa]");
  if (waBtn) waBtn.onclick = () => { waBtn.href = `https://wa.me/${waDigits(phone)}?text=${encodeURIComponent(ta.value)}`; sent = true; markReminded(); };
  dlg.querySelector("[data-close]").onclick = close;
  dlg.addEventListener("cancel", e => { e.preventDefault(); close(); });
  dlg.showModal(); if (mode !== "remind") ta.focus();
}

function tOverview(pane, g, D, again){
  ensurePosters(g, D);
  const act = D.studs.filter(s => s.status === "active");
  const waiting = D.studs.filter(s => ["waiting_consent", "consented", "invited"].includes(s.status)).length;
  const st = new Map(act.map(s => [s.id, practiceState(s, D)]));
  const is = (s, f) => { const k = st.get(s.id).key; return f === "all" || (f === "done" && k === "done") || (f === "notyet" && (k === "notyet" || k === "remind")) || (f === "remind" && k === "remind"); };
  let filter = "all", classFilter = "all";
  const inClass = s => classFilter === "all" || s.class_id === classFilter;
  const count = f => act.filter(s => inClass(s) && is(s, f)).length;
  const old = t => t && new Date(t) < addDays(new Date(), -3);
  const todo = [];
  const asking = D.studs.filter(s => s.status === "requested").length, wsAsk = (D.wstuds || []).filter(s => s.status === "requested").length;
  if (asking) todo.push({ hot: true, text: `${asking} ${asking === 1 ? "request" : "requests"} to join your class`, btn: link("/teacher/students", "Review", "btn small") });
  if (wsAsk) todo.push({ hot: true, text: `${wsAsk} ${wsAsk === 1 ? "request" : "requests"} for a workshop`, btn: link("/teacher/workshops", "Review", "btn small") });
  if (D.unread) todo.push({ hot: true, text: `${D.unread} new message${D.unread === 1 ? "" : "s"} from students`, btn: link("/teacher/chat", "Open chat", "btn small") });
  if (!D.classes.length) todo.push({ text: "Add your first class", btn: link("/teacher/classes", "Add a class", "btn small") });
  else if (!D.studs.length) todo.push({ text: "Invite your first students: share your class link", btn: link("/teacher/students", "Invite", "btn small") });
  D.classes.forEach(k => { if (!D.taskFor(k.id) && D.studs.some(s => s.class_id === k.id)) todo.push({ text: `Set this week's practice for ${k.name}`, btn: link("/teacher/classes", "Set practice", "btn small ghost") }); });
  D.studs.forEach(s => {
    if (s.status === "waiting_consent" && !s.consent_sent_at) todo.push({ s, which: "consent", text: `Send ${s.contact_name || "the parent"} the registration link for ${s.first_name}`, label: "Send link" });
    else if (s.status === "waiting_consent" && old(s.consent_sent_at)) todo.push({ s, which: "consent", text: `${s.first_name}'s parent hasn't registered yet`, label: "Send again" });
    else if (s.status === "consented") todo.push({ hot: true, s, which: "join", text: `${s.first_name}'s parent said yes. Send the registration link to finish`, label: "Send link" });
    else if (s.status === "invited" && !s.join_sent_at) todo.push({ s, which: "join", text: `Send ${s.first_name} the registration link`, label: "Send link" });
    else if (s.status === "invited" && old(s.join_sent_at)) todo.push({ s, which: "join", text: `${s.first_name} hasn't registered yet`, label: "Send again" });
    else if (s.status === "declined") todo.push({ text: `${s.first_name}'s parent said no`, btn: link("/teacher/students/" + s.id, "View", "btn small ghost") });
  });
  const todays = D.classes.filter(k => k.day_of_week === today0().getDay());
  const other = todo.filter(t => !t.s);                                  // messages, set practice, first class or student
  const pending = D.studs.filter(s => PENDING.includes(s.status));
  const group = f => act.filter(s => is(s, f)).sort((x, y) => x.first_name.localeCompare(y.first_name));
  const expect = act.filter(s => st.get(s.id).key !== "class").length, doneN = act.filter(s => is(s, "done")).length;
  const isOpen = key => store.get("gs.ov.open." + key) === "1";
  const pRow = s => { const k = D.classOf(s.class_id), x = st.get(s.id);
    return `<li class="ps-row ps-${x.key}">
      <a class="ps-who" href="/teacher/students/${s.id}" data-link>${avatar(s.first_name, 40)}<span class="ps-name"><strong>${esc(s.first_name)}</strong><span class="hint">${esc(k.name)}</span></span></a>
      ${weekDots(s, D)}
      <span class="ps-state">${x.icon}<span>${esc(x.label)}</span></span>
      <span class="ps-acts">${remindedToday(s) ? `<span class="hint ps-sent">Reminded today</span>` : ""}
        <button class="btn tiny ghost" type="button" data-note="${s.id}" aria-label="Send a note to ${esc(s.first_name)}">${ICO.note}<span>Note</span></button>
        <button class="btn tiny" type="button" data-remind="${s.id}">${ICO.bell}<span>Remind</span></button></span></li>`; };
  const wRow = s => { const k = D.classOf(s.class_id), nx = nextStep(s);
    return `<li class="ps-row ps-wait">
      <a class="ps-who" href="/teacher/students/${s.id}" data-link>${avatar(s.first_name, 40)}<span class="ps-name"><strong>${esc(s.first_name)}</strong><span class="hint">${esc(k.name)}</span></span></a>
      <span></span><span class="ps-state">${ICO.door}<span>${s.consent_sent_at || s.join_sent_at ? "Link sent" : "Not sent yet"}</span></span>
      <span class="ps-acts">${nx && g.approved ? `<button class="btn tiny" type="button" data-inv="${s.id}">${s.consent_sent_at || s.join_sent_at ? "Send again" : "Send link"}</button>` : g.approved ? "" : `<span class="hint">After approval</span>`}
        <button class="btn tiny ghost icon-only" type="button" data-mg="${s.id}" aria-label="Manage ${esc(s.first_name)}" title="Withdraw or delete">⋯</button></span></li>`; };
  const node = (key, icon, title, list, row, empty, bulk) => `<details class="sub node ov-node ov-${key}" data-ov="${key}" ${isOpen(key) ? "open" : ""}>
      <summary><span class="nd-chev" aria-hidden="true"></span>${icon}<span class="nd-t">${title}</span><span class="ov-n${list.length ? " has" : ""}">${list.length}</span></summary>
      <div class="nd-body">${list.length ? `${bulk || ""}<ul class="ps-list">${list.map(row).join("")}</ul>` : `<p class="muted m0">${empty}</p>`}</div></details>`;
  const draw = () => {
    const missed = group("notyet"), remind = group("remind");
    pane.innerHTML = `
    ${todays.length ? `<section class="card today-cls"><h2 class="with-ico">${ICO.calendar}Today's class${todays.length > 1 ? "es" : ""}</h2>
      <ul class="tc-list">${todays.map(k => { const u = D.linkOf(k.id), n = D.studs.filter(s => s.class_id === k.id && s.status === "active").length;
        return `<li><div class="tc-main"><strong>${esc(k.name)}</strong><span class="hint">${fmtTime(k.start_time)} · ${k.duration_min} min · ${n} student${n === 1 ? "" : "s"}${startsIn(k) ? " · " + startsIn(k) : ""}</span></div>
          ${u ? `<a class="btn small zoom" href="${esc(u)}" target="_blank" rel="noopener">${ICO.video}<span>Start ${esc(meetingKind(u))} class</span></a>` : g.is_online ? link("/teacher/classes?online=" + k.id, "Add online link", "btn small ghost") : ""}</li>`; }).join("")}</ul></section>` : ""}
    <section class="card ov-card"><div class="row between"><h2>Students</h2><span class="hint">${act.length ? (expect ? `${doneN} of ${expect} practised today` : "Class day today") : ""}</span></div>
      ${D.studs.length ? `
      ${node("missed", ICO.clock, "Missed practice", missed, pRow, "Everyone has practised today.", `<div class="ps-bulk"><button class="btn small" type="button" data-all="notyet">${ICO.bell}<span>Remind all ${missed.length}</span></button></div>`)}
      ${node("remind", ICO.bell, "Send a reminder", remind, pRow, "No one has gone 3 days without practice.", `<p class="hint m0">No practice for 3 days or more.</p><div class="ps-bulk"><button class="btn small" type="button" data-all="remind">${ICO.bell}<span>Remind all ${remind.length}</span></button></div>`)}
      ${node("wait", ICO.door, "Waiting to join", pending, wRow, "No one is waiting.", "")}`
      : `<div class="empty">${link("/teacher/students", "Add students", "btn small")}</div>`}
    </section>
    ${other.length ? `<section class="card"><h2>To do</h2><ul class="todo boxed">${other.map(t => `<li class="${t.hot ? "hot" : ""}"><span>${esc(t.text)}</span>${t.btn}</li>`).join("")}</ul></section>` : ""}`;
    pane.querySelectorAll("details[data-ov]").forEach(d => d.addEventListener("toggle", () => store.set("gs.ov.open." + d.dataset.ov, d.open ? "1" : "0")));
    const find = id => D.studs.find(s => s.id === id);
    pane.querySelectorAll("[data-note]").forEach(b => b.onclick = () => openMessage([find(b.dataset.note)], "note", g, D, draw));
    pane.querySelectorAll("[data-remind]").forEach(b => b.onclick = () => openMessage([find(b.dataset.remind)], "remind", g, D, draw));
    pane.querySelectorAll("[data-all]").forEach(b => b.onclick = () => { const l = group(b.dataset.all); if (l.length) openMessage(l, "remind", g, D, draw); });
    pane.querySelectorAll("[data-inv]").forEach(b => b.onclick = () => { const s = find(b.dataset.inv); openInvite(s, nextStep(s).which, g, D.classOf(s.class_id), again); });
    pane.querySelectorAll("[data-mg]").forEach(b => b.onclick = () => openManage(find(b.dataset.mg), g, D, again));
  };
  draw();
}

/* ---- Approvals (site admin only): approve new teachers so their page and links start working ---- */
const PLAN_NAME = { free: "Free", trial: "Trial", paid: "Paid" };
/* WhatsApp messages the admin sends to a school owner: before approving (to confirm who they are) and after (welcome and next steps). */
const hello = x => "Vanakkam" + (x.teacher_name ? " " + String(x.teacher_name).trim().split(/\s+/)[0] : "");
const firstOf = x => String(x.name || "").trim().split(/\s+/)[0];
// Structured welcome for WhatsApp (*bold*, _italic_). The email version drops the marks.
const welcomeText = (who, school) => `*Welcome to ${BN}*
Vanakkam ${who}. ${school ? `*${school}* is ready.` : "Your teacher account is ready."}

*Sign in*
${siteUrl("/signin?next=/teacher")}
Use the email and password you registered with.

*Your first steps*
1. *${school ? "Check your school details" : "Set up your school"}*
   Name, what you teach and your city
2. *Add your classes*
   Name, day and time
3. *Invite your students*
   Send each family their own link on WhatsApp

*How students practise*
- They tap *Start* when practice begins
- They tap *Stop* when it ends
- You see it on your dashboard

Questions? Just reply to this message.
_${BN} · Learn · Practise daily · Progress_`;
const personConfirmMsg = x => `*${BN}*
Vanakkam ${firstOf(x)}. Thank you for registering.

Could I ask a few things about your classes? When is a good time to call?`;
const personWelcomeMsg = x => welcomeText(firstOf(x), "");
const confirmMsg = x => `*${BN}*
${hello(x).replace(/\s*🙏/g, "")}. Thank you for registering *${x.name}*.

Could I ask a few things about your classes? When is a good time to call?`;
const welcomeMsg = x => welcomeText(hello(x).replace(/^Vanakkam\s*/, "").replace(/\s*🙏/g, ""), x.name);
function tApprove(pane, list, again){
  const day = d => new Date(d).toLocaleDateString(undefined, { day:"numeric", month:"short", year:"numeric" });
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const gone = d => day(new Date(new Date(d).getTime() + 30 * 864e5));
  // Lead admin only: pause a school (undo any time), delete it (restorable for 30 days), or restore it.
  const schoolTools = x => x.deleted_at
    ? `<div class="ap-tools"><span class="hint">Deleted ${day(x.deleted_at)}. Gone for good on ${gone(x.deleted_at)} unless restored.</span>
        <button class="btn small" type="button" data-restore="${x.id}">Restore</button></div>`
    : `<div class="ap-tools">
        <button class="btn small ghost" type="button" data-pause="${x.id}" data-on="${x.suspended_at ? "0" : "1"}">${x.suspended_at ? "Resume school" : "Pause school"}</button>
        <button class="btn small ghost ap-delbtn" type="button" data-delopen="${x.id}">Delete school…</button>
        <div class="ap-delbox" data-delbox="${x.id}" hidden>
          <p class="m0"><strong>Delete ${esc(x.name)}?</strong> It disappears for everyone straight away: ${plural(x.classes, "class").replace("classs", "classes")}, ${plural(x.students, "student")} and their practice. You can restore it for 30 days. After that it is gone for good.</p>
          <label>Type the school's name to confirm<input data-delname autocomplete="off" placeholder="${esc(x.name)}"></label>
          <div class="row"><button class="btn danger small" type="button" data-delgo="${x.id}" disabled>Delete school</button><button class="btn small ghost" type="button" data-delcancel="${x.id}">Cancel</button></div>
        </div></div>`;
  const row = x => `<li class="ap-row${x.approved ? "" : " ap-wait"}">
      <div class="ap-main"><strong>${esc(x.name)}</strong>
        <span class="hint">${esc(x.teacher_name || "")}${x.owner_email ? " · " + esc(x.owner_email) : ""}</span>
        <span class="hint">${esc(artLabel(x) || x.art_type || "")} · ${plural(x.classes, "class").replace("classs", "classes")} · ${plural(x.students, "student")} · joined ${day(x.created_at)}</span>
        ${x.approved ? `<a class="link-btn" href="${groupUrl(x.slug)}" ${C.rootDomain ? "" : "data-link"}>View their page</a>` : ""}
        <span class="ap-doc" data-doc="${x.id}" hidden></span>
        ${x.approved && !x.deleted_at ? `<details class="ap-set ap-cls"><summary>Classes, students and teachers</summary><div data-cls="${x.id}" data-tn="${esc(x.teacher_name || "")}">${LOADING}</div></details>
          <button class="link-btn" type="button" data-opendash="${x.id}">Open their dashboard</button>` : ""}
        ${x.phone ? `<span class="hint">Phone: <a href="tel:${esc(x.phone.replace(/[^+0-9]/g, ""))}">${esc(x.phone)}</a></span>
          <a class="btn wa small ap-wa" target="_blank" rel="noopener" href="https://wa.me/${waDigits(x.phone)}?text=${encodeURIComponent(x.approved ? welcomeMsg(x) : confirmMsg(x))}">${x.approved ? "Send welcome on WhatsApp" : "Message on WhatsApp"}</a>` : ""}
        ${x.plan && roles.fullAdmin ? `<details class="ap-set"><summary>Plan and features · <strong>${PLAN_NAME[x.plan] || x.plan}</strong></summary>
          <div class="ap-set-in" data-school="${x.id}">
            <label class="ap-plan">Plan <select data-plan>${Object.entries(PLAN_NAME).map(([k, t]) => `<option value="${k}" ${x.plan === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
            ${FEATURES.map(([k, t]) => `<label class="check"><input type="checkbox" data-feat="${k}" ${feat(x, k) ? "checked" : ""}><span>${t}</span></label>`).join("")}
            <span class="hint" data-saved role="status"></span></div></details>` : ""}</div>
      <div class="ap-act">${x.deleted_at ? `<span class="pill grey">Deleted</span>` : x.suspended_at ? `<span class="pill wait">Paused</span>` : x.approved
        ? `<span class="pill ok">Approved</span><button class="btn tiny ghost" type="button" data-un="${x.id}">Undo</button>`
        : `<button class="btn" type="button" data-ok="${x.id}">${ICO.check}<span>Approve</span></button>`}
</div>
      ${roles.fullAdmin ? schoolTools(x) : ""}
    </li>`;
  const wait = list.filter(x => !x.approved && !x.suspended_at && !x.deleted_at), done = list.filter(x => x.approved && !x.deleted_at);
  const paused = list.filter(x => x.suspended_at && !x.deleted_at), binned = list.filter(x => x.deleted_at);
  // People who registered (name, email, mobile). Confirming a person lets them set up their school.
  const people = list.people || [], pWait = people.filter(x => x.status === "pending"), pDone = people.filter(x => x.status === "approved"), pNo = people.filter(x => x.status === "declined");
  const waLink = (x, msg) => x.phone ? `<a class="btn wa small ap-wa" target="_blank" rel="noopener" href="https://wa.me/${waDigits(x.phone)}?text=${encodeURIComponent(msg)}">${x.status === "approved" ? "Send welcome on WhatsApp" : "Message on WhatsApp"}</a>` : "";
  const mailLink = (x, msg) => x.email ? `<a class="btn ghost small ap-wa" href="mailto:${esc(x.email)}?subject=${encodeURIComponent(x.status === "approved" ? "Welcome to " + BN : "Your " + BN + " registration")}&body=${encodeURIComponent(msg.replace(/[*_]/g, ""))}">${x.status === "approved" ? "Send welcome by email" : "Email"}</a>` : "";
  const prow = x => `<li class="ap-row${x.status === "approved" ? "" : " ap-wait"}">
      <div class="ap-main"><strong>${esc(x.name)}</strong>
        <span class="hint">${esc(x.email || "")} · registered ${day(x.created_at)}${x.status === "approved" ? " · " + plural(x.schools, "school") : ""}</span>
        ${x.phone ? `<span class="hint">Phone: <a href="tel:${esc(x.phone.replace(/[^+0-9]/g, ""))}">${esc(x.phone)}</a></span>` : `<span class="hint">No phone given</span>`}
        <span class="row ap-send">${waLink(x, x.status === "approved" ? personWelcomeMsg(x) : personConfirmMsg(x))}${mailLink(x, x.status === "approved" ? personWelcomeMsg(x) : personConfirmMsg(x))}</span></div>
      ${x.status === "declined" && x.decline_note ? `<span class="hint">Reason (only admins see this): ${esc(x.decline_note)}</span>` : ""}
      <div class="ap-act">${x.status === "approved"
        ? `<span class="pill ok">Confirmed</span><button class="btn tiny ghost" type="button" data-pun="${x.user_id}">Undo</button>`
        : x.status === "declined"
        ? `<span class="pill grey">Declined</span><button class="btn tiny ghost" type="button" data-pun="${x.user_id}">Undo</button>`
        : `<button class="btn" type="button" data-pok="${x.user_id}">${ICO.check}<span>Confirm</span></button>
           <button class="btn small ghost" type="button" data-pno="${x.user_id}">Decline</button>`}</div>
      ${x.status === "pending" ? `<div class="ap-delbox" data-nobox="${x.user_id}" hidden>
          <label>Reason, for your records (optional, the person does not see it)<input data-noreason maxlength="300" autocomplete="off"></label>
          <div class="row"><button class="btn danger small" type="button" data-nogo="${x.user_id}">Decline</button><button class="btn small ghost" type="button" data-nocancel="${x.user_id}">Cancel</button></div></div>` : ""}</li>`;
  pane.innerHTML = `
    <section class="card"><h2>Waiting for you</h2>
      <p class="hint m0">New teachers are confirmed by themselves once they confirm their email, and can set up their school straight away. Anyone listed here needs you; you can still decline someone afterwards.</p>
      ${pWait.length || wait.length ? `<ul class="ap-list">${pWait.map(prow).join("")}${wait.map(row).join("")}</ul>` : `<div class="empty">${ICO.lotus}<p class="m0">No one is waiting. All caught up.</p></div>`}
      <div id="ap-out" role="status"></div></section>
    <section class="card"><h2>Schools (${done.length})</h2>
      ${done.length ? `<ul class="ap-list">${done.map(row).join("")}</ul>` : `<p class="muted m0">None yet.</p>`}</section>
    ${paused.length ? `<section class="card"><h2>Paused schools (${paused.length})</h2><p class="hint m0">Their page and registration links are off. Nothing is lost.</p><ul class="ap-list">${paused.map(row).join("")}</ul></section>` : ""}
    ${binned.length ? `<section class="card"><h2>Deleted schools (${binned.length})</h2><p class="hint m0">Hidden from everyone. Restore within 30 days, or they are gone for good.</p><ul class="ap-list">${binned.map(row).join("")}</ul></section>` : ""}
    ${pDone.length ? `<section class="card"><details><summary><strong>Confirmed teachers</strong> <span class="hint">(${pDone.length})</span></summary><ul class="ap-list">${pDone.map(prow).join("")}</ul></details></section>` : ""}
    ${pNo.length ? `<section class="card"><details><summary><strong>Declined</strong> <span class="hint">(${pNo.length})</span></summary><ul class="ap-list">${pNo.map(prow).join("")}</ul></details></section>` : ""}`;
  // Each school's document (if it attached one): a link that opens it for a minute (private bucket, stage 34).
  // Each school's classes, with day, time, teacher and students (admin view, 19 Dec): loaded when the fold is opened.
  pane.querySelectorAll("[data-opendash]").forEach(b => b.onclick = () => { const id = b.dataset.opendash; store.set("riyaz.group", id); try { sessionStorage.setItem("gs.adm.pick", id); } catch (e) {} go("/teacher"); });
  pane.querySelectorAll("details.ap-cls").forEach(d => d.addEventListener("toggle", async () => {
    const box = d.querySelector("[data-cls]"); if (!d.open || box.dataset.done) return; box.dataset.done = "1";
    const { data: S, error } = await sb.rpc("admin_school_detail", { target: box.dataset.cls });
    if (error || !S) { box.dataset.done = ""; box.innerHTML = `<p class="notice m0">${esc(friendly(error || {}))}</p>`; return; }
    box.innerHTML = adminSchoolDetail(S);
  }));
  sb.from("group_private").select("group_id,doc_path,doc_name").not("doc_path", "is", null).then(({ data }) => (data || []).forEach(d => {
    const el = pane.querySelector(`[data-doc="${d.group_id}"]`); if (!el) return;
    el.hidden = false; el.innerHTML = `<button class="link-btn" type="button">${ICO.note}<span>${esc(d.doc_name || "Document")}</span></button>`;
    el.querySelector("button").onclick = async () => { const w = window.open("", "_blank");
      const { data: s } = await sb.storage.from("school-docs").createSignedUrl(d.doc_path, 60);
      if (s?.signedUrl) { if (w) w.location = s.signedUrl; else location.href = s.signedUrl; } else if (w) w.close(); };
  }), () => {});
  const out = document.getElementById("ap-out");
  const setP = async (id, approve, b) => {
    b.disabled = true;
    const { error } = await sb.rpc("admin_set_applicant", { target: id, approve });
    if (error) { b.disabled = false; out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    again();
  };
  pane.querySelectorAll("[data-pok]").forEach(b => b.onclick = () => setP(b.dataset.pok, true, b));
  pane.querySelectorAll("[data-pun]").forEach(b => b.onclick = () => setP(b.dataset.pun, false, b));
  const set = async (id, approve, b) => {
    b.disabled = true;
    const { error } = await sb.rpc("admin_set_approved", { group_id: id, approve });
    if (error) { b.disabled = false; out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    again();
  };
  pane.querySelectorAll("[data-ok]").forEach(b => b.onclick = () => set(b.dataset.ok, true, b));
  // Plan and feature switches save as soon as they change
  pane.querySelectorAll("[data-school]").forEach(box => {
    const x = list.find(y => y.id === box.dataset.school), saved = box.querySelector("[data-saved]");
    const save = async () => {
      const features = { ...(x.features || {}) };
      box.querySelectorAll("[data-feat]").forEach(c => { features[c.dataset.feat] = c.checked; });
      const plan = box.querySelector("[data-plan]").value;
      saved.textContent = "Saving…";
      const { error } = await sb.rpc("admin_set_school", { group_id: x.id, plan, features });
      if (error) { saved.textContent = friendly(error); return; }
      x.features = features; x.plan = plan; saved.textContent = "Saved";
      const sum = box.closest("details").querySelector("summary strong"); if (sum) sum.textContent = PLAN_NAME[plan];
    };
    box.querySelectorAll("select, input").forEach(el => el.onchange = save);
  });
  const rpcGo = async (fn, args, b) => {
    b.disabled = true;
    const { error } = await sb.rpc(fn, args);
    if (error) { b.disabled = false; out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; out.scrollIntoView({ block: "nearest" }); return; }
    again();
  };
  // Decline a registration (with an optional reason only admins see)
  pane.querySelectorAll("[data-pno]").forEach(b => b.onclick = () => { const box = pane.querySelector(`[data-nobox="${b.dataset.pno}"]`); box.hidden = false; box.querySelector("input").focus(); });
  pane.querySelectorAll("[data-nocancel]").forEach(b => b.onclick = () => { pane.querySelector(`[data-nobox="${b.dataset.nocancel}"]`).hidden = true; });
  pane.querySelectorAll("[data-nogo]").forEach(b => b.onclick = () => rpcGo("admin_decline_applicant", { target: b.dataset.nogo, note: b.closest("[data-nobox]").querySelector("input").value }, b));
  // Pause / resume, delete (type the name), restore
  pane.querySelectorAll("[data-pause]").forEach(b => b.onclick = () => rpcGo("admin_suspend_school", { target: b.dataset.pause, suspend: b.dataset.on === "1" }, b));
  pane.querySelectorAll("[data-restore]").forEach(b => b.onclick = () => rpcGo("admin_restore_school", { target: b.dataset.restore }, b));
  pane.querySelectorAll("[data-delopen]").forEach(b => b.onclick = () => { const box = pane.querySelector(`[data-delbox="${b.dataset.delopen}"]`); box.hidden = false; b.hidden = true; box.querySelector("input").focus(); });
  pane.querySelectorAll("[data-delcancel]").forEach(b => b.onclick = () => { const box = pane.querySelector(`[data-delbox="${b.dataset.delcancel}"]`); box.hidden = true; box.querySelector("input").value = ""; pane.querySelector(`[data-delopen="${b.dataset.delcancel}"]`).hidden = false; });
  pane.querySelectorAll("[data-delbox]").forEach(box => {
    const x = list.find(y => y.id === box.dataset.delbox), inp = box.querySelector("[data-delname]"), go = box.querySelector("[data-delgo]");
    inp.oninput = () => { go.disabled = inp.value.trim().toLowerCase() !== String(x.name).trim().toLowerCase(); };
    go.onclick = () => rpcGo("admin_delete_school", { target: x.id, confirm_name: inp.value }, go);
  });
  pane.querySelectorAll("[data-un]").forEach(b => b.onclick = () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to undo"; return; }
    set(b.dataset.un, false, b);
  });
}

/* ---- Private admin link: /admin (not shown anywhere on the site; only the admin account gets in) ---- */
/* Admin: practice for any school. Pick a school, see each student's last 7 days, minutes and last practice. */
async function adminPractice(pane, schools){
  if (!schools.length) return;
  const box = document.createElement("section"); box.className = "card stack"; pane.prepend(box);
  const t0 = today0(), week = Array.from({ length: 7 }, (_, i) => addDays(t0, i - 6));
  let pick = store.get("gs.admin.school") || schools[0].id; if (!schools.some(x => x.id === pick)) pick = schools[0].id;
  const head = () => `<div class="row between"><h2 class="m0">Practice</h2>
      <select id="ap-school" aria-label="School">${schools.map(x => `<option value="${x.id}" ${x.id === pick ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>
      <div class="row"><button class="btn small ghost" type="button" id="ap-open">Open this school's dashboard</button></div>`;
  const wire = () => { box.querySelector("#ap-school").onchange = e => { pick = e.target.value; store.set("gs.admin.school", pick); draw(); };
    box.querySelector("#ap-open").onclick = () => { store.set("riyaz.group", pick); try { sessionStorage.setItem("gs.adm.pick", pick); } catch (e) {} go("/teacher"); }; };
  const draw = async () => {
    box.innerHTML = head() + LOADING; wire();
    const { data, error } = await sb.rpc("admin_practice", { target: pick, since: ymd(addDays(t0, -60)) });
    if (error) { box.innerHTML = head() + `<p class="notice m0">This part is not switched on yet.</p>`; wire(); return; }
    const by = {};
    (data || []).forEach(r => { const s = by[r.student_id] || (by[r.student_id] = { name: r.first_name, cls: r.class_name, status: r.status, logs: {} }); if (r.day) s.logs[r.day] = (s.logs[r.day] || 0) + r.minutes; });
    const list = Object.values(by).filter(s => s.status === "active");
    const todayN = list.filter(s => ymd(t0) in s.logs).length;
    const rows = list.map(s => { const wk = week.map(d => s.logs[ymd(d)]), days = wk.filter(m => m !== undefined).length, mins = wk.reduce((a, b) => a + (b || 0), 0);
      return { s, wk, days, mins, last: Object.keys(s.logs).sort().pop() }; }).sort((a, b) => b.days - a.days || b.mins - a.mins);
    box.innerHTML = head() + `<p class="m0"><strong>Today:</strong> ${todayN} of ${list.length} practised.</p>
      ${list.length ? `<div class="th-wrap"><table class="ap-table"><thead><tr><th>Student</th>${week.map(d => `<th>${SHORT[d.getDay()].slice(0, 2)}<br><small>${d.getDate()}</small></th>`).join("")}<th>7 days</th><th>Last</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td><strong>${esc(r.s.name)}</strong><br><span class="hint">${esc(r.s.cls)}</span></td>${r.wk.map(m => `<td class="${m !== undefined ? "on" : ""}">${m !== undefined ? (m || "✓") : "·"}</td>`).join("")}<td><strong>${r.days} d</strong><br><span class="hint">${fmtMins(r.mins)}</span></td><td class="hint">${r.last ? shortDate(new Date(r.last + "T00:00:00")) : "never"}</td></tr>`).join("")}</tbody></table></div>
        <p class="hint m0">Minutes practised each day, last 7 days.</p>` : `<p class="muted m0">No registered students yet.</p>`}`;
    wire();
  };
  draw();
}

/* Admin activity: every time an admin opens a school's dashboard. All admins see it. */
async function adminLog(pane){
  const { data, error } = await sb.rpc("admin_log_list"); if (error || !pane.isConnected) return;
  const box = document.createElement("section"); box.className = "card stack";
  box.innerHTML = `<details><summary><strong>Admin activity</strong> <span class="hint">(${(data || []).length})</span></summary>
    ${(data || []).length ? `<ul class="hr-list">${data.map(r => `<li><span>${new Date(r.at).toLocaleString(undefined, { day:"numeric", month:"short", hour:"numeric", minute:"2-digit" })}</span><span>${esc(r.email || "")} ${esc(r.action)}${r.school ? ": " + esc(r.school) : ""}</span></li>`).join("")}</ul>` : `<p class="muted m0">No admin visits yet.</p>`}
    <p class="hint m0">Every time an admin opens a school's dashboard it is recorded here, so admins keep each other in check.</p></details>`;
  pane.appendChild(box);
}

/* Lead admin: one school in full (stage 48): what needs attention, classes with schedule, teacher and each student's
   practice, then teachers and helpers. Read-only; each opening is written in Admin activity. */
function adminSchoolDetail(S){
  const d = v => v ? new Date(String(v).length === 10 ? v + "T12:00" : v).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
  const ks = S.classes || [], live = ks.filter(k => !k.archived), staff = S.staff || [];
  const all = live.flatMap(k => k.students), act = all.filter(s => s.status === "active"), wait = all.filter(s => s.status === "requested");
  const weekAgo = Date.now() - 7 * 864e5, quiet = act.filter(s => !s.last || new Date(s.last + "T12:00").getTime() < weekAgo);
  const when = k => k.kind === "workshop" ? `Workshop ${d(k.on_date)}`.trim() : [DAYS[k.day], fmtTime(k.time), k.mins ? k.mins + " min" : ""].filter(Boolean).join(" · ");
  const miss = [];
  if (!live.length) miss.push("No classes yet");
  live.filter(k => k.kind !== "workshop" && (k.day == null || !k.time)).forEach(k => miss.push(`"${k.name}" has no day or time`));
  live.filter(k => !k.teacher).forEach(k => miss.push(`"${k.name}" has no teacher`));
  live.filter(k => !k.students.some(s => s.status === "active")).forEach(k => miss.push(`"${k.name}" has no students yet`));
  if (wait.length) miss.push(`${wait.length} waiting for approval`);
  if (quiet.length) miss.push(`${quiet.length} of ${act.length} students have not practised in 7 days`);
  staff.filter(s => !s.joined).forEach(s => miss.push(`${s.name || "A teacher"} has not accepted the invite`));
  if (!S.about || !S.about.bio) miss.push("School page has no About text");
  const o = S.owner || {};
  return `<div class="ap-det">
    <p class="hint m0">Owner ${esc(o.name || "")}${o.email ? " · " + esc(o.email) : ""}${o.last_sign_in ? " · last signed in " + d(o.last_sign_in) : " · never signed in"}</p>
    <div class="ap-miss ${miss.length ? "" : "ok"}"><strong>${miss.length ? "Needs attention" : "All set"}</strong>${miss.length ? `<ul>${miss.map(m => `<li>${esc(m)}</li>`).join("")}</ul>` : `<span class="hint"> Classes, teachers and students are in place.</span>`}</div>
    <h4>Classes (${live.length}${ks.length > live.length ? ` + ${ks.length - live.length} archived` : ""})</h4>
    ${ks.length ? `<ul class="ap-clist">${ks.map(k => { const a = k.students.filter(s => s.status === "active"), w = k.students.filter(s => s.status === "requested");
      return `<li><span><strong>${esc(k.name)}</strong>${k.archived ? ` <span class="pill grey">Archived</span>` : ""}</span>
        <span class="hint">${esc(when(k) || "No day or time set")}${k.art ? " · " + esc(k.art === "other" ? (k.art_other || "Other") : k.art) : ""} · teacher ${esc(k.teacher || "not set")}${k.seats ? " · " + k.seats + " places" : ""}</span>
        <span class="hint">${a.length} in class${w.length ? ` · <strong>${w.length} waiting</strong>` : ""}</span>
        ${k.students.length ? `<table class="ap-st"><thead><tr><th>Student</th><th>Last practice</th><th>7 days</th></tr></thead><tbody>${k.students.map(s => `<tr${s.status === "requested" ? ` class="wait"` : ""}>
          <td>${esc(s.name)}${s.adult ? "" : " <span class='hint'>(child)</span>"}${s.status === "requested" ? " <span class='hint'>· waiting</span>" : ""}</td>
          <td>${s.last ? d(s.last) : "<span class='hint'>never</span>"}</td><td>${s.week ? s.week + " min" : "–"}</td></tr>`).join("")}</tbody></table>` : ""}</li>`; }).join("")}</ul>` : `<p class="muted m0">No classes yet.</p>`}
    <h4>Teachers and helpers (${staff.length})</h4>
    ${staff.length ? `<ul class="ap-clist">${staff.map(s => `<li><span><strong>${esc(s.name || "Unnamed")}</strong> <span class="pill ${s.joined ? "ok" : "wait"}">${s.joined ? "Joined" : "Invite not accepted"}</span></span>
      <span class="hint">${esc(s.role === "helper" ? "Helper" : "Teacher")}${s.class ? " · " + esc(s.class) : ""}${s.email ? " · " + esc(s.email) : ""} · added ${d(s.since)}${s.ends_on ? " · until " + d(s.ends_on) : ""}</span></li>`).join("")}</ul>`
      : `<p class="muted m0">Only the owner teaches here.</p>`}
  </div>`;
}

/* Lead admin: every student waiting for a school's approval, in all schools (stage 47).
   The school normally answers; the lead admin sees them all and can answer for the school. Each answer is logged. */
async function adminJoinRequests(pane){
  const { data, error } = await sb.rpc("admin_join_requests");
  if (error || !pane.isConnected) return;
  const rows = data || [];
  const box = document.createElement("section"); box.className = "card watch"; box.id = "ap-joins";
  const ago = d => new Date(d).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  box.innerHTML = `<h2>Students waiting for a school (${rows.length})</h2>
    <p class="hint m0">The school or teacher normally approves these. You see every school's list and can answer for them; your answer is written in Admin activity.</p>
    ${rows.length ? `<ul class="watch-list">${rows.map(r => `<li data-jr="${r.id}"><span class="pill new">${r.is_adult ? "Adult" : "Child"}</span>
      <span><strong>${esc(r.first_name)}</strong> for <strong>${esc(r.class_name)}</strong> · ${esc(r.group_name)}${r.teacher_name ? " · teacher " + esc(r.teacher_name) : ""}
        <span class="hint">Asked ${ago(r.created_at)}${r.contact_name ? " · parent " + esc(r.contact_name) : ""}${r.contact_email ? " · " + esc(r.contact_email) : ""}${r.contact_phone ? " · " + esc(r.contact_phone) : ""}</span></span>
      <span class="row"><button class="btn small" type="button" data-jr-yes="${r.id}">Approve</button><button class="btn small ghost" type="button" data-jr-no="${r.id}">Decline</button></span></li>`).join("")}</ul>`
    : `<p class="muted m0">No students are waiting in any school.</p>`}<div class="out" role="status"></div>`;
  pane.prepend(box);
  const go = async (b, id, yes) => {
    if (!yes && b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Tap again to decline"; return; }
    b.disabled = true; const { error } = await sb.rpc("answer_join", { student: id, approve: yes });
    if (error) { b.disabled = false; box.querySelector(".out").innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    b.closest("li").innerHTML = `<span class="pill ${yes ? "ok" : "grey"}">${yes ? "Approved" : "Declined"}</span><span>${yes ? "They are in the class now and will see it on their page." : "The request is removed."}</span>`; };
  box.querySelectorAll("[data-jr-yes]").forEach(b => b.onclick = () => go(b, b.dataset.jrYes, true));
  box.querySelectorAll("[data-jr-no]").forEach(b => b.onclick = () => go(b, b.dataset.jrNo, false));
}

/* Lead admin: schools asking to be reactivated or recovered (stage 39). */
async function adminReactivations(pane){
  const { data, error } = await sb.from("reactivation_requests").select("id,group_id,note,created_at").is("answered_at", null).order("created_at");
  if (error || !(data || []).length || !pane.isConnected) return;
  const { data: gs } = await sb.from("groups").select("id,name,deleted_at,suspended_at").in("id", data.map(r => r.group_id));
  const G = Object.fromEntries((gs || []).map(g => [g.id, g]));
  const box = document.createElement("section"); box.className = "card watch";
  box.innerHTML = `<h2>Asking to come back</h2><ul class="watch-list">${data.map(r => { const g = G[r.group_id] || {};
    return `<li><span class="pill new">${g.deleted_at ? "Deleted" : "Paused"}</span><span><strong>${esc(g.name || "School")}</strong> asked ${new Date(r.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}${r.note ? `: “${esc(r.note)}”` : ""}</span>
      <span class="row"><button class="btn small" type="button" data-re-yes="${r.id}">${g.deleted_at ? "Recover" : "Reactivate"}</button><button class="btn small ghost" type="button" data-re-no="${r.id}">Say no</button></span></li>`; }).join("")}</ul><div class="out" role="status"></div>`;
  pane.prepend(box);
  const go = async (b, id, yes) => { b.disabled = true; const { error } = await sb.rpc("admin_answer_reactivation", { req: id, approve: yes });
    if (error) { b.disabled = false; box.querySelector(".out").innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    b.closest("li").innerHTML = `<span class="pill ${yes ? "ok" : "grey"}">${yes ? "Done" : "Declined"}</span><span>${yes ? "The school is running again." : "The owner will see it was not approved."}</span>`; };
  box.querySelectorAll("[data-re-yes]").forEach(b => b.onclick = () => go(b, b.dataset.reYes, true));
  box.querySelectorAll("[data-re-no]").forEach(b => b.onclick = () => go(b, b.dataset.reNo, false));
}

/* Lead admin: what needs attention, and every account with its stage, summary and timeline. */
async function adminWatch(pane){
  const plural = (n, w, ws) => `${n} ${n === 1 ? w : (ws || w + "s")}`;
  const [att, ppl] = await Promise.all([sb.rpc("admin_attention"), sb.rpc("admin_people")]);
  if (!pane.isConnected) return;
  const when = d => d ? new Date(d).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  const dayOnly = d => d ? new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
  const LV = { new: ["New", "new"], stuck: ["Stuck", "wait"], wait: ["Waiting", "wait"], odd: ["Check", "bad"], paused: ["Paused", "grey"] };
  const box = document.createElement("section"); box.className = "card watch";
  const items = att.data || [];
  box.innerHTML = `<h2>Needs attention</h2>${att.error ? `<p class="notice m0">${esc(friendly(att.error))}</p>` : items.length
    ? `<ul class="watch-list">${items.map(x => `<li><span class="pill ${(LV[x.level] || ["", "grey"])[1]}">${(LV[x.level] || [x.level])[0]}</span><span>${esc(x.what)}</span>${x.user_id ? `<button class="link-btn" type="button" data-goto="${x.user_id}">Open</button>` : ""}</li>`).join("")}</ul>`
    : `<p class="muted m0">All good. Nothing needs you right now.</p>`}`;
  pane.prepend(box);
  adminReactivations(pane);
  adminJoinRequests(pane);
  const list = ppl.data || [];
  const summary = x => {
    const out = [`Signed up ${dayOnly(x.created_at)}.`];
    if (!x.confirmed_at) out.push("Has not confirmed the email.");
    if (x.schools) out.push(`Runs ${x.schools}: ${plural(x.classes, "class", "classes")}, ${plural(x.students, "student")}, ${x.practising} practised this week.`);
    else if (x.stage === "No school yet") out.push("Registered as a teacher but has not set up a school.");
    if (x.children) out.push(`Family account with ${plural(x.children, "student")}.`);
    out.push(x.minutes_30d ? `Used the app on ${plural(x.days_30d, "day")} in the last 30 (${x.minutes_30d} min).` : "No app time recorded yet.");
    if (x.last_seen || x.last_sign_in) out.push(`Last seen ${dayOnly(x.last_seen || x.last_sign_in)}.`);
    return out.join(" ");
  };
  const STG = { "Students practising": "ok", "Students invited": "new", "Classes added": "new", "School set up": "new", "No school yet": "wait", "Email not confirmed": "wait", "Parent / student": "grey", "Signed up only": "grey" };
  const sec = document.createElement("section"); sec.className = "card";
  sec.innerHTML = `<h2>People (${list.length})</h2><p class="hint m0">Tap a name to see everything they've done. Only you can see this.</p>
    <input class="pp-find" type="search" placeholder="Search name, email or school" aria-label="Search people">
    <div class="pp-list">${list.map(x => `<details class="pp" data-u="${x.user_id}"><summary>
      <span class="nd-chev" aria-hidden="true"></span>
      <span class="pp-main"><strong>${esc(x.name || x.email)}</strong><span class="hint">${esc(x.email)}${x.phone ? " · " + esc(x.phone) : ""}</span></span>
      <span class="pill ${STG[x.stage] || "grey"}">${esc(x.stage)}</span></summary>
      <p class="pp-sum">${esc(summary(x))}</p><ol class="pp-tl"><li class="hint">Loading…</li></ol></details>`).join("")}</div>`;
  box.after(sec);
  sec.querySelectorAll("details.pp").forEach(d => d.addEventListener("toggle", async () => {
    if (!d.open || d.dataset.loaded) return; d.dataset.loaded = "1";
    const { data, error } = await sb.rpc("admin_person_timeline", { target: d.dataset.u });
    d.querySelector(".pp-tl").innerHTML = error ? `<li class="notice">${esc(friendly(error))}</li>`
      : (data || []).map(e => `<li><time>${esc(when(e.at))}</time><span>${esc(e.what)}</span></li>`).join("") || `<li class="hint">Nothing yet.</li>`;
  }));
  const find = sec.querySelector(".pp-find");
  find.oninput = () => { const q = find.value.trim().toLowerCase(); sec.querySelectorAll("details.pp").forEach(d => { d.hidden = q && !d.textContent.toLowerCase().includes(q); }); };
  box.querySelectorAll("[data-goto]").forEach(b => b.onclick = () => { const d = sec.querySelector(`details.pp[data-u="${b.dataset.goto}"]`); if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); } });
}

async function viewAdmin(){
  if (!onRoot()) { location.href = siteUrl("/admin"); return; }
  if (!user) return go("/signin?next=/admin");
  document.title = "Admin · " + BN + "";
  if (!roles.admin) {
    $app.innerHTML = `<section class="card narrow"><span class="eyebrow">Admin</span><h1 class="page-h">This page is for the ${BN} admin</h1>
      <p class="muted m0">You're signed in as <strong>${esc(user.email || "")}</strong>, which isn't an admin account. Sign out (top right) and sign in with the admin email.</p></section>`;
    return;
  }
  $app.innerHTML = LOADING;
  if (roles.fullAdmin) await sb.rpc("admin_purge_deleted").then(() => {}, () => {});   // schools deleted over 30 days ago go for good
  const [{ data, error }, appl] = await Promise.all([sb.rpc("admin_groups"), sb.rpc("admin_applicants")]);
  if (error) { $app.innerHTML = `<p class="notice">${esc(friendly(error))}</p>`; return; }
  if (data) data.people = appl.data || [];
  $app.innerHTML = `<section class="dash-head">
      ${MARK}
      <div class="dash-title"><span class="eyebrow">Admin</span><h1 class="page-h">${BN} admin</h1>
        <p class="muted m0">Signed in as ${esc(user.email || "")}</p></div>
      <div class="row dash-tools">${link("/account", user.user_metadata?.has_password ? "Change password" : "Set password", "btn ghost small")}</div></section>
    <div id="pane" class="stack"></div>`;
  tApprove(document.getElementById("pane"), data || [], viewAdmin);
  if (!roles.fullAdmin) return;      // approvers stop here: they see the schools to approve, nothing else
  adminWatch(document.getElementById("pane"));
  adminPractice(document.getElementById("pane"), (data || []).filter(x => x.approved));
  adminLog(document.getElementById("pane"));
  // Who has signed up: totals, every account, every student
  const [accR, stuR, remR, rolR, tstR] = await Promise.all([sb.rpc("admin_accounts"), sb.rpc("admin_students"), sb.rpc("admin_removed_accounts"), sb.rpc("admin_account_roles"), sb.rpc("admin_test_accounts")]);
  const tests = tstR.error ? null : (tstR.data || []);   // stage 43
  const roleOf = new Map((rolR.error ? [] : rolR.data || []).map(r => [(r.email || "").toLowerCase(), r.roles]));   // stage 35
  const pane = document.getElementById("pane"); if (!pane || accR.error || stuR.error) return;
  const removed = remR.error ? [] : (remR.data || []), remSet = new Set(removed.map(r => (r.email || "").toLowerCase()));
  const acc = (accR.data || []).filter(a => !remSet.has((a.email || "").toLowerCase())), stu = stuR.data || [], groups = data || [];
  const day = d => d ? new Date(d).toLocaleDateString(undefined, { day:"numeric", month:"short", year:"numeric" }) : "";
  const reg = stu.filter(x => x.status === "active"), wait = stu.filter(x => PENDING.includes(x.status));
  const kind = a => [a.groups ? "Teacher" : "", a.students ? `Parent / student (${a.students})` : ""].filter(Boolean).join(" · ") || "Signed up only";
  const csv = rows => rows.map(r => r.map(c => `"${String(c == null ? "" : c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const tiles = document.createElement("div"); tiles.className = "tiles";
  tiles.innerHTML = `<div class="tile"><b>${acc.length}</b><span>Accounts</span></div>
      <div class="tile"><b>${acc.filter(a => a.groups).length}</b><span>Teachers</span></div>
      <div class="tile"><b>${reg.length}</b><span>Students registered</span></div>
      <div class="tile"><b>${wait.length}</b><span>Students waiting</span></div>`;
  pane.before(tiles);
  const sec = document.createElement("section"); sec.className = "card";
  sec.innerHTML = `<h2>Who has signed up</h2>
    <details class="sub node ov-node"><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.people}<span class="nd-t">Accounts</span><span class="ov-n has">${acc.length}</span></summary>
      <div class="nd-body"><div class="row"><button class="btn small ghost" type="button" id="ad-copy-acc">Copy as a list</button></div>
      <ul class="ad-list">${acc.map(a => `<li><strong>${esc(a.email)}</strong>
        <span>${roleOf.size ? esc(roleOf.get((a.email || "").toLowerCase()) || "No school or class yet") : kind(a) + (a.groups ? ` · ${groups.filter(x => x.owner_email === a.email).map(x => esc(x.name)).join(", ")}` : "")}${a.confirmed ? "" : ` <span class="pill wait">Email not confirmed</span>`}</span>
        <span class="hint">Signed up ${day(a.created_at)} · last sign-in ${day(a.last_sign_in_at) || "never"}</span>
        ${(a.email || "").toLowerCase() === (user.email || "").toLowerCase() ? `<span class="pill ok">You (admin)</span>` : remR.error ? "" : `<details class="ad-rm"><summary>Remove account</summary>
          <p class="hint m0">They are signed out and can't sign in. You can restore it for 30 days; after that it is deleted for good.</p>
          <label>Type the email to confirm<input type="email" autocomplete="off" data-rm-in="${esc(a.email)}"></label>
          <button class="btn small danger" type="button" data-rm="${esc(a.email)}" disabled>Remove account</button><div data-rm-out role="status"></div></details>`}</li>`).join("")}</ul>
      <div id="ad-out" role="status"></div></div></details>
    ${removed.length ? `<details class="sub node ov-node" open><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.people}<span class="nd-t">Removed accounts</span><span class="ov-n has">${removed.length}</span></summary>
      <div class="nd-body"><ul class="ad-list">${removed.map(r => { const left = Math.max(0, Math.ceil((new Date(r.restore_until) - Date.now()) / 864e5));
        return `<li><strong>${esc(r.email)}</strong><span class="hint">Removed ${day(r.removed_at)} · ${left ? `${left} day${left === 1 ? "" : "s"} left to restore` : "will be deleted for good"}</span>
        <div class="row"><button class="btn small" type="button" data-restore-acc="${esc(r.email)}">Restore</button></div><div data-rs-out role="status"></div></li>`; }).join("")}</ul></div></details>` : ""}
    ${tests ? `<details class="sub node ov-node" id="ad-tests" ${/#tests/.test(location.hash) ? "open" : ""}><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.gear}<span class="nd-t">Test accounts</span><span class="ov-n has">${tests.length}</span></summary>
      <div class="nd-body"><p class="hint m0">Emails you use to test the app. Only these can be erased for good, with their schools, classes and students, so you can sign up again and start fresh. Real accounts can't be erased here.</p>
      <ul class="ad-list">${tests.map(x => `<li><strong>${esc(x.email)}</strong><span class="hint">${x.signed_up ? `Has an account${x.schools ? " · school: " + esc(x.schools) : ""}` : "No account now: ready to sign up as new"}</span>
        <div class="row">${x.signed_up ? `<details class="ad-rm"><summary>Erase and start again</summary>
          <p class="hint m0">Erases this account for good, with its schools, classes, students and practice. It can't be undone.</p>
          <label>Type the email to confirm<input type="email" autocomplete="off" data-er-in="${esc(x.email)}"></label>
          <button class="btn small danger" type="button" data-er="${esc(x.email)}" disabled>Erase for good</button><div data-er-out role="status"></div></details>` : ""}
          <button class="btn tiny ghost" type="button" data-unt="${esc(x.email)}">Not a test account</button></div></li>`).join("") || `<li class="hint">No test accounts yet.</li>`}</ul>
      <form class="row" id="ad-tadd"><label class="sr" for="ad-temail">Email</label><input id="ad-temail" type="email" required maxlength="120" placeholder="test email, e.g. raavanaabowling@gmail.com"><button class="btn small" type="submit">Mark as test account</button></form>
      <div id="ad-tout" role="status"></div></div></details>` : ""}
    <details class="sub node ov-node"><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.check}<span class="nd-t">Students</span><span class="ov-n has">${stu.length}</span></summary>
      <div class="nd-body"><div class="row"><button class="btn small ghost" type="button" id="ad-copy-stu">Copy as a list</button></div>
      <ul class="ad-list">${stu.map(x => `<li><strong>${esc(x.first_name)} <span class="pill ${STATUS[x.status]?.cls || "grey"}">${STATUS[x.status]?.label || esc(x.status)}</span></strong>
        <span>${esc(x.class_name)} · ${esc(x.group_name)} · ${esc(x.teacher_name)}</span>
        <span class="hint">${x.is_adult ? "Adult" : "Child"}${x.email ? " · " + esc(x.email) : ""} · added ${day(x.created_at)}</span></li>`).join("") || `<li>No students yet.</li>`}</ul></div></details>`;
  pane.after(sec);
  // Remove an account: type the email, then tap. Restorable for 30 days (stage 33); runs a school → refused until the school is deleted.
  sec.querySelectorAll("[data-rm-in]").forEach(inp => { const b = inp.closest(".ad-rm").querySelector("[data-rm]");
    inp.oninput = () => { b.disabled = inp.value.trim().toLowerCase() !== inp.dataset.rmIn.toLowerCase(); }; });
  sec.querySelectorAll("[data-rm]").forEach(b => b.onclick = async () => {
    const box = b.closest(".ad-rm"), out = box.querySelector("[data-rm-out]"), typed = box.querySelector("[data-rm-in]").value;
    b.disabled = true;
    const { error } = await sb.rpc("admin_remove_account", { target_email: b.dataset.rm, confirm_email: typed });
    if (error) { b.disabled = false; out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    viewAdmin();
  });
  // Test accounts (stage 43): mark an email, then erase: open, type the email, tap Erase. Three steps, as SURESH asked for deletions.
  const tOut = m => { const o = document.getElementById("ad-tout"); if (o) o.innerHTML = m ? `<div class="notice">${esc(m)}</div>` : ""; };
  const tAgain = () => { location.hash = "tests"; viewAdmin(); };
  const tf = document.getElementById("ad-tadd");
  if (tf) tf.onsubmit = async e => { e.preventDefault(); const b = tf.querySelector("button"); b.disabled = true;
    const { error } = await sb.rpc("admin_set_test_account", { target_email: val("ad-temail"), is_test: true });
    b.disabled = false; if (error) return tOut(friendly(error)); tAgain(); };
  sec.querySelectorAll("[data-unt]").forEach(b => b.onclick = async () => { b.disabled = true;
    const { error } = await sb.rpc("admin_set_test_account", { target_email: b.dataset.unt, is_test: false });
    if (error) { b.disabled = false; return tOut(friendly(error)); } tAgain(); });
  sec.querySelectorAll("[data-er-in]").forEach(inp => { const b = inp.closest(".ad-rm").querySelector("[data-er]");
    inp.oninput = () => { b.disabled = inp.value.trim().toLowerCase() !== inp.dataset.erIn.toLowerCase(); }; });
  sec.querySelectorAll("[data-er]").forEach(b => b.onclick = async () => {
    const box = b.closest(".ad-rm"), typed = box.querySelector("[data-er-in]").value; b.disabled = true;
    const { error } = await sb.rpc("admin_erase_test_account", { target_email: b.dataset.er, confirm_email: typed });
    if (error) { b.disabled = false; box.querySelector("[data-er-out]").innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    tAgain(); });
  sec.querySelectorAll("[data-restore-acc]").forEach(b => b.onclick = async () => {
    b.disabled = true;
    const { error } = await sb.rpc("admin_restore_account", { target_email: b.dataset.restoreAcc });
    if (error) { b.disabled = false; b.closest("li").querySelector("[data-rs-out]").innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    viewAdmin();
  });
  // Delete an account: first tap asks, second tap deletes. Their school, classes, students and practice go with it.
  sec.querySelectorAll("[data-del-acc]").forEach(b => b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to delete for good"; b.classList.add("sure"); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Delete account"; b.classList.remove("sure"); } }, 5000); return; }
    b.disabled = true;
    const { error } = await sb.rpc("admin_delete_account", { target_email: b.dataset.delAcc });
    if (error) { b.disabled = false; document.getElementById("ad-out").innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    viewAdmin();
  });
  document.getElementById("ad-copy-acc").onclick = e => copy(csv([["Email", "Who", "Signed up", "Last sign-in"], ...acc.map(a => [a.email, kind(a), day(a.created_at), day(a.last_sign_in_at)])]), e.currentTarget);
  document.getElementById("ad-copy-stu").onclick = e => copy(csv([["Student", "Adult or child", "Class", "Group", "Teacher", "Status", "Email", "Added"], ...stu.map(x => [x.first_name, x.is_adult ? "Adult" : "Child", x.class_name, x.group_name, x.teacher_name, STATUS[x.status]?.label || x.status, x.email, day(x.created_at)])]), e.currentTarget);
}

/* ---- Students ---- */
function tStudents(pane, g, D, again){
  let classFilter = "all";
  const picked = new Set();
  pane.innerHTML = `<section class="card">
    <div class="row between"><h2>Students</h2><div class="row">
      ${D.classes.length > 1 ? `<label class="sr" for="sf">Show class</label><select id="sf"><option value="all">All classes</option>${D.classes.map(k => `<option value="${k.id}">${esc(k.name)}</option>`).join("")}</select>` : ""}
</div></div>
    ${D.classes.length ? "" : `<p class="notice m0">Add a class first, then add students to it. ${link("/teacher/classes", "Add a class", "")}</p>`}
    <form id="add-form" class="add-form" hidden>
      <h3>Add a student</h3>
      <fieldset class="choice"><legend>The student is</legend>
        <label class="check" for="ns-child"><input type="radio" name="ns-who" id="ns-child" checked>A child (under 18)</label>
        <label class="check" for="ns-adult"><input type="radio" name="ns-who" id="ns-adult">An adult (18 or over)</label></fieldset>
      <div class="two"><label for="ns-class">Class<select id="ns-class">${D.classes.map(k => `<option value="${k.id}">${esc(k.name)} · ${DAYS[k.day_of_week]}</option>`).join("")}</select></label>
        <label for="ns-name">Student's name<input id="ns-name" required maxlength="40" autocomplete="off"></label></div>
      <div class="two" id="ns-pname-wrap"><label for="ns-pfirst">Parent's first name<input id="ns-pfirst" maxlength="40" autocomplete="off"></label>
        <label for="ns-plast">Parent's last name<input id="ns-plast" maxlength="40" autocomplete="off"></label></div>
      <div class="two"><label for="ns-phone"><span id="ns-phone-l">Parent's mobile (WhatsApp or text)</span><input id="ns-phone" type="tel" inputmode="tel" maxlength="20" pattern="[+]?[0-9 ().\\-]{7,20}" placeholder="416 555 0100"></label>
        <label for="ns-email"><span id="ns-email-l">Parent's email</span><input id="ns-email" type="email" maxlength="120"></label></div>
      <p class="hint m0" id="ns-hint">You'll send the parent a registration link. If the parent already uses ${BN} with this email, they can also approve it in the app. The child joins once the parent approves. Add a mobile number or an email.</p>
      <div class="row"><button class="btn" type="submit">Add student</button><button class="btn ghost" type="button" id="ns-cancel">Cancel</button></div>
      <div id="ns-out" role="status"></div>
    </form>
    <div id="sel-bar" class="sel-bar" hidden><span id="sel-n"></span><span class="sel-acts"><button class="btn small" type="button" id="sel-msg">Message</button><button class="btn small danger-solid" type="button" id="sel-del">Delete</button><button class="btn small ghost light" type="button" id="sel-clear">Clear</button></span></div>
    <div id="sel-out" role="status"></div>
    <form id="sel-compose" class="compose" hidden><label for="sel-text">Message to <span id="sel-who"></span></label>
      <textarea id="sel-text" rows="3" maxlength="2000" required></textarea>
      <div class="row"><button class="btn small" type="submit">Send</button><button class="btn small ghost" type="button" id="sel-cancel">Cancel</button></div><div class="out" role="status"></div></form>
    <div id="s-list"></div></section>`;
  pane.insertAdjacentHTML("afterbegin", requestsCard(D) + classLinksCard(g, D));
  wireRequests(pane, D, again); wireClassLinks(pane, g, D, again);
  ensurePosters(g, D);   // each class's link preview poster
  const form = document.getElementById("add-form"), list = document.getElementById("s-list");
  const setWho = () => { const adult = document.getElementById("ns-adult").checked;
    document.getElementById("ns-pname-wrap").hidden = adult;
    document.getElementById("ns-phone-l").textContent = adult ? "Student's mobile (WhatsApp or text)" : "Parent's mobile (WhatsApp or text)";
    document.getElementById("ns-email-l").textContent = adult ? "Student's email" : "Parent's email";
    document.getElementById("ns-hint").textContent = adult ? "You'll send a registration link. Adults fill in the form and agree for themselves." : `You'll send the parent a registration link. If the parent already uses ${BN} with this email, they can also approve it in the app. The child joins once the parent approves. Add a mobile number or an email.`; };
  form.querySelectorAll('input[name="ns-who"]').forEach(r => r.onchange = setWho);
  if (TEACHER_ADDS && /[?&]add=1/.test(location.search) && D.classes.length) { form.hidden = false; form.scrollIntoView({ block: "start" }); document.getElementById("ns-name").focus({ preventScroll: true }); }
  document.getElementById("ns-cancel").onclick = () => { form.reset(); setWho(); form.hidden = true; history.replaceState(null, "", location.pathname); };
  form.onsubmit = async e => {
    e.preventDefault(); const out = document.getElementById("ns-out"), adult = document.getElementById("ns-adult").checked;
    const phone = val("ns-phone") || null, email = val("ns-email") || null;
    if (!adult && !phone && !email) { out.innerHTML = `<div class="notice">Please add the parent's mobile number or email, so you can send the registration link.</div>`; return; }
    const b = form.querySelector("button[type=submit]"); b.disabled = true;
    const { data: s, error } = await sb.from("students").insert({ class_id: val("ns-class"), first_name: val("ns-name"), is_adult: adult,
      contact_name: adult ? null : ([val("ns-pfirst"), val("ns-plast")].filter(Boolean).join(" ") || null), contact_phone: phone, contact_email: email }).select().single();
    b.disabled = false;
    if (error) { out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    if (g.approved) openInvite(s, adult ? "join" : "consent", g, D.classOf(s.class_id), again); else again();
  };
  const bar = document.getElementById("sel-bar"), comp = document.getElementById("sel-compose");
  const delBtn = document.getElementById("sel-del"), msgBtn = document.getElementById("sel-msg"), selOut = document.getElementById("sel-out");
  const activePicked = () => D.studs.filter(s => picked.has(s.id) && s.status === "active");
  const updBar = () => { bar.hidden = !picked.size; document.getElementById("sel-n").textContent = `${picked.size} selected`;
    const act = activePicked(); msgBtn.hidden = !act.length; msgBtn.textContent = act.length === picked.size ? "Message" : `Message ${act.length} registered`;
    delBtn.dataset.sure = ""; delBtn.textContent = "Delete";
    const all = list.querySelector("#sel-all"); if (all) all.checked = picked.size && list.querySelectorAll("[data-pick]").length === picked.size;
    document.getElementById("sel-who").textContent = act.map(s => s.first_name).join(", "); };
  const clearPicks = () => { picked.clear(); list.querySelectorAll("input[type=checkbox]").forEach(c => c.checked = false); updBar(); };
  document.getElementById("sel-clear").onclick = clearPicks;
  delBtn.onclick = async () => {
    const names = D.studs.filter(s => picked.has(s.id)), nAct = names.filter(s => s.status === "active").length;
    if (!delBtn.dataset.sure) { delBtn.dataset.sure = "1"; delBtn.textContent = `Tap again to delete ${picked.size}`;
      selOut.innerHTML = `<div class="notice">This deletes ${names.map(s => esc(s.first_name)).join(", ")}${nAct ? `, including ${nAct === 1 ? "one registered student's" : nAct + " registered students'"} practice record, chat and notes` : ""}. It can't be undone.</div>`; return; }
    delBtn.disabled = true;
    const { error } = await sb.from("students").delete().in("id", [...picked]);
    delBtn.disabled = false;
    if (error) { selOut.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    again();
  };
  document.getElementById("sel-msg").onclick = () => { comp.hidden = false; document.getElementById("sel-text").focus(); };
  document.getElementById("sel-cancel").onclick = () => { comp.hidden = true; };
  comp.onsubmit = async e => {
    e.preventDefault(); const out = comp.querySelector(".out"), b = comp.querySelector("button"); b.disabled = true;
    const { data: n, error } = await sb.rpc("message_students", { student_ids: activePicked().map(s => s.id), body: val("sel-text") });
    b.disabled = false;
    if (error) { out.innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    out.innerHTML = `<div class="notice ok">Sent to ${n} student${n === 1 ? "" : "s"}. They'll see it in their chat.</div>`;
    document.getElementById("sel-text").value = ""; clearPicks();
    setTimeout(() => { comp.hidden = true; out.innerHTML = ""; }, 2500);
  };
  const draw = () => {
    const rows = D.studs.filter(s => s.status !== "requested" && (classFilter === "all" || s.class_id === classFilter));
    list.innerHTML = rows.length ? `<label class="sel-all" for="sel-all"><input type="checkbox" id="sel-all"> Select all${classFilter === "all" ? "" : " in this class"}</label><ul class="slist">${rows.map(s => { const k = D.classOf(s.class_id), w = s.status === "active" ? D.weekOf(s.id, k) : null, nx = nextStep(s);
        return `<li><input type="checkbox" data-pick="${s.id}" aria-label="Select ${esc(s.first_name)}" ${picked.has(s.id) ? "checked" : ""}>
          <a href="/teacher/students/${s.id}" data-link class="sl-main">${avatar(s.first_name, 36)}<span><strong>${esc(s.first_name)}</strong>${s.is_adult ? ` <span class="hint">adult</span>` : ""}${D.recNew && D.recNew[s.id] ? ` <span class="pill new">${D.recNew[s.id]} new recording${D.recNew[s.id] === 1 ? "" : "s"}</span>` : ""}
            <span class="hint sl-sub">${esc(k.name)}${w ? ` · ${w.n} of 6 days · ${fmtMins(w.m)}` : ""}</span></span></a>
          <span class="sl-side">${statusPill(s)}<span class="sl-acts">${nx && g.approved ? `<button class="btn tiny" type="button" data-inv="${s.id}">${nx.label}</button>` : ""}<button class="btn tiny ghost icon-only" type="button" data-mg="${s.id}" aria-label="Manage ${esc(s.first_name)}" title="Withdraw or delete">⋯</button></span></span></li>`; }).join("")}</ul>
      <p class="hint m0">Tick students to message or delete them together. Tap a name for their report, or ⋯ for one student.</p>`
      : `<div class="empty">No students yet. Add your first one above.</div>`;
    list.querySelectorAll("[data-pick]").forEach(c => c.onchange = () => { c.checked ? picked.add(c.dataset.pick) : picked.delete(c.dataset.pick); selOut.innerHTML = ""; updBar(); });
    const sa = document.getElementById("sel-all");
    if (sa) sa.onchange = () => { list.querySelectorAll("[data-pick]").forEach(c => { c.checked = sa.checked; sa.checked ? picked.add(c.dataset.pick) : picked.delete(c.dataset.pick); }); selOut.innerHTML = ""; updBar(); };
    list.querySelectorAll("[data-inv]").forEach(b => b.onclick = () => { const s = D.studs.find(x => x.id === b.dataset.inv); openInvite(s, nextStep(s).which, g, D.classOf(s.class_id), again); });
    list.querySelectorAll("[data-mg]").forEach(b => b.onclick = () => openManage(D.studs.find(x => x.id === b.dataset.mg), g, D, again));
  };
  const sf = document.getElementById("sf"); if (sf) sf.onchange = () => { classFilter = sf.value; draw(); };
  draw();
}

/* ---- Workshops (stage27.sql): one-off events beside the weekly classes ---- */
const ymdDate = y => new Date(y + "T00:00:00");
const wsWhen = k => { const a = ymdDate(k.on_date), b = k.end_date && k.end_date !== k.on_date ? ymdDate(k.end_date) : null;
  return shortDate(a) + (b ? " to " + shortDate(b) : "") + " · " + fmtTime(k.start_time); };
const wsLen = m => m >= 60 ? (m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`) : `${m} min`;
const wsText = (g, k, teacher) => `${g.name}: ${k.name}${teacher ? " with " + teacher : ""}\n${wsWhen(k)}${k.place ? ", " + k.place : ""}\n\nTo sign up on ${BN}, open this link, sign in with your personal email and add your child (or yourself, if you are 18 or over):\n${classLinkUrl(k)}\n\nWe will confirm your place.`;
async function tWorkshops(pane, g, D, again){
  const own = !g.staff && !g.adminView;
  const tj = own && feat(g, "team") ? ((await sb.from("staff").select("id,name,user_id,confirmed,role").eq("group_id", g.id).eq("role", "teacher").order("created_at")).data || []) : [];
  const tName = k => { const t = tj.find(r => r.id === k.teacher_staff) || tj.find(r => r.user_id && r.user_id === k.teacher_id); return t ? t.name : (g.staff ? g.staff.name : g.teacher_name); };
  const todayY = ymd(today0());
  const up = D.workshops.filter(k => (k.end_date || k.on_date) >= todayY), past = D.workshops.filter(k => (k.end_date || k.on_date) < todayY).reverse();
  const form = (k = {}) => { const p = k.id ? "we" : "nw";
    return `<form id="${p}-${k.id || "new"}" class="stack ws-form" data-ws="${k.id || ""}" novalidate>
      <label for="${p}-name-${k.id || 0}">Workshop name<input id="${p}-name-${k.id || 0}" data-f="name" required minlength="2" maxlength="80" value="${esc(k.name || "")}" placeholder="For example: Silambam weekend workshop"></label>
      <div class="two"><label>Date<input type="date" data-f="on_date" required value="${k.on_date || ""}"></label>
        <label>Last day <span class="hint">(only if it runs several days)</span><input type="date" data-f="end_date" value="${k.end_date || ""}"></label></div>
      <div class="two"><label>Starts at<input type="time" data-f="start_time" required value="${(k.start_time || "10:00").slice(0, 5)}"></label>
        <label>How long<select data-f="duration_min">${[60, 90, 120, 180, 240, 300, 360, 480].map(m => `<option value="${m}" ${(k.duration_min || 120) === m ? "selected" : ""}>${wsLen(m)}</option>`).join("")}</select></label></div>
      <label>Place<input data-f="place" maxlength="160" value="${esc(k.place || "")}" placeholder="Hall address, or Online"></label>
      <label>Details <span class="hint">(optional; any language)</span><textarea data-f="details" maxlength="2000" placeholder="What people will learn, what to bring, who it is for, fee if any.">${esc(k.details || "")}</textarea></label>
      <div class="two"><label>Places <span class="hint">(optional; leave empty for no limit)</span><input type="number" data-f="seats" min="1" max="1000" value="${k.seats || ""}"></label>
        ${tj.length ? `<label>Teacher<select data-f="teacher"><option value="">${esc(g.teacher_name || "Me")} (me)</option>${tj.map(r => `<option value="${r.id}" ${k.teacher_staff === r.id ? "selected" : ""}>${esc(r.name)}${teacherState(r)}</option>`).join("")}</select></label>` : "<span></span>"}</div>
      <div class="row"><button class="btn" type="submit">${k.id ? "Save changes" : "Add workshop"}</button>${k.id ? `<button class="btn ghost" type="button" data-wdel="${k.id}">Delete workshop</button>` : ""}<span class="hint" data-out role="status"></span></div></form>`; };
  const card = (k, isPast) => {
    const ss = D.wstuds.filter(s => s.class_id === k.id), act = ss.filter(s => s.status === "active"), rq = ss.filter(s => s.status === "requested");
    const t = tName(k);
    return `<li class="ws-item${isPast ? " past" : ""}"><details class="ci-body" ${!isPast && (rq.length || up.length === 1) ? "open" : ""}>
      <summary class="ws-head"><span class="ws-chev" aria-hidden="true"></span>
        <div class="ci-title"><h3>${esc(k.name)}</h3><span class="ci-when">${wsWhen(k)} · ${wsLen(k.duration_min)}${k.place ? " · " + esc(k.place) : ""}</span>
        <span class="ci-when">${t ? "Teacher: " + esc(t) + " · " : ""}<strong>${act.length}${k.seats ? " of " + k.seats : ""}</strong> signed up${rq.length ? ` · <strong class="ws-ask">${rq.length} asking</strong>` : ""}</span></div></summary>
      <div class="stack ws-in">
        ${k.details ? `<p class="ws-details m0">${esc(k.details)}</p>` : ""}
        ${!isPast ? `<div class="ws-share"><strong>Sign-up link</strong><span class="cl-url">${esc(classLinkUrl(k))}</span>
          <div class="row cl-acts"><a class="btn small wa" target="_blank" rel="noopener" href="${wa(wsText(g, k, t))}">WhatsApp</a>
          <a class="btn small ghost" href="mailto:?subject=${encodeURIComponent(k.name + " · " + g.name)}&body=${encodeURIComponent(wsText(g, k, t))}">Email</a>
          <button class="btn small ghost" type="button" data-wcopy="${k.id}">Copy link</button><button class="btn small ghost" type="button" data-wnew="${k.id}">New link</button><span class="hint" role="status"></span></div></div>` : ""}
        ${rq.length ? `<div class="req-card ws-req"><h4 class="m0">Asking to join</h4><ul class="req-list">${rq.map(s => `<li class="req-row"><div class="req-who">${avatar(s.first_name, 32)}<span><strong>${esc(s.first_name)}</strong>${s.is_adult ? ` <span class="hint">adult</span>` : ""}
            <span class="hint sl-sub">${s.is_adult ? esc(s.contact_email || "") : `parent: ${esc(s.contact_name || "")}${s.contact_email ? ` (${esc(s.contact_email)})` : ""}`} · ${timeAgo(s.created_at)}</span></span></div>
          <div class="row req-acts"><button class="btn small" type="button" data-rq-ok="${s.id}">Approve</button><button class="btn small ghost" type="button" data-rq-no="${s.id}">Decline</button><span class="hint" role="status"></span></div></li>`).join("")}</ul></div>` : ""}
        <div><h4 class="m0">Signed up${act.length ? ` (${act.length})` : ""}${act.some(s => s.contact_email) ? ` <a class="btn small ghost ws-mailall" href="mailto:?bcc=${encodeURIComponent([...new Set(act.map(s => s.contact_email).filter(Boolean))].join(","))}&subject=${encodeURIComponent(k.name)}">Email everyone</a>` : ""}</h4>${act.length ? `<ul class="bd-names ws-who">${act.map(s => `<li>${avatar(s.first_name, 26)}<span>${esc(s.first_name)}${s.is_adult ? "" : ` <span class="hint">· ${esc(s.contact_name || "parent")}</span>`}</span></li>`).join("")}</ul>` : `<p class="muted m0">Nobody yet. Share the sign-up link.</p>`}</div>
        ${own ? `<details class="ws-edit"><summary>Edit or delete</summary>${form(k)}</details>` : ""}
      </div></details></li>`; };
  pane.innerHTML = `<section class="card stack"><div class="row between"><h2 class="m0">Workshops</h2></div>
      <p class="muted m0">One-off events: a date, a place and a sign-up link. People sign up with the link and you approve them, the same way as classes.</p>
      ${own ? `<details id="ws-add" class="ws-add" ${!D.workshops.length || /[?&]add=1/.test(location.search) ? "open" : ""}><summary class="btn with-ico">${FOLDER_ADD}<span>Add a workshop</span></summary><h3 class="m0">Add a workshop</h3>${form()}</details>` : ""}
      ${up.length ? `<ul class="ws-list">${up.map(k => card(k, false)).join("")}</ul>` : D.workshops.length ? "" : `<p class="muted m0">No workshops yet.</p>`}
      ${past.length ? `<details class="ws-past"><summary>Past workshops (${past.length})</summary><ul class="ws-list">${past.map(k => card(k, true)).join("")}</ul></details>` : ""}
    </section>`;
  wireRequests(pane, D, again);
  pane.querySelectorAll("form.ws-form").forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const out = f.querySelector("[data-out]"), b = f.querySelector("button[type=submit]"), v = n => (f.querySelector(`[data-f="${n}"]`) || {}).value || "";
    if (v("name").trim().length < 2) { out.textContent = "Please type the workshop name."; return; }
    if (!v("on_date")) { out.textContent = "Please pick the date."; return; }
    if (v("end_date") && v("end_date") < v("on_date")) { out.textContent = "The last day can't be before the first day."; return; }
    const tr = tj.find(r => r.id === v("teacher"));
    const row = { name: v("name").trim(), kind: "workshop", on_date: v("on_date"), end_date: v("end_date") && v("end_date") !== v("on_date") ? v("end_date") : null,
      day_of_week: ymdDate(v("on_date")).getDay(), start_time: v("start_time") || "10:00", duration_min: +v("duration_min") || 120,
      place: v("place").trim() || null, details: v("details").trim() || null, seats: v("seats") ? Math.max(1, Math.min(1000, +v("seats"))) : null,
      ...(tj.length ? { teacher_staff: tr ? tr.id : null, teacher_id: tr && tr.user_id ? tr.user_id : null } : {}) };
    b.disabled = true;
    const { error } = f.dataset.ws ? await sb.from("classes").update(row).eq("id", f.dataset.ws) : await sb.from("classes").insert({ ...row, group_id: g.id });
    b.disabled = false;
    if (error) { out.textContent = friendly(error); return; }
    if (/[?&]add=1/.test(location.search)) history.replaceState(history.state, "", location.pathname);
    again();
  });
  pane.querySelectorAll("[data-wdel]").forEach(b => b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again: delete it and its sign-ups"; return; }
    const { error } = await sb.from("classes").delete().eq("id", b.dataset.wdel);
    if (error) { b.parentElement.querySelector("[data-out]").textContent = friendly(error); return; }
    again();
  });
  pane.querySelectorAll("[data-wcopy]").forEach(b => b.onclick = async () => { const k = D.workshops.find(x => x.id === b.dataset.wcopy), o = b.parentElement.querySelector("[role=status]");
    try { await navigator.clipboard.writeText(classLinkUrl(k)); o.textContent = "Copied"; } catch (e) { o.textContent = classLinkUrl(k); } });
  pane.querySelectorAll("[data-wnew]").forEach(b => b.onclick = async () => { const o = b.parentElement.querySelector("[role=status]");
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again: old link stops"; return; }
    b.disabled = true; const { error } = await sb.rpc("new_class_link", { class: b.dataset.wnew });
    if (error) { b.disabled = false; o.textContent = friendly(error); return; } again(); });
}

/* Workshop sign-up page: no account needed (stage28.sql). Form first, then the details. */
function workshopSignup(code, k, fullNote){
  document.title = k.class_name + " · " + k.group_name;
  const det = String(k.details || "");
  const page = (det.match(/https?:\/\/[^\s]+\/w\/[a-z0-9-]+\/?/i) || [])[0];
  const more = page ? `<a href="${esc(location.origin + new URL(page).pathname)}">Workshop details</a>`
    : det ? `<details class="ws-more"><summary>Workshop details</summary><p class="ws-details m0">${esc(det)}</p></details>` : "";
  $app.innerHTML = `<section class="ws-page ws-compact">
    <div class="ws-hero" id="ws-hero" role="img" aria-label="A carved stone temple courtyard at sunrise"></div>
    <div class="card ws-sheet stack" id="ws-sheet">
      ${page ? `<div class="ws-orgs" hidden><span class="hint">Organized by</span><img id="ws-orgs-img" src="${esc(new URL(page).pathname.replace(/\/?$/, "/"))}organizers.png" alt="Organizers"></div>` : ""}
      <div><span class="eyebrow ws-eb">Workshop · ${esc(k.group_name)}</span>
      <h1 class="page-h ws-h1">${esc(k.class_name)}</h1>
      <p class="ws-facts m0"><strong>${wsWhen(k)}</strong>${k.place ? ` · ${esc(k.place)}` : ""}</p></div>
      ${fullNote}
      <form id="wsf" class="stack ws-signup" novalidate>
        <label for="wsf-name">Your name<input id="wsf-name" autocomplete="name" maxlength="80" required></label>
        <label for="wsf-email">Email<input id="wsf-email" type="email" autocomplete="email" maxlength="120" required></label>
        <label for="wsf-phone"><span>Mobile <span class="hint">(optional)</span></span><input id="wsf-phone" type="tel" autocomplete="tel" maxlength="20"></label>
        <fieldset class="choice ws-who"><legend>Who is coming?</legend>
          <label class="check" for="wsf-me"><input type="checkbox" id="wsf-me" checked>Me</label>
          <label class="check" for="wsf-kids"><input type="checkbox" id="wsf-kids">My child (under 18)</label></fieldset>
        <div id="wsf-kidbox" class="stack" hidden style="gap:8px">
          <label for="wsf-k0">Child's name<input id="wsf-k0" data-kid maxlength="40" autocomplete="off"></label>
          <button class="btn small ghost" type="button" id="wsf-add" style="width:max-content">+ Add another child</button></div>
        <label class="check" for="wsf-agree"><input type="checkbox" id="wsf-agree"><span id="wsf-agree-t"></span></label>
        <button class="btn" type="submit">Register</button>
        <div id="wsf-out" role="status"></div>
      </form>
      <p class="hint m0 ws-foot">No account needed. ${esc(k.group_name)} will confirm your place.${more ? " " : ""}${page ? more : ""}</p>
      ${page ? "" : more}
    </div></section>`;
  if (page) {   // this workshop's own header art (its poster's title, tree and temple arch), if its page folder has one
    const hu = new URL(page).pathname.replace(/\/?$/, "/") + "hero.jpg", im = new Image();
    im.onload = () => { const h = document.getElementById("ws-hero"), s = document.getElementById("ws-sheet"); if (!h || !s) return;
      h.style.backgroundImage = `url("${hu}")`; h.classList.add("art"); h.setAttribute("aria-label", k.class_name); s.classList.add("has-art"); };
    im.src = hu;
    const bu = hu.replace(/hero\.jpg$/, "backdrop.jpg"), bm = new Image();   // the poster's tree and temple arch, barely there behind the page
    bm.onload = () => { if (!document.getElementById("ws-sheet")) return; document.body.style.setProperty("--ws-bg", `url("${bu}")`); document.body.classList.add("ws-art"); };
    bm.src = bu;
  }
  const orgImg = document.getElementById("ws-orgs-img");   // organizers' logos, only if this workshop's page folder has them
  if (orgImg) { const show = () => { orgImg.parentNode.hidden = false; };
    if (orgImg.complete && orgImg.naturalWidth) show(); else { orgImg.onload = show; orgImg.onerror = () => orgImg.parentNode.remove(); } }
  const f = document.getElementById("wsf"), out = document.getElementById("wsf-out"), kb = document.getElementById("wsf-kidbox");
  if (user && user.email) document.getElementById("wsf-email").value = user.email;
  let nk = 1;
  document.getElementById("wsf-add").onclick = () => { const i = nk++; document.getElementById("wsf-add").insertAdjacentHTML("beforebegin", `<label for="wsf-k${i}">Child's name<input id="wsf-k${i}" data-kid maxlength="40" autocomplete="off"></label>`); document.getElementById("wsf-k" + i).focus(); };
  const sync = () => { const kids = document.getElementById("wsf-kids").checked; kb.hidden = !kids;
    document.getElementById("wsf-agree-t").innerHTML = kids ? `I am the parent or guardian of the children I am signing up, and I agree to the ${legalLink("parent", "Parent Consent")}.` : `I agree to the ${legalLink("student", "Student Agreement")}.`; };
  f.addEventListener("change", sync); sync();
  f.onsubmit = async e => {
    e.preventDefault(); out.innerHTML = "";
    const bad = t => { out.innerHTML = `<div class="notice">${esc(t)}</div>`; };
    const name = val("wsf-name"), email = val("wsf-email").toLowerCase(), me = document.getElementById("wsf-me").checked, wantKids = document.getElementById("wsf-kids").checked;
    const kids = wantKids ? [...f.querySelectorAll("[data-kid]")].map(i => i.value.trim()).filter(Boolean) : [];
    if (name.length < 2) return bad("Please type your name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad("Please check the email address.");
    if (emailTypo(email)) return bad(emailTypo(email));
    if (!me && !kids.length) return bad(wantKids ? "Please type your child's name." : "Please choose who is coming.");
    if (!document.getElementById("wsf-agree").checked) return bad("Please tick the box to agree.");
    const b = f.querySelector("button[type=submit]"); b.disabled = true;
    const { data: n, error } = await sb.rpc("workshop_signup", { code, full_name: name, email, phone: val("wsf-phone") || null, me, kids, agree: true });
    b.disabled = false;
    if (error) return bad(friendly(error));
    const who = [me ? "you" : "", ...kids].filter(Boolean);
    // A workshop can have its own details page on this site (a link to /w/... in its details): go there after signing up.
    if (page) { location.href = location.origin + new URL(page).pathname + (n ? "#registered" : "#already"); return; }
    f.outerHTML = `<div class="notice ok stack" style="gap:6px"><strong>${n ? "Thank you, you're on the list." : "You're already signed up."}</strong>
      <span>${n ? `We sent your sign-up for ${esc(who.join(", "))} to ${esc(k.group_name)}. They will confirm your place.` : `${esc(k.group_name)} already has your sign-up.`}</span>
      <span class="hint">${wsWhen(k)}${k.place ? " · " + esc(k.place) : ""}</span></div>`;
  };
}

/* ---- One class link per class: families ask to join, the teacher approves (stage23.sql) ---- */
const classLinkUrl = k => siteUrl("/c/" + k.join_code);
/* Classes are read without their private link (stage 32); class_codes() gives the links this person may share. */
const KCOLS = "id,group_id,name,day_of_week,start_time,duration_min,created_at,rec_max_sec,teacher_id,teacher_staff,kind,on_date,end_date,place,details,seats,auto_join,art_type,art_other,archived_at,join_closed,poster_key";
async function withCodes(gid, list){
  let r = await sb.rpc("class_codes", { gid });
  if (r.error) r = await sb.from("classes").select("id,join_code").eq("group_id", gid);   // before stage 32 is applied
  const m = new Map((r.data || []).map(x => [x.id, x.join_code]));
  (list || []).forEach(k => { if (m.has(k.id)) k.join_code = m.get(k.id); });
  return list;
}
/* A class code shown in two groups of four, e.g. 4AEC 9A9B (typing it with or without the space works). */
const codeShow = c => String(c || "").toUpperCase().replace(/(.{4})(?=.)/g, "$1 ");
const classLinkText = (g, k, teacher) => `*Class registration: ${k.name}*\nTeacher: ${teacher} · ${DAYS[k.day_of_week]}s at ${fmtTime(k.start_time)}\n\nRegister here: ${classLinkUrl(k)}`;
function requestsCard(D){
  const rq = D.studs.filter(s => s.status === "requested"); if (!rq.length) return "";
  return `<section class="card req-card"><h2>Asking to join <span class="count">${rq.length}</span></h2>
    <ul class="req-list">${rq.map(s => `<li class="req-row"><div class="req-who">${avatar(s.first_name, 36)}<span><strong>${esc(s.first_name)}</strong>${s.is_adult ? ` <span class="hint">adult, joining for themselves</span>` : ""}
        <span class="hint sl-sub">${esc(D.classOf(s.class_id).name)} · ${s.is_adult ? esc(s.contact_email || "") : `parent: ${esc(s.contact_name || "")}${s.contact_email ? ` (${esc(s.contact_email)})` : ""}`} · ${timeAgo(s.created_at)}</span></span></div>
      <div class="row req-acts"><button class="btn small" type="button" data-rq-ok="${s.id}">Approve</button><button class="btn small ghost" type="button" data-rq-no="${s.id}">Decline</button><span class="hint" role="status"></span></div></li>`).join("")}</ul>
    <p class="hint m0">Only approve people you know. Decline anyone you don't recognise; they are not told why.</p></section>`;
}
function wireRequests(box, D, again){
  box.querySelectorAll("[data-rq-ok],[data-rq-no]").forEach(b => b.onclick = async () => {
    const ok = !!b.dataset.rqOk, id = b.dataset.rqOk || b.dataset.rqNo, out = b.parentElement.querySelector("[role=status]");
    b.parentElement.querySelectorAll("button").forEach(x => x.disabled = true);
    const { error } = await sb.rpc("answer_join", { student: id, approve: ok });
    if (error) { b.parentElement.querySelectorAll("button").forEach(x => x.disabled = false); out.textContent = friendly(error); return; }
    again();
  });
}
// "Students join right away" (stage 38): on by default, like Google Classroom; the school or the teacher can turn it off.
// Greyed out for now (SURESH, 19 Dec 2026): the teacher approves every student. Set AUTO_JOIN_ON to true to let schools switch it on.
const AUTO_JOIN_ON = false;
const autoHint = on => on ? "On: anyone with the link or code joins straight away. Turn this off to approve each person yourself."
  : AUTO_JOIN_ON ? "Off: you approve each person who joins." : "Off: you approve each person who joins. (Coming later.)";
// Greyed out for now (SURESH, 19 Dec 2026). Set JOIN_CLOSE_ON to true to let schools close joining.
const JOIN_CLOSE_ON = false;
const shutHint = on => !JOIN_CLOSE_ON && !on ? "Off: new students can join with the link or code. (Coming later.)" : on ? "On: the link and code say this class is not taking new students. Students already in the class are not affected." : "Off: new students can join with the link or code.";
function classLinksCard(g, D){
  if (!D.classes.length || !g.approved || g.adminView) return "";
  const teacher = g.staff ? g.staff.name : g.teacher_name;
  const want = (location.search.match(/[?&]invite=([0-9a-f-]{36})/) || [])[1];
  const pick = D.classes.find(k => k.id === want) || D.classes[0];
  return `<section class="card cl-card" id="invite"><h2>Invite students to a class</h2>
    <label for="cl-pick">Class<select id="cl-pick">${D.classes.map(k => `<option value="${k.id}" ${k === pick ? "selected" : ""}>${esc(k.name)} · ${DAYS[k.day_of_week]}s ${fmtTime(k.start_time)}</option>`).join("")}</select></label>
    <p class="muted m0">Send this class's link on WhatsApp or by email, or give families its class code. They add their children, and you approve each one here.</p>
    <ul class="cl-list">${D.classes.map(k => `<li class="cl-row" data-cl="${k.id}" ${k === pick ? "" : "hidden"}><div>
        <span class="cl-code">Class code: <strong>${esc(codeShow(k.join_code))}</strong></span>
        <span class="cl-url">${esc(classLinkUrl(k))}</span></div>
      <div class="row cl-acts"><a class="btn small wa" target="_blank" rel="noopener" href="${wa(classLinkText(g, k, teacher))}">WhatsApp</a>
        <a class="btn small ghost" href="mailto:?subject=${encodeURIComponent("Class registration: " + k.name)}&body=${encodeURIComponent(classLinkText(g, k, teacher))}">Email</a>
        <button class="btn small ghost" type="button" data-cl-copy="${k.id}">Copy link</button>
        <button class="btn small ghost" type="button" data-cl-new="${k.id}">New link</button><span class="hint" role="status"></span></div>
      <label class="check cl-auto" for="cl-auto-${k.id}"><input type="checkbox" id="cl-auto-${k.id}" data-cl-auto="${k.id}"${k.auto_join ? " checked" : ""}${AUTO_JOIN_ON ? "" : " disabled"}>
        <span><strong>Students join right away</strong><span class="hint">${autoHint(k.auto_join)}</span></span></label>
      ${g.staff ? "" : `<label class="check cl-auto" for="cl-shut-${k.id}"><input type="checkbox" id="cl-shut-${k.id}" data-cl-shut="${k.id}"${k.join_closed ? " checked" : ""}${JOIN_CLOSE_ON ? "" : " disabled"}>
        <span><strong>Joining closed</strong><span class="hint">${shutHint(k.join_closed)}</span></span></label>`}</li>`).join("")}</ul>
    <p class="hint m0">New link: the old one stops working. Use it if a link was shared with people outside your class.</p></section>`;
}
function wireClassLinks(box, g, D, again){
  box.querySelectorAll("[data-cl-shut]").forEach(c => c.onchange = async () => {
    const on = c.checked, hint = c.parentElement.querySelector(".hint");
    c.disabled = true; const { error } = await sb.from("classes").update({ join_closed: on }).eq("id", c.dataset.clShut); c.disabled = false;
    if (error) { c.checked = !on; hint.textContent = friendly(error); return; }
    const k = D.classOf(c.dataset.clShut); if (k) k.join_closed = on; hint.textContent = shutHint(on); });
  const pk = box.querySelector("#cl-pick");
  if (pk) { pk.onchange = () => box.querySelectorAll(".cl-row[data-cl]").forEach(li => li.hidden = li.dataset.cl !== pk.value);
    if (/[?&]invite=/.test(location.search)) setTimeout(() => document.getElementById("invite")?.scrollIntoView({ block: "start" }), 50); }
  box.querySelectorAll("[data-cl-auto]").forEach(c => c.onchange = async () => {
    const on = c.checked, hint = c.parentElement.querySelector(".hint");
    c.disabled = true; const { error } = await sb.rpc("set_class_auto_join", { class: c.dataset.clAuto, turn_on: on }); c.disabled = false;
    if (error) { c.checked = !on; hint.textContent = friendly(error); return; }
    const k = D.classOf(c.dataset.clAuto); if (k) k.auto_join = on;
    hint.textContent = autoHint(on); });
  box.querySelectorAll("[data-cl-copy]").forEach(b => b.onclick = async () => { const k = D.classOf(b.dataset.clCopy), out = b.parentElement.querySelector("[role=status]");
    try { await navigator.clipboard.writeText(classLinkUrl(k)); out.textContent = "Copied"; } catch (e) { out.textContent = classLinkUrl(k); } });
  box.querySelectorAll("[data-cl-new]").forEach(b => b.onclick = async () => { const out = b.parentElement.querySelector("[role=status]");
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again: old link stops"; return; }
    b.disabled = true; const { error } = await sb.rpc("new_class_link", { class: b.dataset.clNew });
    if (error) { b.disabled = false; out.textContent = friendly(error); return; }
    again(); });
}

/* The class link page: /c/<code>. Shows the class, then (signed in) who is joining and the consent. */
async function viewClassJoin(code){
  if (!onRoot()) { location.href = siteUrl("/c/" + code); return; }
  $app.innerHTML = LOADING;
  const { data } = await sb.rpc("class_link_info", { code });
  const k = data && data[0];
  if (!k) { $app.innerHTML = `<section class="card narrow stack"><h1 class="page-h">This link is not working</h1><p class="muted m0">The class link may have been changed. Please ask the teacher for the new one.</p></section>`; return; }
  document.title = "Join " + k.class_name + " · " + BN;
  const isWs = k.kind === "workshop";
  // Logo and "Join a class" side by side; the class name and details below, from the left edge (SURESH, 19 Dec 2026).
  const head = `<div class="cj-head"><div class="cj-top">${PS ? `<img class="reg-mark ps-mark" ${PS_MARK}>` : `<img class="reg-mark" src="/assets/gs-emblem.png" alt="" width="240" height="134">`}
    <span class="eyebrow">${isWs ? "Workshop" : "Join a class"}</span></div><h1 class="page-h">${esc(k.class_name)}</h1>
    <p class="muted m0">${esc(k.group_name)} with ${esc(k.teacher_name)} · ${isWs ? wsWhen(k) + " · " + wsLen(k.duration_min) + (k.place ? " · " + esc(k.place) : "") : `${DAYS[k.day_of_week]}s at ${fmtTime(k.start_time)}`}</p></div>
    ${isWs && k.details ? `<p class="ws-details m0">${esc(k.details)}</p>` : ""}`;
  const direct = !!k.auto_join && !k.is_full;   // "Students join right away" is on (stage 38)
  if (k.is_closed) { $app.innerHTML = `<section class="card narrow reg stack">${head}<div class="notice">This class is not taking new students right now. Please ask ${esc(k.teacher_name)}.</div></section>`; return; }
  const fullNote = k.is_full ? `<div class="notice">All places are taken. You can still ask; the school will tell you if a place opens.</div>` : "";
  if (k.is_over) { $app.innerHTML = `<section class="card narrow reg stack">${head}<div class="notice">This workshop has finished. Ask ${esc(k.teacher_name)} about the next one.</div></section>`; return; }
  if (isWs) return workshopSignup(code, k, fullNote);
  if (!user) {
    $app.innerHTML = `<section class="card narrow reg stack">${head}
      <p class="m0">To join, create an account with your email, or sign in if you already have one. Parents: use one email for all your children, in every school.</p>
      <div class="row cj-btns">${link("/signin?new=1&next=/c/" + code, "Create an account", "btn")}${link("/signin?next=/c/" + code, "I have an account", "btn ghost")}</div></section>`;
    return;
  }
  // Children already in this family (any class, any school), so the same child keeps one profile.
  const { data: mine } = await sb.from("students").select("first_name,is_adult,status").eq("guardian_id", user.id).in("status", ["active", "requested"]);
  const kids = [...new Map((mine || []).filter(r => !r.is_adult).map(r => [r.first_name.trim().toLowerCase(), r.first_name.trim()])).values()];
  // Who is it for comes first: myself (18 or over), my child, or both together, each opening its own details;
  // one Register button at the bottom (SURESH, 19 Dec 2026; like Mindbody's "Who is this booking for?").
  const kidBoxes = kids.map((n, i) => `<label class="check" for="cj-k${i}"><input type="checkbox" id="cj-k${i}" data-kid="${esc(n)}">${esc(n)} <span class="hint">(already with you)</span></label>`).join("");
  $app.innerHTML = `<section class="card narrow reg stack">${head}
    ${fullNote}
    <form id="cj-form" class="stack" novalidate>
      <fieldset class="cj-for"><legend>Who is this registration for? <span class="hint">Tick one or both.</span></legend>
        <label class="cj-opt" for="cj-for-me"><input type="checkbox" id="cj-for-me" value="me"><span><strong>Myself</strong><span class="hint">I am 18 or over</span></span></label>
        <label class="cj-opt" for="cj-for-kid"><input type="checkbox" id="cj-for-kid" value="kid"><span><strong>My child</strong><span class="hint">Under 18. I am the parent or guardian</span></span></label>
      </fieldset>
      <div id="cj-me-box" class="cj-sec stack" hidden><h3 class="cj-h">Myself</h3>
        <label for="cj-me-name">Your full name<input id="cj-me-name" maxlength="40" autocomplete="name"></label>
        <label class="check" for="cj-agree-me"><input type="checkbox" id="cj-agree-me"><span>I am 18 or over and I agree to the ${legalLink("student", "Student Agreement")}.</span></label>
      </div>
      <div id="cj-kid-box" class="cj-sec stack" hidden><h3 class="cj-h">My child</h3>
        ${kidBoxes}
        <div id="cj-new" class="stack" style="gap:8px"></div>
        <button class="btn small ghost" type="button" id="cj-add">+ Add another child</button>
        <label for="cj-pname" id="cj-pwrap">Your full name (parent or guardian)<input id="cj-pname" maxlength="80" autocomplete="name"></label>
        <label class="check" for="cj-agree-kid"><input type="checkbox" id="cj-agree-kid"><span>I am the parent or guardian of the child I am registering, and I agree to the ${legalLink("parent", "Parent Consent")}.</span></label>
      </div>
      <div id="cj-go" class="stack" hidden>
        <label for="cj-phone">Mobile number (optional)<input id="cj-phone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel"></label>
        <p class="cj-mail m0">Email: <strong>${esc(user.email || "")}</strong> <button class="linkish" type="button" data-cj-switch>Use a different email</button></p>
        <div class="row"><button class="btn" type="submit">Register</button></div>
      </div>
      <div id="cj-out" role="status"></div></form></section>`;
  const f = document.getElementById("cj-form"), out = document.getElementById("cj-out"), newBox = document.getElementById("cj-new");
  let nNew = 0;
  const addKid = focus => { const i = nNew++; newBox.insertAdjacentHTML("beforeend", `<label for="cj-n${i}">Child's full name<input id="cj-n${i}" data-new maxlength="40" autocomplete="off"></label>`); if (focus) document.getElementById("cj-n" + i).focus(); };
  if (!kids.length) addKid(false);
  document.getElementById("cj-add").onclick = () => addKid(true);
  const on = id => document.getElementById(id).checked;
  const sync = () => { const me = on("cj-for-me"), kid = on("cj-for-kid");
    document.getElementById("cj-me-box").hidden = !me; document.getElementById("cj-kid-box").hidden = !kid;
    document.getElementById("cj-pwrap").hidden = me;            // registering yourself too: your name is already above
    document.getElementById("cj-go").hidden = !me && !kid; };
  ["cj-for-me", "cj-for-kid"].forEach(id => document.getElementById(id).onchange = e => { sync();
    if (e.target.checked) document.getElementById(id === "cj-for-me" ? "cj-me-box" : "cj-kid-box").querySelector("input:not([type=checkbox])")?.focus(); });
  sync();
  f.querySelectorAll("[data-cj-switch]").forEach(b => b.onclick = async () => { await sb.auth.signOut(); location.href = siteUrl("/signin?next=/c/" + code); });
  const names = () => [...f.querySelectorAll("[data-kid]:checked")].map(c => c.dataset.kid).concat([...f.querySelectorAll("[data-new]")].map(i => i.value.trim()).filter(Boolean));
  f.onsubmit = async e => {
    e.preventDefault(); out.innerHTML = "";
    const bad = t => { out.innerHTML = `<div class="notice">${esc(t)}</div>`; };
    const wMe = on("cj-for-me"), wKid = on("cj-for-kid");
    if (!wMe && !wKid) return bad("Please choose who this registration is for.");
    const list = wKid ? names() : [], me = wMe ? val("cj-me-name") : "", pname = wMe ? me : val("cj-pname"), phone = val("cj-phone");
    if (wMe && me.length < 2) return bad("Please type your full name.");
    if (wMe && !on("cj-agree-me")) return bad("Please tick the box to agree to the Student Agreement.");
    if (wKid && !list.length) return bad("Please type your child's name.");
    if (wKid && pname.length < 2) return bad("Please type your full name.");
    if (wKid && !on("cj-agree-kid")) return bad("Please tick the box to give parent consent.");
    if (phone && !/^[+]?[0-9 ().-]{7,20}$/.test(phone)) return bad("Please check the mobile number.");
    const b = f.querySelector("button[type=submit]"); b.disabled = true;
    const { error } = await sb.rpc("request_join", { code, kids: list, me: me || null, parent_name: pname, agree: true, phone: phone || null });
    if (error) { b.disabled = false; return bad(friendly(error)); }
    const who = [...list, ...(me ? [me] : [])];
    const whoTxt = who.length > 1 ? who.slice(0, -1).join(", ") + " and " + who[who.length - 1] : who[0];
    roles.family = true;
    $app.innerHTML = `<section class="card narrow reg stack">${head}<div class="notice ok">${direct ? `<strong>You're registered.</strong> ${esc(whoTxt)} ${who.length > 1 ? "are" : "is"} in ${esc(k.class_name)}. You'll find it on your page.` : `<strong>Thank you! Your registration request is sent.</strong> Once ${esc(k.group_name || k.teacher_name)} reviews and approves it, ${esc(whoTxt)} will appear under ${esc(k.class_name)} on your page.`}</div>
      <div class="row">${link("/practice", "Go to my page", "btn")}</div></section>`;
  };
}

/* ---- One student's report ---- */
async function tRecordings(box, s){
  let { data: list } = await sb.from("recordings").select("id,path,seconds,created_at,heard_at").eq("student_id", s.id).order("created_at", { ascending: false }).limit(30);
  list = await dropOldRecordings(list || []);
  box.innerHTML = `<h2>Practice recordings</h2>
    ${!s.rec_ok_at ? `<p class="hint m0">${s.is_adult ? esc(s.first_name) + " hasn't" : esc(s.first_name) + "'s parent hasn't"} allowed recordings yet. They can do it on the practice page.</p>` : ""}
    ${list.length ? `<ul class="rec-list">${list.map(r => `<li data-r="${r.id}">
      <span>${new Date(r.created_at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ${secs(r.seconds)}</span>
      <button class="btn tiny" type="button" data-play="${r.id}">Play</button>
      ${r.heard_at ? `<span class="pill ok">Heard</span>` : `<button class="btn tiny ghost" type="button" data-heard="${r.id}">Mark heard</button>`}
      <button class="btn tiny ghost" type="button" data-rdel="${r.id}">Delete</button></li>`).join("")}</ul>
      <p class="hint m0">Recordings are kept for ${REC_KEEP_DAYS} days. Please don't download or share them.</p>` : s.rec_ok_at ? `<p class="muted m0">No recordings yet.</p>` : ""}`;
  const heard = async id => { const r = list.find(x => x.id === id); if (r.heard_at) return; await sb.rpc("mark_recording_heard", { rec: id }); r.heard_at = new Date().toISOString();
    const b = box.querySelector(`[data-heard="${id}"]`); if (b) b.outerHTML = `<span class="pill ok">Heard</span>`; };
  box.querySelectorAll("[data-play]").forEach(b => b.onclick = async () => {
    const r = list.find(x => x.id === b.dataset.play), u = await recUrl(r.path); if (!u) return;
    const au = document.createElement("audio"); au.controls = true; au.src = u; au.className = "rec-audio";
    au.onended = () => heard(r.id); b.replaceWith(au); au.play().catch(() => {});
  });
  box.querySelectorAll("[data-heard]").forEach(b => b.onclick = () => heard(b.dataset.heard));
  box.querySelectorAll("[data-rdel]").forEach(b => b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again"; return; }
    const r = list.find(x => x.id === b.dataset.rdel); b.disabled = true;
    await sb.storage.from("recordings").remove([r.path]); await sb.from("recordings").delete().eq("id", r.id); tRecordings(box, s);
  });
}
async function tReport(pane, g, D, id, again){
  const s = D.studs.find(x => x.id === id);
  if (!s) { pane.innerHTML = `<p class="notice">This student isn't in ${esc(g.name)}.</p>${link("/teacher/students", "Back to students", "btn ghost")}`; return; }
  const k = D.classOf(s.class_id), done = D.done(s.id), t0 = today0(), ws = weekStartFor(k.day_of_week), nx = nextStep(s);
  const { data: note } = await sb.from("teacher_notes").select("body,updated_at").eq("student_id", s.id).maybeSingle();
  const week = D.weekOf(s.id, k);
  let d28 = 0, m28 = 0; for (let i = 0; i < 28; i++) { const d = addDays(t0, -i), key = ymd(d); m28 += D.mins(s.id, key); if (d.getDay() !== k.day_of_week && done.has(key)) d28++; }
  const lvl = (on, m) => !on ? "" : m >= 20 ? "l3" : m >= 10 ? "l2" : "l1";
  const grid = Array.from({ length: 8 }, (_, w) => { const start = addDays(ws, -7 * w);
    return `<tr><th scope="row">${start.toLocaleDateString(undefined, { day: "numeric", month: "short" })}</th>${Array.from({ length: 7 }, (_, i) => { const d = addDays(start, i), key = ymd(d), m = D.mins(s.id, key), on = done.has(key);
      if (i === 0) return `<td><span class="hc cls${on ? " " + (lvl(on, m) || "l1") : ""}" title="Class day${on ? `, practised ${m} min` : ""}">${on && m ? m : "C"}</span></td>`;
      return `<td><span class="hc ${lvl(on, m)}${d > t0 ? " fut" : ""}" title="${DAYS[d.getDay()]} ${d.getDate()}: ${on ? (m ? m + " min" : "practised") : "no practice"}">${on ? (m || "✓") : ""}</span></td>`; }).join("")}</tr>`; }).join("");
  pane.innerHTML = `
    <div>${link("/teacher/students", "← All students", "btn small ghost")}</div>
    <section class="card">
      <div class="row" style="gap:14px;flex-wrap:nowrap">${avatar(s.first_name, 56)}<div style="min-width:0"><h2>${esc(s.first_name)}</h2>
        <span class="muted">${esc(k.name)} · ${DAYS[k.day_of_week]}s ${fmtTime(k.start_time)}</span></div><div style="margin-left:auto">${statusPill(s)}</div></div>
      <dl class="facts-dl">
        ${s.is_adult ? `<div><dt>Student</dt><dd>Adult${s.status === "active" ? `, agreed when joining on ${new Date(s.joined_at).toLocaleDateString()}` : ""}</dd></div>`
          : `<div><dt>Parent</dt><dd>${esc(s.contact_name || "Not given")}</dd></div>
             <div><dt>Consent</dt><dd>${s.consent_at ? `Given by ${esc(s.consent_by)} on ${new Date(s.consent_at).toLocaleDateString()}` : s.status === "declined" ? "Parent said no" : s.consent_sent_at ? `Asked on ${new Date(s.consent_sent_at).toLocaleDateString()}, no answer yet` : "Not asked yet"}</dd></div>`}
        ${s.contact_phone ? `<div><dt>Mobile</dt><dd>${esc(s.contact_phone)}</dd></div>` : ""}
        ${s.contact_email ? `<div><dt>Email</dt><dd>${esc(s.contact_email)}</dd></div>` : ""}
        ${s.joined_at ? `<div><dt>Joined</dt><dd>${new Date(s.joined_at).toLocaleDateString()}</dd></div>` : ""}
      </dl>
      ${nx ? (g.approved ? `<div class="row"><button class="btn" type="button" id="r-inv">${nx.label}</button></div>` : `<p class="hint m0">You can send invitations once your page is approved.</p>`) : ""}
      ${s.status === "declined" ? `<div class="row"><button class="btn ghost" type="button" id="r-again">Ask the parent again</button></div>` : ""}
      <div class="row"><button class="btn small ghost" type="button" id="r-mg">${PENDING.includes(s.status) ? "Withdraw or delete request" : s.status === "active" ? "Delete student" : "New link or delete"}</button></div>
    </section>
    ${s.status === "active" ? `
    <div class="tiles">
      <div class="tile"><b>${week.n}<small> of 6</small></b><span>Days this week · ${fmtMins(week.m)}</span></div>
      <div class="tile"><b>${d28}<small> of 24</small></b><span>Days in 4 weeks · ${fmtMins(m28)}</span></div>
      <div class="tile"><b>${streak(done, k.day_of_week)}</b><span>Day streak now</span></div>
      <div class="tile"><b>${bestStreak(done, k.day_of_week)}</b><span>Best streak (8 weeks)</span></div>
    </div>
    <section class="card"><div class="row between"><h2>Last 8 weeks</h2><span class="hint">Minutes each day · C = class day</span></div>
      <div class="scroll"><table class="heat"><thead><tr><th>Week of</th>${Array.from({ length: 7 }, (_, i) => `<th>${SHORT[addDays(ws, i).getDay()].slice(0, 2)}</th>`).join("")}</tr></thead><tbody>${grid}</tbody></table></div>
    </section>
    ${feat(g, "recordings") ? `<section class="card" id="t-rec"><h2>Practice recordings</h2><p class="hint m0">Loading…</p></section>` : ""}
    <section class="card"><h2>Chat with ${esc(s.first_name)}</h2><div id="thread"></div></section>` : `<section class="card"><h2>Practice</h2><p class="muted m0">${esc(s.first_name)}'s practice report and chat start once they join.</p></section>`}
    <section class="card"><h2>Private notes</h2><p class="hint m0">Only you can see these.</p>
      <form id="nt"><label class="sr" for="nt-body">Notes</label><textarea id="nt-body" rows="4" maxlength="4000" placeholder="Progress, things to work on, reminders…">${esc(note?.body || "")}</textarea>
      <div class="row"><button class="btn small" type="submit">Save notes</button><span class="hint" data-out role="status">${note ? "Last saved " + timeAgo(note.updated_at) : ""}</span></div></form></section>
    <section class="card"><details><summary>Change details</summary>
      <form id="ed" style="margin-top:12px">
        <div class="two"><label for="ed-name">First name<input id="ed-name" required maxlength="40" value="${esc(s.first_name)}"></label>
          <label for="ed-class">Class<select id="ed-class">${D.classes.map(c => `<option value="${c.id}" ${c.id === s.class_id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label></div>
        ${s.is_adult ? "" : `<label for="ed-pname">Parent or guardian's name<input id="ed-pname" maxlength="80" value="${esc(s.contact_name || "")}"></label>`}
        <div class="two"><label for="ed-phone">Mobile<input id="ed-phone" type="tel" maxlength="20" pattern="[+]?[0-9 ().\\-]{7,20}" value="${esc(s.contact_phone || "")}"></label>
          <label for="ed-email">Email<input id="ed-email" type="email" maxlength="120" value="${esc(s.contact_email || "")}"></label></div>
        <div class="row"><button class="btn small" type="submit">Save changes</button><span class="hint" data-out role="status"></span></div>
      </form>
    </details></section>`;
  const inv = document.getElementById("r-inv"); if (inv) inv.onclick = () => openInvite(s, nx.which, g, k, again);
  const ag = document.getElementById("r-again"); if (ag) ag.onclick = async () => { await sb.rpc("new_invite_links", { student: s.id }); again(); };
  document.getElementById("r-mg").onclick = () => openManage(s, g, D, again, a => a === "delete" ? go("/teacher/students") : again());
  if (document.getElementById("t-rec")) tRecordings(document.getElementById("t-rec"), s);
  if (s.status === "active") chatThread(document.getElementById("thread"), s, true, s.first_name);
  document.getElementById("nt").onsubmit = async e => {
    e.preventDefault(); const out = e.target.querySelector("[data-out]");
    const { error } = await sb.from("teacher_notes").upsert({ student_id: s.id, body: val("nt-body"), updated_at: new Date().toISOString() });
    out.textContent = error ? friendly(error) : "Saved.";
  };
  document.getElementById("ed").onsubmit = async e => {
    e.preventDefault(); const out = e.target.querySelector("[data-out]");
    const upd = { first_name: val("ed-name"), class_id: val("ed-class"), contact_phone: val("ed-phone") || null, contact_email: val("ed-email") || null };
    if (!s.is_adult) upd.contact_name = val("ed-pname") || null;
    const { error } = await sb.from("students").update(upd).eq("id", s.id);
    if (error) { out.textContent = friendly(error); return; }
    again();
  };
}

/* ---- Class posters (stage 46): each class's WhatsApp / email link preview, drawn here and kept in class-posters ----
   Themed picture from SURESH's set (og/bg), the Gurushishya logo, "Class Registration", the class name, teacher, day and time,
   and a Register button. Redrawn when any of those change. Families never see this screen; it only feeds the link preview. */
const POSTER_THEMES = ["silambam", "karlakattai", "mridangam", "art", "violin", "yoga", "dance", "flute"];
const posterTheme = a => POSTER_THEMES.includes(a) ? a : "all";
const posterKey = (k, teacher) => { const s = ["p2", k.name, teacher, k.day_of_week, String(k.start_time || "").slice(0, 5), posterTheme(k.art_type)].join("|");
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return "p2" + (h >>> 0).toString(36); };
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function drawClassPoster(k, teacher){
  const W = 1200, H = 630, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d");
  const [bg, logo] = await Promise.all([loadImg("/og/bg/" + posterTheme(k.art_type) + ".jpg"), loadImg("/assets/gs-lockup-light.png")]);
  try { await Promise.all([document.fonts.load('700 64px "Playfair Display"'), document.fonts.load('600 30px Nunito'), document.fonts.load('800 30px Nunito')]); } catch (e) {}
  x.drawImage(bg, 0, 0, W, H);
  const g = x.createLinearGradient(0, 0, 840, 0);
  g.addColorStop(0, "rgba(34,9,4,.9)"); g.addColorStop(.55, "rgba(34,9,4,.66)"); g.addColorStop(1, "rgba(34,9,4,0)");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const lh = 96; x.drawImage(logo, 40, 30, logo.width * lh / logo.height, lh);              // the Gurushishya logo, big enough to stand out
  const L = 56, MAXW = 480, display = '"Playfair Display", Georgia, serif', sans = 'Nunito, Arial, sans-serif';
  x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 10;
  x.fillStyle = "#f3cf6a"; x.font = `800 24px ${sans}`; if ("letterSpacing" in x) x.letterSpacing = "5px";
  x.fillText("CLASS REGISTRATION", L, 205); if ("letterSpacing" in x) x.letterSpacing = "0px";
  const words = String(k.name).split(/\s+/); let size = 68, lines = [];
  for (; size >= 36; size -= 2) { x.font = `700 ${size}px ${display}`; lines = []; let cur = "";
    for (const w of words) { const tt = cur ? cur + " " + w : w; if (x.measureText(tt).width > MAXW && cur) { lines.push(cur); cur = w; } else cur = tt; }
    lines.push(cur); if (lines.length <= 2 && lines.every(l => x.measureText(l).width <= MAXW)) break; }
  if (lines.length > 2) { lines = lines.slice(0, 2); lines[1] = lines[1].replace(/\s*\S*$/, "") + "…"; }
  x.fillStyle = "#fff6e6"; let y = 205 + size * 1.18;
  for (const l of lines) { x.fillText(l, L, y); y += size * 1.12; }
  x.shadowBlur = 0; y += 26 - size * 1.12;
  x.fillStyle = "#d9a520"; x.fillRect(L, y, 70, 3); y += 46;
  x.shadowBlur = 8; x.fillStyle = "#fff6e6"; x.font = `600 32px ${sans}`;
  if (teacher) { x.fillText("Teacher: " + teacher, L, y); y += 46; }
  x.fillStyle = "#f6e2b8"; x.fillText(`${DAYS[k.day_of_week]}s · ${fmtTime(k.start_time)}`, L, y);
  x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 18; x.shadowOffsetY = 6;
  const bx = L, by = 512, bw = 250, bh = 70, bgr = x.createLinearGradient(0, by, 0, by + bh); bgr.addColorStop(0, "#f6d35e"); bgr.addColorStop(1, "#d99a1f");
  x.fillStyle = bgr; x.beginPath(); if (x.roundRect) x.roundRect(bx, by, bw, bh, bh / 2); else x.rect(bx, by, bw, bh); x.fill();
  x.shadowBlur = 0; x.shadowOffsetY = 0; x.fillStyle = "#5a0f0c"; x.font = `800 32px ${sans}`; x.textAlign = "center";
  x.fillText("Register  ›", bx + bw / 2, by + 46); x.textAlign = "left";
  return new Promise(ok => cv.toBlob(ok, "image/jpeg", .86));
}
// Make or refresh the poster of every class this teacher looks after, quietly in the background.
let postersBusy = false;
async function ensurePosters(g, D){
  if (postersBusy || g.adminView || !D.classes.length || !navigator.onLine) return; postersBusy = true;
  try {
    const { data: st } = await sb.from("staff").select("id,name,user_id,role").eq("group_id", g.id).eq("role", "teacher");
    for (const k of D.classes) {
      const t = (st || []).find(s => s.id === k.teacher_staff || (!k.teacher_staff && s.user_id && s.user_id === k.teacher_id));
      const teacher = (t && t.name) || g.teacher_name || "";
      const key = posterKey(k, teacher); if (k.poster_key === key) continue;
      const blob = await drawClassPoster(k, teacher); if (!blob) continue;
      const up = await sb.storage.from("class-posters").upload(`${k.id}/${key}.jpg`, blob, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
      if (up.error && !/exists|duplicate/i.test(up.error.message || "")) continue;
      const r = await sb.rpc("set_class_poster", { class: k.id, key }); if (r.error) continue;
      if (k.poster_key) sb.storage.from("class-posters").remove([`${k.id}/${k.poster_key}.jpg`]).then(() => {}, () => {});
      k.poster_key = key;
    }
  } catch (e) { /* a poster is a nice extra; never block the page */ }
  postersBusy = false;
}

/* ---- Classes: practice, class board, who practised, settings ---- */
async function tClasses(pane, g, D, again){
  ensurePosters(g, D);
  const [{ data: posts }, cxR] = await Promise.all([
    sb.from("chat_messages").select("id,class_id,kind,body,sender_id,created_at,edited_at").eq("group_id", g.id).neq("kind", "chat").order("created_at", { ascending: false }).limit(100),
    sb.from("class_cancellations").select("class_id,day").in("class_id", D.classes.map(k => k.id).concat(["00000000-0000-0000-0000-000000000000"]))]);
  // "Class cancelled": the owner, or the class's own teacher, marks a day so it is not counted in teaching hours.
  const cxOn = !cxR.error && !g.adminView, cxAll = cxR.data || [];
  const cxBox = k => {
    if (!cxOn || (g.staff && k.teacher_id !== user.id)) return "";
    const mine = cxAll.filter(c => c.class_id === k.id).map(c => c.day).sort().reverse(), done = new Set(mine);
    const from = new Date(Math.max(+new Date(k.created_at || 0), +addDays(today0(), -56))), to = addDays(today0(), 57);
    const all = classDates(k, from, to).map(d => ymd(d)).filter(d => !done.has(d)), td = ymd(today0());
    const opts = [...all.filter(d => d >= td), ...all.filter(d => d < td).reverse()]
      .map(d => `<option value="${d}">${shortDate(new Date(d + "T00:00:00"))}${d === ymd(today0()) ? " (today)" : d > ymd(today0()) ? " (coming)" : ""}</option>`).join("");
    return `<details class="sub node t-rose"><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.calendar}<span class="nd-t">Class cancelled</span>${mine.length ? `<span class="ov-n has">${mine.length}</span>` : ""}</summary><div class="nd-body">
      <span class="hint">A cancelled class is not counted in teaching hours.</span>
      <form data-f="cx" class="cx-form"><label for="cx-${k.id}">Which day<select id="cx-${k.id}">${opts}</select></label>
        <button class="btn small" type="submit" ${opts ? "" : "disabled"}>Mark as cancelled</button><span class="hint" data-cxout role="status"></span></form>
      ${mine.length ? `<ul class="cx-list">${mine.map(d => `<li><span>${shortDate(new Date(d + "T00:00:00"))} <span class="hint">cancelled</span></span><button class="btn tiny ghost" type="button" data-cxdel="${d}">Undo</button></li>`).join("")}</ul>` : ""}
    </div></details>`; };
  const shown = []; D.classes.forEach(k => (posts || []).filter(p => p.class_id === k.id).slice(0, 4).forEach(p => shown.push(p.id)));
  const pfiles = await postFiles(shown);
  const t0 = today0();
  // With several classes each one starts closed (title + mini dashboard); one class starts open. Remembered per class.
  const clsOpen = id => { const v = store.get("gs.cls.open." + id); return v ? v === "1" : D.classes.length === 1; };
  const card = k => {
    const classToday = t0.getDay() === k.day_of_week, ws = weekStartFor(k.day_of_week), cs = classToday ? addDays(ws, -7) : ws;
    const days = Array.from({ length: 6 }, (_, i) => addDays(cs, i + 1));
    const act = D.studs.filter(s => s.class_id === k.id && s.status === "active"), cur = D.taskFor(k.id), last = D.lastTask(k.id);
    const kp = (posts || []).filter(p => p.class_id === k.id).slice(0, 4);
    const shareTask = cur ? wa(`This week's practice for ${k.name}: ${cur.title}. ${cur.minutes} min a day.\nTrack it on ${BN}: ${siteUrl("/practice")}`) : "";
    const waiting = D.studs.filter(s => s.class_id === k.id && PENDING.includes(s.status)).length;
    const doneToday = act.filter(s => D.done(s.id).has(ymd(t0))).length, url = D.linkOf(k.id), kind = url ? meetingKind(url) : "";
    return `<li class="class-item" data-id="${k.id}">
      <details class="ci-body" data-open="${k.id}" ${clsOpen(k.id) ? "open" : ""}>
      <summary class="ci-head ci-sum">
        <span class="ci-chev" aria-hidden="true"></span><span class="ci-ico" aria-hidden="true">${ICO.folder}${ICO.folderOpen}</span>
        <div class="ci-title"><h3>${esc(k.name)}</h3><span class="ci-when">${tj.length ? (() => { const t = tj.find(r => r.id === k.teacher_staff) || tj.find(r => r.user_id && r.user_id === k.teacher_id); return "Teacher: " + esc(t ? t.name : (g.teacher_name || "me")) + " · "; })() : ""}${DAYS[k.day_of_week]}s · ${fmtTime(k.start_time)} · ${act.length} student${act.length === 1 ? "" : "s"}${classToday ? ` · <strong>today${startsIn(k) ? ", " + startsIn(k) : ""}</strong>` : ""}</span></div>
        <span class="ci-acts">${g.adminView ? "" : `<button class="btn tiny ghost" type="button" data-ci-invite="${k.id}">Invite</button>`}<button class="btn tiny ghost" type="button" data-ci-edit="${k.id}">Edit</button></span></summary>
      <div class="ci-dash">
        <div class="ci-stats">
          <div class="ci-stat">${ICO.people}<b>${act.length}</b><span>student${act.length === 1 ? "" : "s"}${waiting ? ` · ${waiting} waiting` : ""}</span></div>
          <div class="ci-stat">${ICO.check}<b>${doneToday}<small>/${act.length}</small></b><span>practised today</span></div>
          <div class="ci-stat">${ICO.clock}<b>${k.duration_min}</b><span>minutes</span></div>
          ${g.is_online || url ? `<div class="ci-stat${url ? " on" : ""}">${ICO.video}<b>${url ? esc(kind) : "None"}</b><span>${url ? "online class" : "no online link"}</span></div>` : ""}
        </div>
        ${url ? `<div class="row ci-go"><a class="btn small zoom" href="${esc(url)}" target="_blank" rel="noopener">${ICO.video}<span>Start online class</span></a></div>` : ""}
      </div>
      ${(() => { // Students of this class, inside the class, like the People tab of a Google Classroom class (SURESH, 19 Dec 2026)
        const mine = D.studs.filter(s => s.class_id === k.id && s.status !== "withdrawn" && s.status !== "declined")
          .sort((a, b) => (a.status === "active" ? 0 : 1) - (b.status === "active" ? 0 : 1) || a.first_name.localeCompare(b.first_name));
        return `<details class="sub node t-green ci-people"><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.people}<span class="nd-t">Students</span><span class="ov-n${mine.length ? " has" : ""}">${mine.length}</span></summary><div class="nd-body">
          ${mine.length ? `<ul class="ci-plist">${mine.map(s => { const w = s.status === "active" ? D.weekOf(s, k) : null;
            return `<li><a href="/teacher/students/${s.id}" data-link class="sl-main">${avatar(s.first_name, 32)}<span><strong>${esc(s.first_name)}</strong>${s.is_adult ? ` <span class="hint">adult</span>` : ""}
              <span class="hint">${w ? `${w.n} day${w.n === 1 ? "" : "s"} · ${fmtMins(w.m)} this week` : ""}</span></span></a>${s.status === "active" ? "" : statusPill(s)}</li>`; }).join("")}</ul>`
          : `<p class="muted m0">No students yet.</p>`}
          <div class="row">${g.adminView ? "" : `<button class="btn small ghost" type="button" data-ci-invite="${k.id}">Invite students</button>`}${D.studs.some(s => s.class_id === k.id && (s.status === "requested" || PENDING.includes(s.status))) ? link("/teacher/students", "Review requests", "btn small") : ""}</div>
        </div></details>`; })()}
      <details class="sub node t-green"><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.note}<span class="nd-t">This week's practice</span></summary><div class="nd-body">
        <form data-f="task">
          <label for="pt-title-${k.id}">What to practise<input id="pt-title-${k.id}" required maxlength="200" value="${esc(cur?.title || "")}" placeholder="${esc(last?.title || "e.g. Tatta adavu 1 to 4, slow then medium speed")}"></label>
          <div class="two"><label for="pt-min-${k.id}">Goal: minutes a day<input id="pt-min-${k.id}" type="number" min="1" max="180" required value="${cur?.minutes || last?.minutes || 10}"></label>
            <label for="pt-demo-${k.id}">Demo video link (optional)<input id="pt-demo-${k.id}" type="url" pattern="https://.*" value="${esc(cur?.demo_url || "")}" placeholder="https://youtu.be/…"></label></div>
          <div class="row"><button class="btn small" type="submit">${cur ? "Update practice" : "Set practice"}</button>
            ${cur && g.approved ? `<a class="btn small wa" target="_blank" rel="noopener" href="${shareTask}">Share on WhatsApp</a>` : ""}<span class="hint" data-out role="status"></span></div>
        </form></div></details>
      <details class="sub node t-blue"><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.bell}<span class="nd-t">Post to the class</span></summary><div class="nd-body"><span class="hint">Everyone in ${esc(k.name)} sees it under Homework &amp; notes.</span>
        <form data-f="post">
          <div class="two"><label for="pk-${k.id}">Type<select id="pk-${k.id}"><option value="homework">Homework</option><option value="class_note">Class notes</option><option value="post">Announcement</option></select></label></div>
          <label for="pb-${k.id}" class="sr">Post</label><textarea id="pb-${k.id}" rows="3" maxlength="2000" required placeholder="e.g. Today we learned… / Homework for next class…"></textarea>
          ${feat(g, "files") ? `<label class="pf-add" for="pf-${k.id}">Attach a PDF or picture (optional, up to 10 MB)<input id="pf-${k.id}" type="file" data-file accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"></label>
          <p class="hint m0">Please don't attach photos of students.</p>` : ""}
          <div class="row"><button class="btn small" type="submit">Post</button><span class="hint" data-out role="status"></span></div>
        </form>
        ${kp.length ? `<ul class="posts">${kp.map(p => `<li><div class="row between"><span class="pill ${POST_KINDS[p.kind].cls}">${POST_KINDS[p.kind].label}</span><span class="hint">${timeAgo(p.created_at)}${editedTag(p)}${g.adminView ? "" : ` <button class="link-btn edit" type="button" data-editpost="${p.id}">Edit</button>`} <button class="link-btn" type="button" data-delpost="${p.id}">Delete</button></span></div><p>${esc(p.body)}</p>${filesHtml(pfiles[p.id])}</li>`).join("")}</ul>` : ""}
      </div></details>
      <details class="sub node t-amber"><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.check}<span class="nd-t">${classToday ? "How last week went" : "Who practised this week"}</span></summary><div class="nd-body"><span class="hint">Minutes each day</span>
        ${act.length ? `<div class="scroll"><table class="chart"><thead><tr><th>Student</th>${days.map(d => `<th scope="col">${SHORT[d.getDay()].slice(0, 2)}</th>`).join("")}<th>Total</th></tr></thead><tbody>
          ${act.map(s => { const ds = D.done(s.id); let tot = 0;
            const cells = days.map(d => { const key = ymd(d), on = ds.has(key), m = D.mins(s.id, key); tot += m;
              return `<td><span class="sq${on ? " on" : d > t0 ? " fut" : ""}" title="${DAYS[d.getDay()]}: ${on ? (m ? m + " min" : "practised") : "no practice"}">${on ? (m || "✓") : ""}</span></td>`; }).join("");
            return `<tr><td><a href="/teacher/students/${s.id}" data-link class="who">${esc(s.first_name)}</a>${needsNudge(s, ds, k.day_of_week) ? `<br><span class="pill wait">Needs a nudge</span>` : ""}</td>${cells}<td class="num">${fmtMins(tot)}</td></tr>`; }).join("")}
        </tbody></table></div>` : `<div class="empty">No active students yet. Add students from the Students tab.</div>`}
      </div></details>
      <details class="sub node zoom-sub t-purple" data-online="${k.id}" ${!g.is_online && !url ? "hidden" : ""}><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.video}<span class="nd-t">Online class</span>${url ? `<span class="pill ok">${esc(kind)} link saved</span>` : `<span class="pill grey">Not set</span>`}</summary><div class="nd-body">
        ${url ? `<div class="row"><a class="btn small zoom" href="${esc(url)}" target="_blank" rel="noopener">${ICO.video}<span>Start online class</span></a>
            <button class="btn small ghost" type="button" data-copylink>Copy link</button>
            <a class="btn small wa" target="_blank" rel="noopener" href="${wa(`${k.name} online class, ${DAYS[k.day_of_week]}s at ${fmtTime(k.start_time)}\nJoin here: ${url}`)}">Share on WhatsApp</a></div>
          <p class="hint m0">Your students see a <strong>Join online class</strong> button on their practice page from 10 minutes before class. Only students in this class can see the link.</p>`
        : `<p class="hint m0">Teaching on Zoom, Google Meet or Teams? Paste the meeting link, or the whole invitation, and save. Your students then get a <strong>Join online class</strong> button 10 minutes before class.</p>`}
        <form data-f="link"><label for="ml-${k.id}">${url ? "Change the link" : "Meeting link or invitation"}<textarea id="ml-${k.id}" rows="2" maxlength="3000" placeholder="https://us05web.zoom.us/j/123456789?pwd=…">${esc(url)}</textarea></label>
          <div class="row"><button class="btn small" type="submit">Save link</button>${url ? `<button class="btn small ghost" type="button" data-rmlink>Remove link</button>` : ""}<span class="hint" data-lmsg role="status"></span></div></form>
      </div></details>
      ${cxBox(k)}
      <details class="sub node t-grey" data-edit><summary><span class="nd-chev" aria-hidden="true"></span>${ICO.gear}<span class="nd-t">Edit or archive class</span></summary>
        <div class="nd-body"><form data-f="edit" class="ce-form">
          <div class="two"><label for="ce-name-${k.id}">Class name<input id="ce-name-${k.id}" required minlength="2" maxlength="80" value="${esc(k.name)}"></label>
            ${artPicker("ce-art-" + k.id, k.art_type, k.art_other)}</div>
          <div class="two"><label for="ce-day-${k.id}">Day<select id="ce-day-${k.id}">${DAYS.map((d, i) => `<option value="${i}" ${i === k.day_of_week ? "selected" : ""}>${d}</option>`).join("")}</select></label>
            <label for="ce-time-${k.id}">Start time<input id="ce-time-${k.id}" type="time" required value="${String(k.start_time || "").slice(0, 5)}"></label>
            <label for="ce-len-${k.id}">Length (minutes)<input id="ce-len-${k.id}" type="number" min="10" max="300" required value="${k.duration_min}"></label></div>
          <div class="row"><button class="btn small" type="submit">Save changes</button><span class="hint" data-eout role="status"></span></div>
        </form>
        ${feat(g, "recordings") ? `<label class="rec-len" for="rl-${k.id}">Longest practice recording<select id="rl-${k.id}" data-reclen>${REC_LENGTHS.map(([v, t]) => `<option value="${v}" ${(k.rec_max_sec || 30) === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
        <div class="row"><button class="btn small ghost" type="button" data-del>Archive class</button><span class="hint" data-msg role="status"></span></div>
        <p class="hint m0">Archiving hides the class and switches off its link. Students' practice records are kept, and you can restore it any time.</p>
      </div></details></details></li>`;
  };
  const wantAdd = /[?&]add=1/.test(location.search);   // the form stays closed until "Add a class" is tapped
  // Teachers who have joined and been confirmed can be picked for a new class (owner only; "Me" = the owner).
  const tj = (!g.staff && !g.adminView && feat(g, "team")) ? ((await sb.from("staff").select("id,name,user_id,confirmed,role").eq("group_id", g.id).eq("role", "teacher").order("created_at")).data || []) : [];
  const teacherPick = feat(g, "team") && !g.staff ? `<label for="nc-teacher">Teacher<select id="nc-teacher"><option value="">${esc(g.teacher_name || "Me")} (me)</option>${tj.map(r => `<option value="${r.id}">${esc(r.name)}${teacherState(r)}</option>`).join("")}</select>
      <span class="hint">${tj.length ? "You can pick a teacher you have invited; the class becomes theirs once they join. " : ""}${link("/teacher/team", "+ Invite a teacher")}</span></label>` : "";
  const openKey = id => "gs.cls.open." + id;
  pane.innerHTML = `<section class="card"><h2>Classes</h2>
    <details id="add-class" class="add-class no-sum" ${wantAdd ? "open" : ""}><summary class="sr">Add a class</summary><h3 class="m0">Add a class</h3>
      <form id="nc" style="margin-top:12px">
        <div class="two"><label for="nc-name">Class name<input id="nc-name" required minlength="2" maxlength="80" placeholder="Veena beginners"></label>
          ${artPicker("nc-art", g.art_type && g.art_type !== "mixed" ? g.art_type : (D.classes[D.classes.length - 1] || {}).art_type, g.art_other)}</div>
        ${teacherPick}
        <div class="two"><label for="nc-day">Day<select id="nc-day">${DAYS.map((d, i) => `<option value="${i}" ${i === 6 ? "selected" : ""}>${d}</option>`).join("")}</select></label>
          <label for="nc-time">Start time<input id="nc-time" type="time" required value="10:00"></label>
          <label for="nc-len">Length (minutes)<input id="nc-len" type="number" min="10" max="300" value="60" required></label></div>
        <label for="nc-url">Zoom, Meet or Teams link (optional). You can paste the whole invitation.<textarea id="nc-url" rows="2" maxlength="3000" placeholder="https://us05web.zoom.us/j/…"></textarea></label>
        <div class="row"><button class="btn" type="submit">Add class</button><button class="btn ghost" type="button" id="nc-cancel">Cancel</button><span class="hint" data-out role="status"></span></div></form></details>
    ${D.classes.length ? `<ul class="list">${D.classes.map(card).join("")}</ul>` : `<div class="empty">No classes yet. Add your first one above.</div>`}
    ${(D.archived || []).length ? `<details class="arch"><summary>Archived classes (${D.archived.length})</summary><ul class="req-list">${D.archived.map(k => `<li data-arch="${k.id}"><span><strong>${esc(k.name)}</strong> <span class="hint">${DAYS[k.day_of_week]}s ${fmtTime(k.start_time)} · archived ${new Date(k.archived_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></span>
      <span class="row">${g.staff ? "" : `<button class="btn tiny" type="button" data-unarch="${k.id}">Restore</button><button class="btn tiny ghost danger" type="button" data-purge="${k.id}">Delete for good</button>`}</span></li>`).join("")}</ul><span class="hint" data-archout role="status"></span></details>` : ""}</section>`;
  pane.querySelectorAll("[data-unarch]").forEach(b => b.onclick = async () => { b.disabled = true;
    const { error } = await sb.from("classes").update({ archived_at: null }).eq("id", b.dataset.unarch);
    if (error) { b.disabled = false; pane.querySelector("[data-archout]").textContent = friendly(error); return; } again(); });
  pane.querySelectorAll("[data-purge]").forEach(b => b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again: delete the class and its students' records for good"; return; }
    b.disabled = true; const { error } = await sb.from("classes").delete().eq("id", b.dataset.purge);
    if (error) { b.disabled = false; pane.querySelector("[data-archout]").textContent = friendly(error); return; } again(); });
  document.getElementById("nc-cancel").onclick = () => { document.getElementById("add-class").open = false; history.replaceState(null, "", location.pathname); };
  if (wantAdd) { const n = document.getElementById("nc-name"); if (n) { n.scrollIntoView({ block: "center" }); n.focus({ preventScroll: true }); } }
  document.getElementById("nc").onsubmit = async e => {
    e.preventDefault(); const out = e.target.querySelector("[data-out]"), b = e.target.querySelector("button"); b.disabled = true;
    const tsel = document.getElementById("nc-teacher"), tr = tsel && tj.find(x => x.id === tsel.value);
    const { data: k, error } = await sb.from("classes").insert({ group_id: g.id, name: val("nc-name"), ...artValue("nc-art"), day_of_week: +val("nc-day"), start_time: val("nc-time"), duration_min: +val("nc-len"), ...(tr ? { teacher_staff: tr.id, teacher_id: tr.user_id || null } : {}) }).select(KCOLS).single();
    const ncu = meetingLink(val("nc-url"));
    if (!error && ncu) await sb.from("class_links").upsert({ class_id: k.id, meeting_url: ncu });
    b.disabled = false;
    if (error) { out.textContent = friendly(error); return; }
    if (/[?&]add=1/.test(location.search)) history.replaceState(history.state, "", location.pathname);
    again();
  };
  pane.querySelectorAll("details[data-open]").forEach(d => d.addEventListener("toggle", () => store.set(openKey(d.dataset.open), d.open ? "1" : "0")));
  // Edit at the end of the class row opens the class and its "Edit or remove class" section; Invite goes to that class's link.
  pane.querySelectorAll("[data-ci-edit]").forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation();
    const li = b.closest(".class-item"), body = li.querySelector("details.ci-body"), ed = li.querySelector("details[data-edit]");
    body.open = true; if (ed) { ed.open = true; ed.scrollIntoView({ block: "start", behavior: "smooth" }); const n = ed.querySelector("input"); if (n) n.focus({ preventScroll: true }); } });
  // Coming from "Add online link": open that class at its Online class box, ready to paste.
  const wantOnline = (location.search.match(/[?&]online=([0-9a-z-]+)/i) || [])[1];
  if (wantOnline) { const z = pane.querySelector(`details[data-online="${wantOnline}"]`);
    if (z) { z.closest("details.ci-body").open = true; z.open = true; setTimeout(() => { z.scrollIntoView({ block: "center" }); z.querySelector("textarea")?.focus({ preventScroll: true }); }, 50); }
    history.replaceState(history.state, "", location.pathname); }
  pane.querySelectorAll("[data-ci-invite]").forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); go("/teacher/students?invite=" + b.dataset.ciInvite); });
  if (D.classes.length > 1) pane.querySelector("h2").insertAdjacentHTML("afterend", `<div class="row ci-all"><button class="btn small ghost" type="button" data-allcls="1">Open all</button><button class="btn small ghost" type="button" data-allcls="0">Close all</button></div>`);
  pane.querySelectorAll("[data-allcls]").forEach(b => b.onclick = () => pane.querySelectorAll("details[data-open]").forEach(d => d.open = b.dataset.allcls === "1"));
  pane.querySelectorAll(".class-item[data-id]").forEach(li => {
    const id = li.dataset.id, k = D.classes.find(c => c.id === id);
    const cxf = li.querySelector('[data-f="cx"]');
    if (cxf) cxf.onsubmit = async e => {
      e.preventDefault(); const day = cxf.querySelector("select").value, b = cxf.querySelector("button"); if (!day) return;
      b.disabled = true;
      const { error } = await sb.from("class_cancellations").insert({ class_id: id, day });
      if (error) { b.disabled = false; cxf.querySelector("[data-cxout]").textContent = friendly(error); return; }
      again();
    };
    li.querySelectorAll("[data-cxdel]").forEach(b => b.onclick = async () => {
      const { error } = await sb.from("class_cancellations").delete().eq("class_id", id).eq("day", b.dataset.cxdel);
      if (!error) again();
    });
    li.querySelector('[data-f="task"]').onsubmit = async e => {
      e.preventDefault(); const out = e.target.querySelector("[data-out]"), demo = val("pt-demo-" + id);
      const { error } = await sb.from("practice_tasks").upsert({ class_id: id, week_start: ymd(weekStartFor(k.day_of_week)), title: val("pt-title-" + id), minutes: +val("pt-min-" + id), demo_url: demo || null }, { onConflict: "class_id,week_start" });
      if (error) { out.textContent = friendly(error); return; }
      again();
    };
    const rl = li.querySelector("[data-reclen]");
    if (rl) rl.onchange = async () => { const { error } = await sb.from("classes").update({ rec_max_sec: +rl.value }).eq("id", id); rl.closest("details").querySelector("[data-msg]").textContent = error ? friendly(error) : "Saved"; };
    li.querySelector('[data-f="post"]').onsubmit = async e => {
      e.preventDefault(); const out = e.target.querySelector("[data-out]"), b = e.target.querySelector("button"), fi = e.target.querySelector("[data-file]");
      const file = fi && fi.files && fi.files[0];
      if (file && !FILE_TYPES[file.type]) { out.textContent = "Only PDF files and pictures (JPG, PNG) can be attached."; return; }
      if (file && file.size > 10485760) { out.textContent = "That file is bigger than 10 MB. Please pick a smaller one."; return; }
      b.disabled = true; out.textContent = file ? "Posting and uploading…" : "";
      const { data: mid, error } = await sb.rpc("post_to_class", { class: id, post_kind: val("pk-" + id), body: val("pb-" + id) });
      if (error) { b.disabled = false; out.textContent = friendly(error); return; }
      if (file) { const err = await attachFile(file, id, mid); if (err) { b.disabled = false; out.textContent = "Posted, but the file didn't upload: " + err; return; } }
      again();
    };
    li.querySelectorAll("[data-editpost]").forEach(b => b.onclick = () => {
      const p = (posts || []).find(x => x.id === b.dataset.editpost); if (p) editInPlace(b.closest("li").querySelector(":scope > p"), p, again); });
    li.querySelectorAll("[data-delpost]").forEach(b => b.onclick = async () => {
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Tap again to delete"; return; }
      const fl = pfiles[b.dataset.delpost] || []; if (fl.length) await sb.storage.from("class-files").remove(fl.map(f => f.path));
      await sb.from("chat_messages").delete().eq("id", b.dataset.delpost); again();
    });
    li.querySelector('[data-f="link"]').onsubmit = async e => {
      e.preventDefault(); const raw = e.target.querySelector("textarea").value, url = meetingLink(raw), msg = li.querySelector("[data-lmsg]");
      if (raw.trim() && !url) { msg.textContent = "Couldn't find a link starting with https:// in that. Please paste the meeting link."; return; }
      const r = url ? await sb.from("class_links").upsert({ class_id: id, meeting_url: url }) : await sb.from("class_links").delete().eq("class_id", id);
      if (r.error) { msg.textContent = friendly(r.error); return; }
      again();
    };
    const rml = li.querySelector("[data-rmlink]");
    if (rml) rml.onclick = async () => { if (!rml.dataset.sure) { rml.dataset.sure = "1"; rml.textContent = "Tap again to remove"; return; }
      const { error } = await sb.from("class_links").delete().eq("class_id", id); if (error) { li.querySelector("[data-lmsg]").textContent = friendly(error); return; } again(); };
    const cpl = li.querySelector("[data-copylink]"); if (cpl) cpl.onclick = e => copy(D.linkOf(id), e.currentTarget);
    li.querySelector('[data-f="edit"]').onsubmit = async e => {
      e.preventDefault(); const eo = e.target.querySelector("[data-eout]"), b = e.target.querySelector("button"); b.disabled = true;
      const { error } = await sb.from("classes").update({ name: val("ce-name-" + id), ...artValue("ce-art-" + id), day_of_week: +val("ce-day-" + id), start_time: val("ce-time-" + id), duration_min: +val("ce-len-" + id) }).eq("id", id);
      b.disabled = false;
      if (error) { eo.textContent = friendly(error); return; }
      again();
    };
    const del = li.querySelector("[data-del]");
    del.onclick = async () => {
      const n = D.studs.filter(x => x.class_id === id).length;
      if (!del.dataset.sure) { del.dataset.sure = "1"; del.textContent = "Tap again to archive"; return; }
      const { error } = await sb.from("classes").update({ archived_at: new Date().toISOString() }).eq("id", id);
      if (error) { li.querySelector("[data-msg]").textContent = friendly(error); return; }
      again();
    };
  });
}

/* ---- Chat: inbox and one-to-one threads ---- */
async function tChat(pane, g, D, id){
  const act = D.studs.filter(s => s.status === "active");
  if (id) {
    const s = D.studs.find(x => x.id === id);
    if (!s) { pane.innerHTML = `<p class="notice">This student isn't in ${esc(g.name)}.</p>`; return; }
    pane.innerHTML = `<div>${link("/teacher/chat", "← All chats", "btn small ghost")}</div>
      <section class="card"><div class="row" style="gap:12px;flex-wrap:nowrap">${avatar(s.first_name, 40)}<div><h2>${esc(s.first_name)}</h2><span class="muted">${esc(D.classOf(s.class_id).name)} · ${link("/teacher/students/" + s.id, "View report", "")}</span></div></div>
      ${s.status === "active" ? `<div id="thread"></div>` : `<p class="muted m0">Chat opens once ${esc(s.first_name)} joins.</p>`}</section>`;
    if (s.status === "active") chatThread(document.getElementById("thread"), s, true, s.first_name);
    return;
  }
  const { data } = await sb.from("chat_messages").select("student_id,body,from_teacher,created_at,read_at").eq("group_id", g.id).eq("kind", "chat").order("created_at", { ascending: false }).limit(400);
  const th = new Map();
  (data || []).forEach(m => { const t = th.get(m.student_id) || { last: m, unread: 0 }; if (!m.from_teacher && !m.read_at) t.unread++; th.set(m.student_id, t); });
  const withMsgs = act.filter(s => th.has(s.id)).sort((a, b) => th.get(b.id).last.created_at.localeCompare(th.get(a.id).last.created_at));
  const without = act.filter(s => !th.has(s.id));
  pane.innerHTML = `<section class="card"><div class="row between"><h2>Chat</h2>${link("/teacher/students", "Message several students", "btn small ghost")}</div>
    ${withMsgs.length ? `<ul class="inbox">${withMsgs.map(s => { const t = th.get(s.id);
      return `<li><a href="/teacher/chat/${s.id}" data-link class="${t.unread ? "unread" : ""}">${avatar(s.first_name, 40)}<div class="ib-main"><div class="row between"><strong>${esc(s.first_name)}</strong><span class="hint">${timeAgo(t.last.created_at)}</span></div>
        <span class="ib-last">${t.last.from_teacher ? "You: " : ""}${esc(t.last.body)}</span></div>${t.unread ? `<span class="badge">${t.unread}</span>` : ""}</a></li>`; }).join("")}</ul>`
      : `<div class="empty">No messages yet.</div>`}
    ${without.length ? `<h3 style="margin-top:8px">Start a chat</h3><div class="chips">${without.map(s => link("/teacher/chat/" + s.id, esc(s.first_name), "chip")).join("")}</div>` : ""}
    ${!act.length ? `<p class="hint m0">Chat opens with each student once they join.</p>` : ""}
    <p class="hint m0">For homework and class notes for everyone, use the Classes tab.</p></section>`;
}

/* School document (stage 34): the owner can open it, remove it, or add one later. */
async function schoolDoc(g){
  const box = document.getElementById("doc-in"); if (!box) return;
  const { data } = await sb.from("group_private").select("doc_path,doc_name").eq("group_id", g.id).maybeSingle();
  const d = data && data.doc_path ? data : null;
  box.innerHTML = d ? `<span>${ICO.note} ${esc(d.doc_name || "Document")}</span><button class="btn tiny ghost" type="button" data-doc-open>Open</button><button class="file-x" type="button" data-doc-rm aria-label="Remove document" title="Remove document">\u00d7</button><span class="hint" data-doc-out role="status"></span>`
    : `<input type="file" id="doc-new" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"><button class="btn tiny" type="button" data-doc-up>Upload</button><span class="hint" data-doc-out role="status"></span>`;
  const out = m => { const o = box.querySelector("[data-doc-out]"); if (o) o.textContent = m; };
  const op = box.querySelector("[data-doc-open]");
  if (op) op.onclick = async () => { const { data: s } = await sb.storage.from("school-docs").createSignedUrl(d.doc_path, 60); if (s && s.signedUrl) window.open(s.signedUrl, "_blank", "noopener"); };
  const rm = box.querySelector("[data-doc-rm]");
  if (rm) rm.onclick = async () => {
    if (!rm.dataset.sure) { rm.dataset.sure = "1"; rm.classList.add("sure"); rm.textContent = "Tap again to remove"; return; }
    rm.disabled = true;
    const r = await sb.from("group_private").update({ doc_path: null, doc_name: null }).eq("group_id", g.id);
    if (r.error) { rm.disabled = false; return out(friendly(r.error)); }
    sb.storage.from("school-docs").remove([d.doc_path]).then(() => {}, () => {});
    schoolDoc(g); };
  const upb = box.querySelector("[data-doc-up]");
  if (upb) upb.onclick = async () => {
    const f = document.getElementById("doc-new").files[0];
    if (!f) return out("Please choose a file first.");
    if (!/^(application\/pdf|image\/(jpeg|png|webp|heic))$/.test(f.type)) return out("Only a PDF or a picture (JPG, PNG) can be attached.");
    if (f.size > 10485760) return out("That file is bigger than 10 MB. Please pick a smaller one.");
    upb.disabled = true; out("Uploading…");
    const ext = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" }[f.type];
    const path = `${g.id}/${crypto.randomUUID()}.${ext}`;
    const up = await sb.storage.from("school-docs").upload(path, f, { contentType: f.type });
    const r = up.error ? up : await sb.from("group_private").upsert({ group_id: g.id, doc_path: path, doc_name: f.name.slice(0, 120) }, { onConflict: "group_id" });
    if (r.error) { upb.disabled = false; if (!up.error) sb.storage.from("school-docs").remove([path]).then(() => {}, () => {}); return out(friendly(r.error)); }
    schoolDoc(g); };
}

/* ---- My page (public group page) ---- */
function tPage(pane, g, again){
  const page = groupUrl(g.slug);
  pane.innerHTML = `<section class="card"><div class="row between"><h2>Your public page</h2>${g.approved ? `<span class="pill ok">Public</span>` : `<span class="pill wait">Waiting for approval</span>`}</div>
    <div class="code">${esc(bare(page))}</div>
    <div class="row"><a class="btn small ghost" href="${page}" ${C.rootDomain ? "" : "data-link"}>View page</a><button class="btn small ghost" type="button" data-copy="${esc(page)}">Copy link</button>
      ${g.approved ? `<a class="btn small wa" target="_blank" rel="noopener" href="${wa("*" + g.name + "*\nClasses and registration\n\n" + page)}">Share on WhatsApp</a><a class="btn small ghost" href="mailto:?subject=${encodeURIComponent(g.name)}&body=${encodeURIComponent(g.name + "\n" + page)}">Email</a>` : ""}</div>
    <form id="pg" style="margin-top:8px">${groupForm(g)}<div class="row"><button class="btn" type="submit">Save</button><span class="hint" data-out role="status"></span></div></form>
    ${g.staff || g.adminView ? "" : `<div class="doc-box" id="doc-box"><strong>A document about your school</strong><span class="hint">Only you and ${BN} can see it.</span><div id="doc-in" class="row">${LOADING}</div></div>`}</section>
    <p class="hint m0">Run a completely separate school or group? <button class="link-btn" type="button" id="add-group">Add another group</button></p>`;
  document.getElementById("add-group").onclick = () => viewNewGroup(true);
  if (document.getElementById("doc-box")) schoolDoc(g);
  pane.querySelector("[data-copy]").onclick = e => copy(page, e.currentTarget);
  document.getElementById("pg").onsubmit = async e => {
    e.preventDefault(); const out = e.target.querySelector("[data-out]");
    const { error } = await sb.from("groups").update(groupValues()).eq("id", g.id);
    if (error) { out.textContent = friendly(error); return; }
    again();
  };
}

const artIcon = t => ({ dance: IC.dance, karlakattai: IC.clubs, yoga: IC.yoga, art: IC.palette, other: IC.more })[t] || IC.music;
/* City search for the group form: suggestions from OpenStreetMap (Photon). If the search can't be reached, typing still works. */
let locT = null, locSeq = 0;
const locLabel = f => { const p = f.properties || {}; return [p.name, p.state && p.state !== p.name ? p.state : "", p.country].filter(Boolean).join(", "); };
async function locSearch(inp){
  const list = document.getElementById("gf-loc-list"); if (!list) return;
  const q = inp.value.trim(), seq = ++locSeq, hide = () => { list.hidden = true; list.innerHTML = ""; inp.setAttribute("aria-expanded", "false"); };
  if (q.length < 2) return hide();
  let items = [];
  try {
    const lang = ["en", "de", "fr"].includes((navigator.language || "en").slice(0, 2)) ? navigator.language.slice(0, 2) : "en";
    const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lang=${lang}&layer=city&layer=district&layer=locality`);
    if (!r.ok) throw 0;
    items = [...new Set(((await r.json()).features || []).map(locLabel).filter(t => t && t.length <= 120))].slice(0, 6);
  } catch (e) { return hide(); }
  if (seq !== locSeq || !inp.isConnected) return;
  if (!items.length) return hide();
  list.innerHTML = items.map(t => `<li role="option"><button type="button" data-loc="${esc(t)}">${esc(t)}</button></li>`).join("");
  list.hidden = false; inp.setAttribute("aria-expanded", "true");
}
document.addEventListener("input", e => { if (e.target.id === "gf-loc") { clearTimeout(locT); locT = setTimeout(() => locSearch(e.target), 300); } });
document.addEventListener("click", e => {
  const b = e.target.closest("[data-loc]"), list = document.getElementById("gf-loc-list"); if (!list) return;
  if (b) { const inp = document.getElementById("gf-loc"); inp.value = b.dataset.loc; inp.focus(); }
  if (b || !e.target.closest(".loc-wrap")) { locSeq++; list.hidden = true; list.innerHTML = ""; document.getElementById("gf-loc")?.setAttribute("aria-expanded", "false"); }
});

function groupForm(g = {}){
  return `
    <div class="two"><label for="gf-name">School name<input id="gf-name" required minlength="2" maxlength="80" value="${esc(g.name)}" placeholder="For example: Priya's Arts Academy"></label>
    <label for="gf-teacher">Your name, as families will see it<input id="gf-teacher" required maxlength="80" value="${esc(g.teacher_name)}"></label></div>
    <div class="loc-wrap"><label for="gf-loc">City or town<input id="gf-loc" maxlength="120" value="${esc(g.location)}" placeholder="Start typing, e.g. Chennai" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="gf-loc-list"></label>
      <ul id="gf-loc-list" class="loc-list" role="listbox" hidden></ul></div></div>
    <label class="check" for="gf-online"><input id="gf-online" type="checkbox" ${g.is_online ? "checked" : ""}>Classes are offered online</label>
    <label for="gf-bio">About your school<span class="hint">You can add more later.</span><textarea id="gf-bio" maxlength="1500" placeholder="For example: who teaches, what students learn, and who the classes are for.">${esc(g.bio)}</textarea></label>`;
}
const groupValues = () => ({ name: val("gf-name"), teacher_name: val("gf-teacher"), location: val("gf-loc") || null, is_online: document.getElementById("gf-online").checked, bio: val("gf-bio") || null });

/* ---------- Register your school: one page (account + school), then a "waiting for approval" screen ----------
   The form is kept in this tab while the account is being created, because signing in redraws the page. */
const SR_KEY = "gs.school.draft";
/* Step 1: a teacher registers (name, email, mobile). Step 2: the admin confirms the person. Step 3: they set up the school.
   The form is kept in this tab while the account is being created, because signing in redraws the page. */
const myApplication = async () => { const r = await sb.from("applicants").select("*").eq("user_id", user.id); return r.error ? { error: r.error } : { data: (r.data || [])[0] || null }; };
function applyWaiting(){
  document.title = "Waiting for confirmation · " + BN;
  $app.innerHTML = `<section class="card narrow stack sr-done">
    <span class="eyebrow">Thank you</span><h1 class="page-h">Your registration is received</h1>
    <p class="m0"><span class="pill wait">Waiting for confirmation</span></p>
    <p class="m0"><strong>${BN} will confirm your registration, usually within a day.</strong> We may call or message you first.</p>
    <p class="m0">Once you are confirmed, sign in here to set up your school, classes and students.</p>
    <ol class="sr-steps"><li class="done"><b>1</b><span>Register</span></li><li><b>2</b><span>${BN} confirms you</span></li><li><b>3</b><span>Set up your school and classes</span></li></ol>
    <div class="row"><button class="btn ghost" type="button" id="sw-again">Check again</button>${roles.admin ? link("/admin", "Open the admin page", "btn") : ""}</div></section>`;
  document.getElementById("sw-again").onclick = () => location.reload();
}
const schoolWaiting = applyWaiting;
function applyDeclined(){
  document.title = "Registration · " + BN;
  $app.innerHTML = `<section class="card narrow stack sr-done">
    <h1 class="page-h">Your registration was not approved</h1>
    <p class="m0">${BN} could not confirm this registration. If you think this is a mistake, please email <a href="mailto:${LEGAL_EMAIL()}">${LEGAL_EMAIL()}</a>.</p></section>`;
}
// A paused or deleted school: the owner can ask Gurushishya to bring it back (stage 39). The lead admin answers on the admin page.
async function schoolPaused(g){
  const gone = !!g.deleted_at;
  document.title = (gone ? "Deleted · " : "Paused · ") + BN;
  const { data } = await sb.from("reactivation_requests").select("created_at,answered_at,approved").eq("group_id", g.id).order("created_at", { ascending: false }).limit(1);
  const last = (data || [])[0], open = last && !last.answered_at;
  const day = d => new Date(d).toLocaleDateString(undefined, { month: "long", day: "numeric" });
  $app.innerHTML = `<section class="card narrow stack sr-done">
    <span class="eyebrow">${esc(g.name)}</span><h1 class="page-h">${gone ? "Your school was deleted" : "Your school is paused"}</h1>
    <p class="m0"><span class="pill wait">${gone ? "Deleted" : "Paused"} by ${BN}</span></p>
    <p class="m0">${gone ? `Your school's page, classes and links are switched off. It can be brought back for 30 days after it was deleted.`
      : `Your school's page and registration links are switched off for now. Nothing has been lost.`}</p>
    <div id="re-box">${open ? `<div class="notice ok"><strong>Request sent ${day(last.created_at)}.</strong> ${BN} will look at it and let you know.</div>`
      : `${last && last.approved === false ? `<p class="hint m0">Your last request was not approved. You can ask again with a short note.</p>` : ""}
      <form id="re-form" class="stack"><label for="re-note">A short note for ${BN} (optional)<textarea id="re-note" rows="2" maxlength="500"></textarea></label>
        <div class="row"><button class="btn" type="submit">${gone ? "Ask to recover my school" : "Ask to reactivate my school"}</button></div><div id="re-out" role="status"></div></form>`}</div>
    <p class="hint m0">Questions? Email <a href="mailto:${LEGAL_EMAIL()}">${LEGAL_EMAIL()}</a>.</p>
    ${roles.admin ? `<div class="row">${link("/admin", "Open the admin page", "btn ghost")}</div>` : ""}</section>`;
  const f = document.getElementById("re-form");
  if (f) f.onsubmit = async ev => {
    ev.preventDefault(); const b = f.querySelector("button"); b.disabled = true;
    const { error } = await sb.rpc("request_reactivation", { gid: g.id, note: document.getElementById("re-note").value });
    if (error) { b.disabled = false; document.getElementById("re-out").innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    schoolPaused(g);
  };
}
function LEGAL_EMAIL(){ return (window.LEGAL && window.LEGAL.email) || "practysync@gmail.com"; }     // a school registered the earlier way and not yet approved sees the same screen
async function viewSchoolRegister(){
  document.title = "Register · " + BN;
  let draft = null; try { draft = JSON.parse(sessionStorage.getItem(SR_KEY) || "null"); } catch (e) {}
  // A student, parent or teacher can register a school with the same email (one email, every role; SURESH 18 Dec 2026).
  if (user) {
    $app.innerHTML = LOADING;
    if (roles.owner) return go("/teacher");                         // already runs a school
    const mine = await myApplication();
    if (mine.data) { try { sessionStorage.removeItem(SR_KEY); } catch (e) {} return mine.data.status === "approved" ? viewNewGroup(false, mine.data) : mine.data.status === "declined" ? applyDeclined() : applyWaiting(); }
    const meta = (user.user_metadata || {}).school_reg;
    if ((draft && draft.go) || (meta && meta.name)) {  // just signed up (here, or from the confirm email in another browser): file the registration
      try { sessionStorage.removeItem(SR_KEY); } catch (e) {}
      const src = draft && draft.go ? { name: draft.owner, phone: draft.phone } : meta;
      draft = draft || { owner: src.name, phone: src.phone };
      const r = await sb.from("applicants").upsert({ name: src.name, phone: src.phone || null }, { onConflict: "user_id", ignoreDuplicates: true });
      if (!r.error || /applicants_pkey|duplicate key/i.test(r.error.message || "")) return viewSchoolRegister();   // already filed (the page can draw twice while signing in)
      draft.go = false; draft.err = friendly(r.error);
    }
  }
  const d = draft || {};
  // An old or already-used confirmation link lands here with an error. Say so, instead of showing a blank form.
  const le = linkError; linkError = "";
  const leBox = !le ? "" : user
    ? `<div class="notice stack" id="sr-le"><p class="m0"><strong>This confirmation link has already been used, or it is too old.</strong></p>
        <p class="m0">You're signed in as <strong>${esc(user.email || "")}</strong>. If you meant a different account, sign out and sign in with that one.</p>
        <div class="row"><button class="btn small" type="button" id="sr-le-out">Sign out</button></div></div>`
    : `<div class="notice stack" id="sr-le"><p class="m0"><strong>This confirmation link has already been used, or it is too old.</strong> Each link works only once.</p>
        <p class="m0">Already confirmed your email? ${link("/signin?next=/teacher", "Sign in here", "btn small")}</p>
        <form id="sr-le-f" class="stack" novalidate><label for="sr-le-email">Not confirmed yet? Type your email and we'll send a new link.<input id="sr-le-email" type="email" autocomplete="email" inputmode="email" value="${esc(d.email || "")}"></label>
          <div class="row"><button class="btn small" type="submit">Send a new link</button></div><p class="hint m0" id="sr-le-msg" role="status"></p></form></div>`;
  $app.innerHTML = `<section class="card narrow wide">
    <h1 class="page-h setup-h"><span class="si-ico setup-ico">${SCHOOL_ICON}</span><span>Register your school</span></h1>
    ${leBox}
    ${user || !C.googleClientId ? "" : `<div class="signin"><button type="button" class="btn gg" id="sr-google">${G_ICON}<span>Continue with Google</span></button>
      <div class="or"><span>or use your email</span></div></div>`}
    <form id="sr" novalidate>
      <label for="sr-owner">Your name<input id="sr-owner" required maxlength="80" autocomplete="name" value="${esc(d.owner || (user && (user.user_metadata || {}).full_name) || "")}"></label>
      ${user ? `<p class="m0 sr-as">Signed in as <strong>${esc(user.email || "")}</strong></p>` : `
      <label for="sr-email">Email<input id="sr-email" type="email" required autocomplete="email" inputmode="email" value="${esc(d.email || "")}"></label>`}
      <label for="sr-phone">Mobile number (optional)<input id="sr-phone" type="tel" maxlength="20" autocomplete="tel" inputmode="tel" value="${esc(d.phone || "")}" placeholder="With country code, for example +1 416 555 0123">
        </label>
      ${user ? "" : `<div class="two"><label for="sr-pass">Make a new password for ${BN}<input id="sr-pass" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label>
      <label for="sr-pass2">Type it again<input id="sr-pass2" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label></div><span class="hint">8 or more characters.</span>`}
      <label class="check" for="sr-agree"><input id="sr-agree" type="checkbox"><span>I have read and agree to the ${legalLink("teacher", "Teacher Agreement")} and the ${legalLink("privacy", "Privacy Policy")}.</span></label>
      <div class="row"><button class="btn big" type="submit">Register</button></div>
      <div id="sr-out" role="status">${d.err ? `<div class="notice">${esc(d.err)}</div>` : ""}</div>
      ${user ? "" : `<p class="hint m0">Already registered? ${link("/signin?next=/teacher", "Sign in here")}.</p>`}
    </form></section>`;
  const $ = id => document.getElementById(id), out = $("sr-out"), fail = (m, id) => { out.innerHTML = `<div class="notice">${esc(m)}</div>`; if (id) $(id).focus(); };
  if ($("sr-google")) $("sr-google").onclick = async () => { const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: siteUrl("/school/new"), queryParams: { prompt: "select_account" } } }); if (error) fail(friendly(error)); };
  if ($("sr-le-out")) $("sr-le-out").onclick = () => $("signout")?.click();
  if ($("sr-le-f")) $("sr-le-f").onsubmit = async e => {
    e.preventDefault();
    const em = $("sr-le-email").value.trim().toLowerCase(), msg = $("sr-le-msg"), b = e.target.querySelector("button");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { msg.textContent = "Please check the email address."; return $("sr-le-email").focus(); }
    b.disabled = true;
    const { error } = await sb.auth.resend({ type: "signup", email: em, options: { emailRedirectTo: siteUrl("/school/new") } });
    b.disabled = false;
    msg.textContent = error ? friendly(error) : "Done. If this email still needs confirming, a new link is on its way. Check your inbox and the spam folder. If it's already confirmed, just sign in.";
  };
  $("sr").onsubmit = async e => {
    e.preventDefault();
    const clean = v => String(v || "").trim().replace(/\s+/g, " ");
    const v = { owner: clean($("sr-owner").value), phone: clean($("sr-phone").value) };
    if (/^[0-9]{10}$/.test(v.phone.replace(/[ ().-]/g, ""))) v.phone = "+1 " + v.phone;   // 10 digits with no country code: a Canadian or US number
    if (v.owner.length < 2) return fail("Please type your name.", "sr-owner");
    let email = "", pass = "";
    if (!user) {
      email = $("sr-email").value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Please check the email address.", "sr-email");
      if (emailTypo(email)) return fail(emailTypo(email), "sr-email");
    }
    if (v.phone && !/^[+]?[0-9 ().-]{7,20}$/.test(v.phone)) return fail("Please check the mobile number, with the country code, or leave it empty.", "sr-phone");
    if (!user) {
      pass = $("sr-pass").value;
      if (pass.length < 8) return fail("Please choose a password with at least 8 characters.", "sr-pass");
      if (pass !== $("sr-pass2").value) return fail("The two passwords don't match. Please type them again.", "sr-pass2");
    }
    if (!$("sr-agree").checked) return fail("Please tick the box to agree.", "sr-agree");
    const btn = e.target.querySelector("button[type=submit]"); btn.disabled = true; out.innerHTML = "";
    if (user) {
      const r = await sb.from("applicants").upsert({ name: v.owner, phone: v.phone || null }, { onConflict: "user_id", ignoreDuplicates: true }); btn.disabled = false;
      if (r.error && !/applicants_pkey|duplicate key/i.test(r.error.message || "")) return fail(friendly(r.error));
      return viewSchoolRegister();
    }
    // Keep the form, then create the account. Signing in redraws this page, which then files the registration.
    try { sessionStorage.setItem(SR_KEY, JSON.stringify({ ...v, email, go: true })); } catch (er) {}
    const undo = () => { try { sessionStorage.setItem(SR_KEY, JSON.stringify({ ...v, email, go: false })); } catch (er) {} btn.disabled = false; };
    const r = await sb.auth.signUp({ email, password: pass, options: { emailRedirectTo: siteUrl("/school/new"), data: { has_password: true, name: v.owner, agreed_teacher: new Date().toISOString(), school_reg: { name: v.owner, phone: v.phone } } } });
    if (r.error) { undo(); return fail(friendly(r.error)); }
    if (r.data?.session) return;                                   // signed in: the page finishes by itself
    if (r.data?.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0) {
      const again = await sb.auth.signInWithPassword({ email, password: pass });   // they already have an account
      if (!again.error) return;
      undo(); return fail("This email already has a " + BN + " account. Please use a different email for your school.", "sr-email");
    }
    btn.disabled = false;
    $app.innerHTML = `<section class="card narrow stack"><h1 class="page-h setup-h"><span class="si-ico setup-ico">${SCHOOL_ICON}</span><span>Check your confirmation email</span></h1>
      <p class="m0">We sent a confirmation email to <strong>${esc(email)}</strong>.</p>
      <p class="m0">Tap the link in it to confirm your email. Then you can set up your school straight away.</p>
      ${resendBtn(email, siteUrl("/school/new"))}</section>`;
  };
}

function viewNewGroup(more = false, me = null){
  $app.innerHTML = `<section class="card narrow wide">
    <h1 class="page-h setup-h"><span class="si-ico setup-ico">${SCHOOL_ICON}</span><span>Set up your school</span></h1>
    ${me ? `<p class="m0 sr-as">Welcome, ${esc(String(me.name).split(/\s+/)[0])}. Tell us about your school.</p>` : ""}
    <form id="ng">${groupForm(me ? { teacher_name: me.name } : {})}
      <label for="gf-doc">A document about your school (optional)<span class="hint">For example a brochure or flyer. Only ${BN} sees it, and it helps us approve your school faster. PDF or picture, up to 10 MB.</span>
        <input id="gf-doc" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"></label>
      <label class="check" for="gf-agree"><input id="gf-agree" type="checkbox" required><span>I have read and agree to the ${legalLink("teacher", "Teacher Agreement")} and the ${legalLink("privacy", "Privacy Policy")}.</span></label>
      <div class="row"><button class="btn" type="submit">Create my school</button>${more ? link("/teacher", "Cancel", "btn ghost") : ""}</div>
      <div id="ng-out" role="status"></div></form></section>`;
  // The web address is made from the school name (people found the box confusing). A school page is made for them;
  // they can change it any time under "My page".
  const name = document.getElementById("gf-name");
  const base = () => { let x = slugify(name.value); if (x.length < 3) x = (x + "-school").replace(/^-/, ""); return x.slice(0, 40).replace(/-+$/, ""); };
  // (No sentence about the school page here: SURESH 18 Dec 2026, keep the form simple.)
  document.getElementById("ng").onsubmit = async e => {
    e.preventDefault(); const b = e.target.querySelector("button[type=submit]"); b.disabled = true;
    const doc = document.getElementById("gf-doc").files[0];
    const docBad = doc && (!/^(application\/pdf|image\/(jpeg|png|webp|heic))$/.test(doc.type) ? "Only a PDF or a picture (JPG, PNG) can be attached." : doc.size > 10485760 ? "That file is bigger than 10 MB. Please pick a smaller one." : "");
    if (docBad) { b.disabled = false; document.getElementById("ng-out").innerHTML = `<div class="notice">${docBad}</div>`; return; }
    let data, error;
    for (let i = 1; i <= 6; i++) {   // name taken? try name-2, name-3 …
      const s = i === 1 ? base() : (base().slice(0, 36).replace(/-+$/, "") + "-" + (i === 6 ? Math.random().toString(36).slice(2, 6) : i));
      ({ data, error } = await sb.from("groups").insert({ ...groupValues(), slug: s, owner_id: user.id, agreed_at: new Date().toISOString() }).select().single());
      if (!error || !/duplicate key|groups_slug_key/i.test(error.message || "")) break;
    }
    b.disabled = false;
    if (error) { document.getElementById("ng-out").innerHTML = `<div class="notice">${esc(friendly(error))}</div>`; return; }
    roles.teacher = true; store.set("riyaz.group", data.id);
    if (doc) {   // the school's own folder in a private bucket; only the owner and the Gurushishya admin can open it (stage 34)
      const ext = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" }[doc.type];
      const path = `${data.id}/${crypto.randomUUID()}.${ext}`;
      const up = await sb.storage.from("school-docs").upload(path, doc, { contentType: doc.type });
      const r = up.error ? up : await sb.from("group_private").upsert({ group_id: data.id, doc_path: path, doc_name: doc.name.slice(0, 120) }, { onConflict: "group_id" });
      if (r.error) {
        if (!up.error) sb.storage.from("school-docs").remove([path]).then(() => {}, () => {});
        document.getElementById("ng").innerHTML = `<div class="notice">Your school is set up, but the document didn't upload (${esc(friendly(r.error))}). You can send it to ${BN} later.</div>
          <div class="row">${link("/teacher/classes", "Continue", "btn")}</div>`;
        return;
      }
    }
    go("/teacher/classes");
  };
}

// App activity: one ping a minute while the page is open and in front (signed-in accounts only). Only the lead admin sees it.
setInterval(() => { if (user && document.visibilityState === "visible") sb.rpc("ping_activity").then(() => {}, () => {}); }, 60000);
document.addEventListener("visibilitychange", () => { if (user && document.visibilityState === "visible") sb.rpc("ping_activity").then(() => {}, () => {}); });

/* Show-password eye on every password box (like Google and Microsoft sign-in). */
const EYE_ON = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_OFF = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10.5 7 10.5 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.4 8.5 1.5 12 1.5 12s4 7 10.5 7a9.6 9.6 0 0 0 4.7-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>`;
function addEyes(){
  document.querySelectorAll('input[type="password"]:not([data-eye])').forEach(i => {
    i.dataset.eye = "1";
    const w = document.createElement("span"); w.className = "pw-wrap";
    i.parentNode.insertBefore(w, i); w.appendChild(i);
    const b = document.createElement("button"); b.type = "button"; b.className = "pw-eye"; b.setAttribute("aria-label", "Show password"); b.innerHTML = EYE_ON;
    b.onclick = e => { e.preventDefault(); const show = i.type === "password"; i.type = show ? "text" : "password";
      b.setAttribute("aria-label", show ? "Hide password" : "Show password"); b.innerHTML = show ? EYE_OFF : EYE_ON; i.focus(); };
    w.appendChild(b);
  });
}
new MutationObserver(addEyes).observe(document.body, { childList: true, subtree: true });

init();
})();
