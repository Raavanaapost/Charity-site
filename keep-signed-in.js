/* Who is signed in, for every page (window.raavAuth). Loaded by site.js, /members, /portal, /consent, the day page...

   Since 25 Dec 2026 (SURESH: "all logins on an existing, proven login system, no compromise") sign-in runs on
   Supabase Auth, through its own official browser library (vendor/supabase-auth.js, @supabase/ssr). The library keeps
   people signed in and refreshes their sign-in by itself, in its own cookies. Nothing here checks a password or a code.

   Until SUPABASE.url is filled in below, and for people still signed in with the old Netlify Identity during the
   two-week changeover, the old Netlify Identity sign-in keeps working as before (legacy part at the bottom).

   window.raavAuth.ready        resolves once we know who is signed in
   window.raavAuth.token()      resolves to a fresh access token ("" when nobody is signed in), for "Authorization: Bearer"
   window.raavAuth.account()    {email, name} or null, right away (for showing "Signed in as")
   window.raavAuth.client()     resolves to the Supabase client (null before Supabase is set up)
   window.raavAuth.signOut()    signs out of everything
   window.raavAuth.supabase     true when Supabase sign-in is set up */
(function () {
  if (window.raavAuth) return;
  // Public values (the "anon" key is meant to be public; Supabase's own rules protect the data). Empty = not set up yet.
  var SUPABASE = { url: "", anonKey: "" };
  var ON = !!(SUPABASE.url && SUPABASE.anonKey);
  var SHOW = "raav-account"; // name + email only, for showing; never a token

  // ---------- Supabase Auth (the official library) ----------
  var clientP = null;
  function client() {
    if (!ON) return Promise.resolve(null);
    if (clientP) return clientP;
    clientP = new Promise(function (res) {
      function make() { try { res(window.RaavSupabase.createBrowserClient(SUPABASE.url, SUPABASE.anonKey)); } catch (e) { res(null); } }
      if (window.RaavSupabase) return make();
      var s = document.createElement("script"); s.src = "/vendor/supabase-auth.js?v=1"; s.onload = make; s.onerror = function () { res(null); };
      document.head.appendChild(s);
    });
    clientP.then(function (sb) {
      if (sb) sb.auth.onAuthStateChange(function (_e, session) { remember(session && session.user); });
    });
    return clientP;
  }
  function remember(u) {
    try {
      if (u && u.email) { var m = u.user_metadata || {}; localStorage.setItem(SHOW, JSON.stringify({ email: u.email, name: m.full_name || m.name || u.email.split("@")[0] })); }
      else localStorage.removeItem(SHOW);
    } catch (e) { /* storage blocked */ }
  }
  function hasSbCookie() { return /(?:^|;\s*)sb-[^=]*-auth-token/.test(document.cookie); }
  function sbToken() {
    return client().then(function (sb) {
      if (!sb) return "";
      return sb.auth.getSession().then(function (r) { var s = r && r.data && r.data.session; remember(s && s.user); return s ? s.access_token : ""; });
    }).catch(function () { return ""; });
  }

  // ---------- Old Netlify Identity sign-in (changeover only; removed when NETLIFY_AUTH_UNTIL has passed) ----------
  var KEY = "gotrue.user", AGE = 400 * 24 * 3600, EARLY = 120e3;
  function saved() { try { var u = JSON.parse(localStorage.getItem(KEY) || "null"); return u && u.token && u.token.refresh_token ? u : null; } catch (e) { return null; } }
  function hasCookie(n) { return new RegExp("(?:^|;\\s*)" + n + "=[^;]").test(document.cookie); }
  function expMs(t) { var x = +t.expires_at || 0; return x && x < 1e12 ? x * 1000 : x; }
  function persist(u) {
    u = u || saved(); if (!u) return;
    var end = "; path=/; secure; samesite=lax; max-age=" + AGE;
    try {
      if (u.token.access_token) document.cookie = "nf_jwt=" + encodeURIComponent(u.token.access_token) + end;
      document.cookie = "nf_refresh=" + encodeURIComponent(u.token.refresh_token) + end;
    } catch (e) { /* cookies blocked */ }
  }
  var running = null;
  function legacyToken() {
    var u = saved(); if (!u) return Promise.resolve("");
    if (expMs(u.token) > Date.now() + EARLY && hasCookie("nf_jwt")) { persist(u); return Promise.resolve(u.token.access_token); }
    if (running) return running;
    var work = function () {
      var cur = saved(); if (!cur) return Promise.resolve("");
      if (expMs(cur.token) > Date.now() + EARLY) { persist(cur); return Promise.resolve(cur.token.access_token); }
      return fetch("/.netlify/identity/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(cur.token.refresh_token) })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (n) {
          if (!n || !n.access_token) return "";
          var latest = saved() || cur;
          latest.token = Object.assign({}, latest.token, n, { expires_at: Date.now() + (n.expires_in || 3600) * 1000 });
          try { localStorage.setItem(KEY, JSON.stringify(latest)); } catch (e) { /* storage full or blocked */ }
          persist(latest);
          return n.access_token;
        })
        .catch(function () { return ""; });
    };
    running = (navigator.locks && navigator.locks.request ? navigator.locks.request("raav-signin-refresh", work) : work())
      .then(function (t) { running = null; return t; }, function () { running = null; return ""; });
    return running;
  }
  function legacyAccount() {
    var u = saved(); if (!u || !u.email) return null; var m = u.user_metadata || {};
    return { email: u.email, name: m.full_name || m.name || u.email.split("@")[0] };
  }

  // ---------- One answer for every page ----------
  function token() {
    if (!ON) return legacyToken();
    return sbToken().then(function (t) { return t || legacyToken(); });
  }
  function account() {
    if (ON) { try { var a = JSON.parse(localStorage.getItem(SHOW) || "null"); if (a && a.email) return a; } catch (e) { /* none */ } }
    return legacyAccount();
  }
  function signOut() {
    var done = client().then(function (sb) { return sb ? sb.auth.signOut() : null; }).catch(function () { return null; });
    try { localStorage.removeItem(SHOW); localStorage.removeItem(KEY); } catch (e) { /* none */ }
    try { document.cookie = "nf_jwt=; path=/; max-age=0"; document.cookie = "nf_refresh=; path=/; max-age=0"; } catch (e) { /* none */ }
    return done;
  }

  persist();
  // Start the Supabase library only where someone is (or may be) signed in with it; other visitors load nothing extra.
  var shown = false; try { shown = !!localStorage.getItem(SHOW); } catch (e) { /* none */ }
  var ready = (ON && (hasSbCookie() || shown) ? sbToken() : Promise.resolve("")).then(function (t) { return t || legacyToken(); });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") legacyToken(); else persist(); });
  window.addEventListener("pagehide", function () { persist(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) legacyToken(); });
  setInterval(function () { if (document.visibilityState === "visible") legacyToken(); }, 10 * 60e3);
  window.raavAuth = { ready: ready, token: token, account: account, client: client, signOut: signOut, persist: persist, supabase: ON };
})();
