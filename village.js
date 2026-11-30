// Village pages (SURESH 30 Nov 2026): /village = the list, /village/<name> = one village with its school, old students,
// temples, churches, associations and local news. Follow = sign in (that is the success: people signed in).
// Reporters (trusted local people the team added) see "Send news"; the team approves every item in the portal.
(function () {
  "use strict";
  var main = document.getElementById("village");
  if (!main) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var api = function (path, method, body) {
    return fetch(path, { method: method || "GET", credentials: "same-origin", headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || "Something went wrong."); e.status = r.status; throw e; } return j; }); });
  };
  var signin = "/members?next=" + encodeURIComponent(location.pathname);
  var slug = decodeURIComponent((location.pathname.match(/^\/village\/([^/?#]+)/) || [])[1] || "");
  var when = function (d) { try { return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return ""; } };
  var ORDER = ["school", "old-students", "preschool", "temple", "church", "mosque", "association", "sports", "news", "government", "other"];

  if (!slug) {
    api("/api/villages").then(function (d) {
      main.innerHTML = '<section class="vl"><h1>Villages</h1><p class="vl-about">Find your village: its school, old students, temples, churches, associations and local news.</p>' +
        (d.villages.length ? '<ul class="vl-list">' + d.villages.map(function (v) {
          return '<li><a href="/village/' + esc(v.slug) + '"><b>' + esc(v.name) + '</b><small>' + esc([v.district, v.division].filter(Boolean).join(" › ")) + " · " + v.followers + " following · " + v.news + " news</small></a></li>";
        }).join("") + "</ul>" : '<p class="vl-empty">No villages yet.</p>') + "</section>";
    }).catch(function () { main.innerHTML = '<section class="vl"><h1>Villages</h1><p class="vl-empty">Not open yet.</p></section>'; });
    return;
  }

  var D = null, open = "", msg = "";
  function draw() {
    var v = D.village, me = D.me, kinds = D.kinds || {};
    document.title = v.name + " · Raavanaa";
    var links = D.links.slice().sort(function (a, b) { return ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind); });
    main.innerHTML = '<section class="vl">' +
      '<p class="vl-path">' + esc([v.province, v.district, v.division].filter(Boolean).join(" › ")) + (v.status !== "listed" ? " · <b>Team preview: not public yet</b>" : "") + "</p>" +
      "<h1>" + esc(v.name) + "</h1>" + (v.name_ta ? '<p class="vl-ta">' + esc(v.name_ta) + "</p>" : "") +
      (v.about ? '<p class="vl-about">' + esc(v.about) + "</p>" : "") +
      '<div class="vl-follow">' + (me.signedIn
        ? '<button type="button" class="vl-btn' + (me.following ? " ghost" : "") + '" data-follow>' + (me.following ? "✓ Following" : "Follow " + esc(v.name)) + "</button>"
        : '<a class="vl-btn" href="' + signin + '">Sign in to follow ' + esc(v.name) + "</a>") +
      '<span class="vl-count">' + v.followers + (v.followers === 1 ? " person follows" : " people follow") + " this village</span></div>" +
      "<h2>Around " + esc(v.name) + "</h2>" +
      (links.length ? '<ul class="vl-links">' + links.map(function (l) {
        var inner = '<span class="vl-kind">' + esc(l.kindName) + "</span><span><b>" + esc(l.name) + "</b>" + (l.note ? "<small>" + esc(l.note) + "</small>" : "") + "</span>";
        return "<li>" + (l.url ? '<a href="' + esc(l.url) + '" target="_blank" rel="noopener nofollow">' + inner + "</a>" : '<span class="vl-link">' + inner + "</span>") + "</li>";
      }).join("") + "</ul>" : '<p class="vl-empty">No links yet.</p>') +
      (open === "link" ? '<form class="vl-form" data-linkform><label>What is it?<select name="kind">' + Object.keys(kinds).map(function (k) { return '<option value="' + k + '">' + esc(kinds[k]) + "</option>"; }).join("") + "</select></label>" +
        '<label>Name<input name="name" maxlength="120" required placeholder="e.g. Kannaki Vidyalayam old students, London"></label>' +
        '<label>Public link (Facebook page, website)<input name="url" maxlength="300" placeholder="https://"></label>' +
        '<label>Anything to add<input name="note" maxlength="300"></label><p><button class="vl-btn">Send to the team</button></p></form>'
        : '<p><button type="button" class="vl-btn ghost" data-open="link">' + (me.signedIn ? "Suggest a school, temple or group" : "Sign in to suggest a school, temple or group") + "</button></p>") +
      "<h2>News from " + esc(v.name) + "</h2>" +
      (me.reporter ? (open === "news" ? '<form class="vl-form" data-newsform><label>Title<input name="title" maxlength="140" required></label><label>The news<textarea name="body" rows="6" maxlength="4000"></textarea></label><p><button class="vl-btn">Send to the team</button></p></form>'
        : '<p><button type="button" class="vl-btn" data-open="news">Send news from ' + esc(v.name) + "</button></p>") : "") +
      (msg ? '<p class="vl-msg" role="status">' + esc(msg) + "</p>" : "") +
      (D.news.length ? '<ul class="vl-news">' + D.news.map(function (n) {
        return "<li><h3>" + esc(n.title) + "</h3><small>" + esc(when(n.at)) + " · " + esc(n.by) + "</small>" + (n.body ? "<p>" + esc(n.body) + "</p>" : "") + "</li>";
      }).join("") + "</ul>" : '<p class="vl-empty">No news yet.</p>') + "</section>";
    wire();
  }
  function wire() {
    var f = main.querySelector("[data-follow]");
    if (f) f.onclick = function () { api("/api/villages/" + encodeURIComponent(slug) + "/follow", "POST", { on: !D.me.following }).then(function (r) { D.me.following = r.following; D.village.followers = r.followers; draw(); }).catch(function (e) { msg = e.message; draw(); }); };
    main.querySelectorAll("[data-open]").forEach(function (b) { b.onclick = function () { if (!D.me.signedIn) { location.href = signin; return; } open = b.dataset.open; msg = ""; draw(); }; });
    var send = function (form, path) { form.onsubmit = function (e) { e.preventDefault(); var body = Object.fromEntries(new FormData(form).entries());
      api("/api/villages/" + encodeURIComponent(slug) + path, "POST", body).then(function (r) { open = ""; msg = r.message; draw(); }).catch(function (er) { msg = er.message; draw(); }); }; };
    var lf = main.querySelector("[data-linkform]"); if (lf) send(lf, "/links");
    var nf = main.querySelector("[data-newsform]"); if (nf) send(nf, "/news");
  }
  api("/api/villages/" + encodeURIComponent(slug)).then(function (d) { D = d; draw(); })
    .catch(function () { main.innerHTML = '<section class="vl"><h1>Village not found</h1><p><a href="/village">See all villages</a></p></section>'; });
})();
