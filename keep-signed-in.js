/* Keep people signed in (SURESH, 2 Dec 2026: "Raavanaa keeps asking me to log in every time I open the app").

   Why it happened: the sign-in library (@netlify/identity) keeps the long-lived sign-in in localStorage ("gotrue.user",
   with a refresh token that does not run out), but it also writes two cookies, nf_jwt and nf_refresh, WITHOUT an end
   date. Cookies without an end date are deleted when the browser or the installed app is closed. On the next open the
   library sees "signed in, but no cookie" and wipes the saved sign-in, so the person had to sign in again. The team
   portal also only sent the cookie, which holds a one-hour token that nothing refreshed, so it asked again after an hour.

   What this does, on every page that loads it (site.js, /members, /portal):
   - Before anything else, it puts the cookies back from the saved sign-in, with an end date ~400 days away (the most
     browsers allow), so the library no longer wipes it.
   - If the one-hour token has run out (or will within 2 minutes), it gets a fresh one with the refresh token and saves it.
     This happens on opening, when the app comes back to the screen, and every 10 minutes while it is open.
   - Before the page is hidden or closed, it writes the cookies again with the end date (the library rewrites them
     without one each time it refreshes).
   window.raavAuth.ready  resolves when the token is fresh (pages wait for it before asking who is signed in).
   window.raavAuth.token() resolves to a fresh access token, or "" when nobody is signed in.
   Signing out (the library's logout) still removes everything, so nobody is kept in after they chose to leave. */
(function () {
  if (window.raavAuth) return;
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
  function refreshNow() {
    var u = saved(); if (!u) return Promise.resolve("");
    if (expMs(u.token) > Date.now() + EARLY && hasCookie("nf_jwt")) { persist(u); return Promise.resolve(u.token.access_token); }
    if (running) return running;
    var work = function () {
      // Read again inside the lock: another tab may have just refreshed (each refresh token works only once).
      var cur = saved(); if (!cur) return Promise.resolve("");
      if (expMs(cur.token) > Date.now() + EARLY) { persist(cur); return Promise.resolve(cur.token.access_token); }
      return fetch("/.netlify/identity/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(cur.token.refresh_token) })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (n) {
          if (!n || !n.access_token) return ""; // offline or a revoked sign-in: change nothing, the page shows sign-in if it must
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
  // Put the cookies back straight away (before the sign-in library can look), then refresh if needed.
  persist();
  var ready = refreshNow();
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") refreshNow(); else persist(); });
  window.addEventListener("pagehide", function () { persist(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) refreshNow(); });
  setInterval(function () { if (document.visibilityState === "visible") refreshNow(); }, 10 * 60e3);
  window.raavAuth = { ready: ready, token: refreshNow, persist: persist };
})();
