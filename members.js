// Members area (/members): sign in, join, password reset and "My account".
// Uses Netlify Identity, the same login the team portal uses. Only raavanaa.org has it; RaavanaaPost stays open.
// Team access is decided on the server (/api/portal/me): Identity role, PORTAL_ADMINS, or added by an admin in the portal
// (Team & logins, 20 Nov 2026). Team members who sign in here go straight to the team dashboard.
const ID_URL = "https://esm.sh/@netlify/identity@2.0.0";
let ID = null;
// Wait for keep-signed-in.js first (2 Dec 2026): it puts the sign-in cookies back and refreshes the token, so the
// library does not wipe a saved sign-in when the app was closed and opened again.
const keepSignedIn = () => window.raavAuth ? window.raavAuth.ready : new Promise(res => {
  const s = document.createElement("script"); s.src = "/keep-signed-in.js?v=1";
  s.onload = () => (window.raavAuth ? window.raavAuth.ready : Promise.resolve()).then(res); s.onerror = () => res(); document.head.appendChild(s);
});
const identity = async () => { if (!ID) { await keepSignedIn(); ID = await import(ID_URL); } return ID; };

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const onTa = /^\/ta(\/|$)/.test(location.pathname);
const HOME = onTa ? "/ta/members" : "/members";
const niceError = (err, fallback) => {
  const m = String((err && err.message) || "");
  if (/invalid_grant|invalid.*(password|credentials)|No user found/i.test(m)) return "That email and password do not match. Try again, or reset your password.";
  if (/not.*confirmed|email_not_confirmed/i.test(m)) return "Please confirm your email first. Open the link we sent you.";
  if (/already.*registered|exists/i.test(m)) return "There is already an account with that email. Sign in instead.";
  if (/signups? not allowed|disabled/i.test(m)) return "Joining is not open yet. Ask the Raavanaa team for an invite.";
  if (/password.*(short|least|characters)/i.test(m)) return "Please use a password of at least 8 characters.";
  return m && m.length < 140 ? m : fallback;
};

/** The signed-in member, or null. Other pages (for example Donate) can use this to fill in the name and email. */
export async function getMember() {
  try { const id = await identity(); return await id.getUser(); } catch (e) { return null; }
}

