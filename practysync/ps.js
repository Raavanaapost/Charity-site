/* PractySync, simple version. Shared by every page. */
(function () {
  var C = window.PS_CONFIG || {};
  var sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
    auth: { lock: function (_n, _t, fn) { return fn(); } }   // a second open tab must never freeze the first
  });
  var base = location.pathname.replace(/[^/]*$/, "");        // the folder this app lives in
  function page(name) { return location.origin + base + name; }
  function go(name) { location.replace(base + name); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function friendly(e) {
    var m = (e && (e.message || e.error_description)) || "", code = (e && e.code) || "";
    if (/invalid login credentials/i.test(m)) return "Email or password doesn't match. Please try again, or tap Forgot password.";
    if (/rate limit|only request this after/i.test(m) || code === "over_email_send_rate_limit") return "Too many tries just now. Please wait a minute and try again.";
    if (/not confirmed/i.test(m)) return "Please tap the link in the email we sent you first, then sign in.";
    if (/at least|weak|password should/i.test(m)) return "Please choose a password with at least 8 characters.";
    if (/invalid.*email|email.*invalid/i.test(m)) return "Please check the email address.";
    if (/failed to fetch|network/i.test(m)) return "No connection. Please check your internet and try again.";
    return m || "Something went wrong. Please try again.";
  }
  function note(box, text, warn) { box.innerHTML = '<div class="note' + (warn ? " warn" : "") + '">' + esc(text) + "</div>"; }
  // A teacher account is a row in "teachers". Returns the row, or null.
  function myTeacher(uid) { return sb.from("teachers").select("user_id,name,approved").eq("user_id", uid).maybeSingle().then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function makeTeacher(uid, name) { return sb.from("teachers").insert({ user_id: uid, name: name }).select("user_id,name,approved").single().then(function (r) { if (r.error && r.error.code !== "23505") throw r.error; return r.data || myTeacher(uid); }); }
  window.PS = { sb: sb, C: C, page: page, go: go, esc: esc, friendly: friendly, note: note, myTeacher: myTeacher, makeTeacher: makeTeacher };
})();