// "?next=/initiate": after signing in or confirming the email, go back there. Kept for a day in localStorage,
// because the confirmation email may open in a new tab. Only paths on this site are accepted (with a plain query such as
// ?s=<token> for a sponsor's own page, 24 Dec 2026).
const NEXT_KEY = "raav-next";
const LINK_KEY = "raav-link-asked";   // this browser asked for an emailed sign-in link (kept a day)
const nextFromUrl = new URLSearchParams(location.search).get("next") || "";
if (/^\/[a-z0-9\/-]*(\?[a-z0-9=&-]*)?(#[a-z0-9-]*)?$/i.test(nextFromUrl) && !nextFromUrl.startsWith("//")) { try { localStorage.setItem(NEXT_KEY, JSON.stringify({ to: nextFromUrl, at: Date.now() })); } catch (e) {} }
// Is this person on the team (can open the dashboard)? Asks the server, which knows who an admin added.
async function isTeam() {
  try { const r = await fetch("/api/portal/me", { credentials: "same-origin" }); return r.ok; } catch (e) { return false; }
}
// Right after signing in, team members land on the team dashboard (SURESH, 20 Nov 2026: "once signed in I need the admin page").
async function toDashboard() {
  try { if (JSON.parse(localStorage.getItem(NEXT_KEY) || "null")) return false; } catch (e) {}
  if (!(await isTeam())) return false;
  location.replace("/portal#/dashboard"); return true;
}
function goNext() {
  try {
    const n = JSON.parse(localStorage.getItem(NEXT_KEY) || "null");
    localStorage.removeItem(NEXT_KEY);
    if (n && n.to && Date.now() - n.at < 864e5) { location.replace(n.to); return true; }
  } catch (e) {}
  return false;
}

export async function render(app, site) {
  // Links from Identity emails arrive with a token in the address.
  const h = location.hash;
  const tok = k => { const m = h.match(new RegExp(k + "=([^&]+)")); return m ? decodeURIComponent(m[1]) : ""; };
  const clean = () => history.replaceState(null, "", HOME);
  if (tok("invite_token")) { location.replace("/portal" + h); return; }
  if (tok("recovery_token")) { const t = tok("recovery_token"); clean();
    // An emailed sign-in link (24 Dec 2026): sign straight in, no new password asked.
    let asked = null; try { asked = JSON.parse(localStorage.getItem(LINK_KEY) || "null"); } catch (e) {}
    if (asked && Date.now() - asked.at < 864e5) { try { localStorage.removeItem(LINK_KEY); } catch (e) {} return linkSignIn(app, site, t); }
    return newPassword(app, t, site); }
  if (tok("confirmation_token")) {
    const t = tok("confirmation_token"); clean();
    try { const id = await identity(); await id.confirmEmail(t); return account(app, site, "Your email is confirmed. Welcome to Raavanaa!"); }
    catch (e) { return signedOut(app, site, "login", "That confirmation link has expired or was already used. Try signing in."); }
  }
  if (/access_token=|error=/.test(h)) { // coming back from "Continue with Google"
    let ok = false;
    try { const id = await identity(); await id.handleAuthCallback(); ok = true; } catch (e) { /* show the sign-in form below */ }
    clean();
    if (ok && await toDashboard()) return;
  }
  // "Sign out" in the menu or the app bar (SURESH, 20 Nov 2026): /members?signout signs out, then shows Sign in.
  if (new URLSearchParams(location.search).get("signout") !== null) {
    try { const id = await identity(); await id.logout(); } catch (e) { /* ignore */ }
    try { localStorage.removeItem("gotrue.user"); } catch (e) { /* none */ }
    history.replaceState(null, "", location.pathname);
    markNav(false); return signedOut(app, site, "login", "You are signed out.");
  }
  const me = await getMember();
  if (me) return account(app, site);
  // From the giving form (sponsors sign in at the amount, 24 Dec 2026): ?google=1 goes straight to Google,
  // ?link=1 opens "Email me a sign-in link".
  const qs = new URLSearchParams(location.search);
  if (qs.get("google") === "1" && !/access_token=|error=/.test(h)) {
    try { const id = await identity(); const st = await id.getSettings(); if (st.providers && st.providers.google) { id.oauthLogin("google"); return; } } catch (e) { /* fall back to the form */ }
  }
  if (qs.get("link") === "1") return signedOut(app, site, "link");
  return signedOut(app, site, new URLSearchParams(location.search).get("signin") !== null ? "login" : "join"); // Sign up first (SURESH 18 Nov); /members?signin opens Sign in
}

const header = (eyebrow, title, sub) => `<div class="m-head"><span class="m-ribbon">${esc(eyebrow)}</span>
  <h1 class="m-title" data-rot="title">${title}</h1>${sub ? `<p class="lede" data-rot="sub">${esc(sub)}</p>` : ""}</div>`;
// Sign in: three messages take turns at the top and under the picture (SURESH, 10 Nov 2026).
const JOIN_SETS = [
  { title: 'Join <span class="org">Raavanaa</span> Community', sub: "Make an account now, and soon you will see your gifts and receipts in one place.", cap: "A bridge between people who need a hand <br>and people ready to give one." },
  { title: 'Be part of a <span class="org">smile</span>', sub: "Members can start a moment for children they know, and follow it from the first call to the day itself.", cap: "One small idea can light up <br>a child's whole day." },
  { title: 'Give a <span class="org">hand</span>', sub: "Join free. Vouch for projects you know, volunteer near you, or give to a day of joy.", cap: "Everyone here is a volunteer, <br>and every gift is shown in the open." },
];
const SIGNIN_SETS = [
  { title: 'Welcome <span class="org">back</span>', sub: "Sign in to see your account. You do not need an account to read about our projects.", cap: "A bridge between people who need a hand <br>and people ready to give one." },
  { title: 'Every <span class="org">smile</span> counts', sub: "Sign in to follow the moments you started and the ones you helped make happen.", cap: "One small idea can light up <br>a child's whole day." },
  { title: 'Together we <span class="org">create</span>', sub: "Members can start a moment, vouch for one, and see where every rupee goes.", cap: "Everyone here is a volunteer, <br>and every gift is shown in the open." },
];
// The bridge picture from the Raavanaa Community poster, with its line underneath.
const hero = (small = false) => `<figure class="m-hero${small ? " small" : ""}">
    <picture><source srcset="/img/members-bridge.webp" type="image/webp"><img src="/img/members-bridge.jpg" alt="Neighbours crossing a little bridge to help each other: carrying food, a box, a hand for an elder." width="941" height="395"></picture>
    ${small ? "" : `<figcaption data-rot="cap">A bridge between people who need a hand <br>and people ready to give one.</figcaption>`}
  </figure>`;
const ICONS = {
  join: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="16" r="8"/><path d="M8 42c2-9 8-14 16-14s14 5 16 14"/></svg>',
  give: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 22s-9-6-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 12-9 12z" class="fill"/><path d="M6 34c6-4 12-4 18 0h10c2 0 2 4 0 4H22"/><path d="M6 42h24l12-8c2-2 0-5-3-4l-9 5"/></svg>',
  see: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="6" width="26" height="34" rx="3"/><path d="M15 32v-6M21 32V20M27 32v-9"/><circle cx="36" cy="36" r="7" class="fill"/><path d="M33 36l2 2 4-4" class="tick"/></svg>'
};
const steps = () => `<ol class="m-steps">
    <li>${ICONS.join}<b>Join</b><span>Make a free account in a minute.</span></li>
    <li>${ICONS.give}<b>Give openly</b><span>Soon: give by card. Every cost is shown clearly.</span></li>
    <li>${ICONS.see}<b>See results</b><span>Your gifts, receipts and the smiles they made, in one place.</span></li>
  </ol>`;

async function signedOut(app, site, mode = "login", msg = "") {
  let settings = { disableSignup: true, providers: {} };
  try { const id = await identity(); settings = await id.getSettings(); } catch (e) { /* keep defaults */ }
  const canJoin = !settings.disableSignup;
  const ask = mode === "join" && !canJoin; // sign-ups are invite-only in Netlify: collect a request instead
  const google = settings.providers && settings.providers.google;
  if (mode === "link") return linkForm(app, site, google, msg);
  const join = mode === "join";
  app.innerHTML = `<section class="intro about-page member-page">
    ${header("Members", join ? "Join <span class=\"org\">Raavanaa</span> Community" : "Welcome <span class=\"org\">back</span>",
      join ? "Make an account now, and soon you will see your gifts and receipts in one place."
           : "Sign in to see your account. You do not need an account to read about our projects.")}
    ${hero()}
    <div class="member-grid">
      <form class="panel form member-card" id="m-form" novalidate>
        <div class="member-tabs" role="tablist">
          <button type="button" role="tab" aria-selected="${join}" data-mode="join">Sign up</button>
          <button type="button" role="tab" aria-selected="${!join}" data-mode="login">Sign in</button></div>
        ${ask ? `<p class="member-flash">Joining is by invite while we get ready. Leave your name and email and we will send you an invite.</p>` : ""}
        ${google && !ask ? `<button type="button" class="btn ghost member-google" data-google><svg class="g-logo" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span>Continue with Google</span></button>
          <p class="member-or"><span>or with email</span></p>` : ""}
        ${join ? `<label>Your name<input name="name" autocomplete="name" required></label>` : ""}
        <label>Email<input name="email" type="email" autocomplete="${join ? "email" : "username"}" required></label>
        ${ask ? "" : `<label>Password<input name="password" type="password" minlength="8" autocomplete="${join ? "new-password" : "current-password"}" required>
          ${join ? `<span class="opt">At least 8 characters.</span>` : ""}</label>`}
        <button class="btn" type="submit">${ask ? "Ask for an invite" : join ? "Create my account" : "Sign in"}</button>
        ${ask ? "" : `<button type="button" class="member-link" data-forgot>${join ? "Already have an account? " : ""}Forgot your password?</button>`}
        ${ask ? "" : `<button type="button" class="member-link" data-mode="link">No password? Email me a sign-in link</button>`}
        <p class="note member-msg" role="status">${esc(msg)}</p>
      </form>
      <aside class="panel member-why">
        <h2>How it works for members</h2>
        ${steps()}
        <p class="note">Part of the Raavanaa team? Use the <a href="/portal">team portal</a>.</p>
      </aside>
    </div>
  </section>`;
  if (window.raavRotate) window.raavRotate(app, join ? JOIN_SETS : SIGNIN_SETS);
  const f = app.querySelector("#m-form"), out = f.querySelector(".member-msg");
  app.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => signedOut(app, site, b.dataset.mode));
  const g = app.querySelector("[data-google]");
  if (g) g.onclick = async () => { try { const id = await identity(); id.oauthLogin("google"); } catch (e) { out.textContent = niceError(e, "Google sign-in is not available right now."); } };
  f.onsubmit = async e => {
    e.preventDefault();
    if (!f.reportValidity()) return;
    const fd = new FormData(f), email = String(fd.get("email")).trim(), pw = String(fd.get("password"));
    const btn = f.querySelector("button[type=submit]"); btn.disabled = true; out.textContent = "One moment...";
    if (ask) { // saved under Forms → "updates" in Netlify, marked page = members-join
      try {
        const body = new URLSearchParams({ "form-name": "updates", page: "members-join", name: String(fd.get("name") || "").trim(), email });
        const r = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
        if (!r.ok) throw new Error();
        f.innerHTML = `<h2>Thank you!</h2><p>We have your request. We will email <b>${esc(email)}</b> an invite to join Raavanaa Community.</p>`;
      } catch (err) { out.textContent = "We could not send that. Please try again."; btn.disabled = false; }
      return;
    }
    try {
      const id = await identity();
      if (join) {
        const u = await id.signup(email, pw, { full_name: String(fd.get("name") || "").trim() });
        if (u && u.confirmedAt) return account(app, site, "Welcome to Raavanaa!");
        f.innerHTML = `<h2>Check your email</h2><p>We sent a link to <b>${esc(email)}</b>. Open it to confirm your account, then you are in.</p>
          <p class="note">Nothing there? Look in Spam or Promotions.</p>`;
        return;
      }
      await id.login(email, pw);
      if (await toDashboard()) return;
      account(app, site);
    } catch (err) {
      out.textContent = niceError(err, join ? "We could not create the account. Please try again." : "That did not work. Check the email and password.");
      btn.disabled = false;
    }
  };
  const fg = app.querySelector("[data-forgot]");
  if (fg) fg.onclick = async () => {
    const email = String(f.querySelector("[name=email]").value).trim();
    if (!email) { out.textContent = "Type your email first, then tap Forgot."; return; }
    try { const id = await identity(); await id.requestPasswordRecovery(email); out.textContent = "If that email has an account, a reset link is on its way."; }
    catch (err) { out.textContent = "We could not send the reset email. Please try again later."; }
  };
}

// "Email me a sign-in link" (24 Dec 2026, for sponsors and followers): no password to remember. Netlify Identity has no
// magic link of its own, so a new email gets a sign-up (with a random password nobody needs) and its confirmation link
// signs them in; an email that already has an account gets a reset link, which this browser then uses to sign straight in.
function linkForm(app, site, google, msg = "") {
  app.innerHTML = `<section class="intro about-page member-page">
    ${header("Members", 'Sign in with a <span class="org">link</span>', "We email you a link. Tap it and you are signed in. No password needed.")}
    ${hero(true)}
    <form class="panel form member-card" id="m-link" novalidate>
      ${google ? `<button type="button" class="btn ghost member-google" data-google><svg class="g-logo" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span>Continue with Google</span></button>
        <p class="member-or"><span>or with email</span></p>` : ""}
      <label>Your name <span class="opt">(if you are new)</span><input name="name" autocomplete="name" maxlength="80"></label>
      <label>Email<input name="email" type="email" autocomplete="email" required></label>
      <button class="btn" type="submit">Email me a sign-in link</button>
      <button type="button" class="member-link" data-mode="login">Sign in with a password instead</button>
      <p class="note member-msg" role="status">${esc(msg)}</p>
    </form></section>`;
  const f = app.querySelector("#m-link"), out = f.querySelector(".member-msg");
  app.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => signedOut(app, site, b.dataset.mode));
  const g = app.querySelector("[data-google]");
  if (g) g.onclick = async () => { try { const id = await identity(); id.oauthLogin("google"); } catch (e) { out.textContent = niceError(e, "Google sign-in is not available right now."); } };
  f.onsubmit = async e => {
    e.preventDefault();
    if (!f.reportValidity()) return;
    const email = String(f.querySelector("[name=email]").value).trim().toLowerCase(), name = String(f.querySelector("[name=name]").value).trim();
    const btn = f.querySelector("button[type=submit]"); btn.disabled = true; out.textContent = "One moment...";
    const pw = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, "0")).join("");
    try {
      const id = await identity();
      let sent = "signup";
      try { await id.signup(email, pw, { full_name: name || email.split("@")[0] }); }
      catch (err) {
        if (!/already|registered|exists/i.test(String(err && err.message))) throw err;
        await id.requestPasswordRecovery(email); sent = "link";
        try { localStorage.setItem(LINK_KEY, JSON.stringify({ at: Date.now() })); } catch (e2) {}
      }
      f.innerHTML = `<h2>Check your email</h2><p>We sent a link to <b>${esc(email)}</b>. Open it on this phone or computer and you are signed in${sent === "link" ? "" : " to your new Raavanaa account"}.</p>
        <p class="note">Nothing there after a minute? Look in Spam or Promotions. The email comes from Netlify for Raavanaa.</p>`;
    } catch (err) {
      out.textContent = /429|rate/i.test(String(err && err.message)) ? "We sent a link to this email a moment ago. Please check your inbox, or try again in a few minutes."
        : niceError(err, "We could not send the link. Please try again.");
      btn.disabled = false;
    }
  };
}
// Sign in with the token from an emailed link, without asking for a new password.
async function linkSignIn(app, site, token) {
  app.innerHTML = `<section class="intro about-page member-page">${header("Members", 'Signing you <span class="org">in</span>')}<p class="lede">One moment...</p></section>`;
  try {
    const r = await fetch("/.netlify/identity/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, type: "recovery" }) });
    const t = await r.json().catch(() => ({}));
    if (!r.ok || !t.access_token) throw new Error(t.msg || "expired");
    const end = "; path=/; secure; samesite=lax; max-age=" + 400 * 24 * 3600;
    document.cookie = "nf_jwt=" + encodeURIComponent(t.access_token) + end;
    if (t.refresh_token) document.cookie = "nf_refresh=" + encodeURIComponent(t.refresh_token) + end;
    const id = await identity(); await id.hydrateSession();
    return account(app, site, "You are signed in.");
  } catch (e) {
    return signedOut(app, site, "link", "That link has expired or was already used. Ask for a new one below.");
  }
}

function newPassword(app, token, site) {
  app.innerHTML = `<section class="intro about-page member-page">
    ${header("Members", "Choose a <span class=\"org\">new password</span>")}
    <form class="panel form member-card" id="m-pw">
      <label>New password<input name="password" type="password" minlength="8" autocomplete="new-password" required><span class="opt">At least 8 characters.</span></label>
      <button class="btn" type="submit">Save password</button>
      <button type="button" class="member-link" data-just-in>No password, just sign me in</button>
      <p class="note member-msg" role="status"></p>
    </form></section>`;
  const f = app.querySelector("#m-pw"), out = f.querySelector(".member-msg");
  app.querySelector("[data-just-in]").onclick = () => linkSignIn(app, site, token);
  f.onsubmit = async e => {
    e.preventDefault(); out.textContent = "One moment...";
    try { const id = await identity(); await id.recoverPassword(token, String(new FormData(f).get("password"))); account(app, null, "Your new password is saved."); }
    catch (err) { out.textContent = niceError(err, "That reset link has expired. Ask for a new one from the sign-in page."); }
  };
}

async function account(app, site, msg = "") {
  const me = await getMember();
  if (!me) return signedOut(app, site, "login", msg);
  if (goNext()) return;
  const name = me.name || (me.email || "").split("@")[0];
  const roles = [].concat(me.roles || [], me.role ? [me.role] : []);
  const team = roles.some(r => r === "admin" || r === "team") || await isTeam();
  const since = me.createdAt ? new Date(me.createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "";
  app.innerHTML = `<section class="intro about-page member-page">
    ${header("My account", `Welcome, <span class="org">${esc(name)}</span>`, since ? `Member since ${since}.` : "")}
    ${hero(true)}
    ${msg ? `<p class="member-flash" role="status">${esc(msg)}</p>` : ""}
    ${team ? `<p class="member-actions m-dash"><a class="btn" href="/portal#/dashboard">Open the team dashboard</a></p>` : ""}
    <section class="panel member-card m-requests" data-my-requests hidden>
      <h2>My requests</h2>
      <ul class="m-req-list" data-req-list></ul>
    </section>
    <section class="panel member-card m-requests" data-my-incharge hidden>
      <h2>Projects I'm in charge of</h2>
      <ul class="m-req-list" data-incharge-list></ul>
    </section>
    <section class="panel member-card m-requests" data-my-vouched hidden>
      <h2>Projects I vouched for</h2>
      <ul class="m-req-list" data-vouched-list></ul>
    </section>
    <section class="panel member-card m-requests" data-my-groups hidden>
      <h2>My groups</h2>
      <ul class="m-req-list" data-groups-run></ul>
    </section>
    <section class="panel member-card m-requests" data-my-follow hidden>
      <h2>Groups I follow</h2>
      <ul class="m-req-list" data-groups-follow></ul>
    </section>
    <section class="panel member-card m-requests" data-my-gifts hidden>
      <h2>Projects I follow</h2>
      <ul class="m-req-list" data-gift-list></ul>
    </section>
    <div class="member-grid">
      <section class="panel member-card">
        <h2>My donations</h2>
        <p>Card payments are not open yet. When they are, every gift you make while signed in will show here, with a receipt you can download.</p>
        <p class="note">You can already help by suggesting a project or volunteering.</p>
        <p class="member-actions"><a class="btn" href="${onTa ? "/ta" : ""}/initiated">See projects</a>${(window.RAAV_FEATURES || {}).volunteers === false ? "" : `<a class="btn ghost" href="${onTa ? "/ta" : ""}/volunteer">Volunteer</a>`}</p>
      </section>
      <form class="panel form member-card" id="m-me">
        <h2>My details</h2>
        <label>Name<input name="name" value="${esc(me.name || "")}" autocomplete="name"></label>
        <label>Email<input value="${esc(me.email || "")}" disabled></label>
        <button class="btn" type="submit">Save</button>
        <p class="note member-msg" role="status"></p>
      </form>
    </div>
    <p class="member-foot">${team ? `<a href="/portal#/dashboard">Open the team dashboard</a> · ` : ""}<button type="button" class="member-link" data-signout>Sign out</button></p>
  </section>`;
  // Community groups (23 Nov 2026): the groups this member runs and the ones they follow, with each one's latest news.
  if ((window.RAAV_FEATURES || {}).groups || (window.RAAV_FEATURES || {}).groupsQuiet) fetch("/api/groups/mine", { credentials: "same-origin" }).then(r => r.ok ? r.json() : null).then(d => {
    if (!d) return;
    const day = v => new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const li = g => `<li><a href="/g/${encodeURIComponent(g.slug)}"><b>${esc(g.name)}</b></a>
      <span>${g.latest ? esc(g.latest.body.length > 120 ? g.latest.body.slice(0, 118) + "…" : g.latest.body) : "No news yet"}</span>
      <small>${g.status === "listed" ? "" : "Waiting for the team's call · "}${esc(g.kind)}${g.latest ? " · " + esc(day(g.latest.at)) : ""}</small></li>`;
    const fill = (sel, list, extra) => { const box = app.querySelector(sel); if (!box) return; box.hidden = false; box.querySelector("ul").innerHTML = list.length ? list.map(li).join("") : extra; };
    fill("[data-my-groups]", d.run || [], `<li><span>Does your group collect in its own WhatsApp circle? <a href="/groups#register"><b>Register your group</b></a> and get a page on Raavanaa.</span></li>`);
    if ((d.follow || []).length) fill("[data-my-follow]", d.follow, "");
  }).catch(() => {});
  // The requests this member sent, with where each one is and its page link.
  fetch("/api/my-requests", { credentials: "same-origin" }).then(r => r.ok ? r.json() : null).then(d => {
    const gbox = app.querySelector("[data-my-gifts]"), gifts = d && d.gifts;
    if (gbox && gifts && gifts.length) {
      gbox.hidden = false;
      gbox.querySelector("[data-gift-list]").innerHTML = gifts.map(g => `<li>
        <a href="${esc(g.project || "/overview")}"><b>${esc(g.title)}</b></a>
        <span>${esc(g.amount)} · ${esc(g.step)}</span>
        <small>${esc(g.ref)} · ${esc(new Date(g.received).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }))}</small></li>`).join("");
    }
    const when = v => new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    const ibox = app.querySelector("[data-my-incharge]"), ic = d && d.inCharge;
    if (ibox && ic && ic.length) {
      ibox.hidden = false;
      ibox.querySelector("[data-incharge-list]").innerHTML = ic.map(r => `<li>
        ${r.project || r.link ? `<a href="${esc(r.project || r.link)}"><b>${esc(r.title)}</b></a>` : `<b>${esc(r.title)}</b>`}
        <span>${esc(r.step)}</span>
        <small>${esc(r.ref)}${r.by ? ` · sent for you by ${esc(r.by)}` : ""} · ${esc(when(r.received))}</small></li>`).join("");
    }
    const vbox = app.querySelector("[data-my-vouched]"), vf = d && d.vouchedFor;
    if (vbox && vf && vf.length) {
      vbox.hidden = false;
      vbox.querySelector("[data-vouched-list]").innerHTML = vf.map(r => `<li>
        <a href="${esc(r.link)}"><b>${esc(r.title)}</b></a>
        <span>${esc(r.step)}</span>
        <small>You vouched ${esc(when(r.at))}${r.role ? ` as ${esc(r.role)}` : ""}</small></li>`).join("");
    }
    const box = app.querySelector("[data-my-requests]"), list = d && d.requests;
    if (!box || !list || !list.length) return;
    box.hidden = false;
    box.querySelector("[data-req-list]").innerHTML = list.map(r => `<li>
      <a href="${esc(r.project || r.link)}"><b>${esc(r.title)}</b></a>
      <span>${esc(r.step)}${r.shareOk && !r.project ? ` · vouched ${r.vouched}` : ""}</span>
      <small>${esc(r.ref)} · sent ${esc(new Date(r.received).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }))}</small></li>`).join("");
  }).catch(() => {});
  const f = app.querySelector("#m-me"), out = f.querySelector(".member-msg");
  f.onsubmit = async e => {
    e.preventDefault(); out.textContent = "Saving...";
    try { const id = await identity(); await id.updateUser({ data: { full_name: String(new FormData(f).get("name")).trim() } }); out.textContent = "Saved."; markNav(true); }
    catch (err) { out.textContent = niceError(err, "Could not save. Please try again."); }
  };
  app.querySelector("[data-signout]").onclick = async () => {
    try { const id = await identity(); await id.logout(); } catch (e) { /* ignore */ }
    markNav(false); signedOut(app, site, "login", "You are signed out.");
  };
  markNav(true);
}

function markNav(signedIn) {
  const a = document.querySelector("#site-nav .nav-member");
  if (a) { a.textContent = signedIn ? "Sign out" : "Sign in"; a.href = (/^\/ta(\/|$)/.test(location.pathname) ? "/ta" : "") + "/members" + (signedIn ? "?signout" : ""); }
  document.querySelectorAll('.appbar a[href^="/members"]').forEach(t => { t.href = "/members" + (signedIn ? "?signout" : ""); const l = t.querySelector("span:last-child"); if (l) l.textContent = signedIn ? "Sign out" : "Sign in"; });
}
