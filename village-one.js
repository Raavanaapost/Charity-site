// ONE-PAGE TRY (15 Dec 2026, picture projects + round icons; SURESH did not pick it): kept at ?layout=one.
// Raavanaa Villages (SURESH 30 Nov 2026: "lets build the cities virtually"). One page, four levels:
//   /village                              Sri Lanka: districts by province (a district lights up with its first village)
//   /village/in/<district>                the district's divisions
//   /village/in/<district>/<division>     the division's villages
//   /village/<name>                       the village: Square, Places, News, Projects (#places, #news, #projects)
// Follow = sign in (success = people signed in). Reporters the team added see "Send news"; the team approves every item.
(function () {
  "use strict";
  var main = document.getElementById("village"), crumbsEl = document.getElementById("vk-crumbs"), backEl = document.getElementById("vk-back");
  if (!main) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var enc = encodeURIComponent;
  var api = function (path, method, body) {
    return fetch(path, { method: method || "GET", credentials: "same-origin", headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || "Something went wrong."); e.status = r.status; throw e; } return j; }); });
  };
  var CHEV = '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';
  var CHEV_BIG = CHEV.replace(/"12"/g, '"20"');
  var PROVINCES = [
    ["Northern", ["Jaffna", "Kilinochchi", "Mannar", "Mullaitivu", "Vavuniya"]],
    ["Eastern", ["Ampara", "Batticaloa", "Trincomalee"]],
    ["Central", ["Kandy", "Matale", "Nuwara Eliya"]],
    ["North Central", ["Anuradhapura", "Polonnaruwa"]],
    ["North Western", ["Kurunegala", "Puttalam"]],
    ["Uva", ["Badulla", "Monaragala"]],
    ["Sabaragamuwa", ["Kegalle", "Ratnapura"]],
    ["Western", ["Colombo", "Gampaha", "Kalutara"]],
    ["Southern", ["Galle", "Hambantota", "Matara"]]
  ];
  var ORDER = ["school", "old-students", "preschool", "temple", "church", "mosque", "association", "sports", "person", "business", "website", "news", "government", "other"];
  // Simple line drawings for places without a picture (one per kind).
  var ico = function (d) { return '<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>"; };
  var DRAW = {
    school: ico('<path d="M6 20l18-9 18 9-18 9z"/><path d="M13 24v9c3 3 7 4 11 4s8-1 11-4v-9M42 20v10"/>'),
    "old-students": ico('<circle cx="17" cy="18" r="5"/><circle cx="32" cy="19" r="4"/><path d="M6 38c1-7 5-10 11-10s10 3 11 10M30 28c6 0 10 3 11 9"/>'),
    preschool: ico('<path d="M8 38V22l16-11 16 11v16z"/><path d="M20 38v-9h8v9M24 11V6l6 2-6 2"/>'),
    temple: ico('<path d="M24 5v5M17 16c0-4 3-6 7-6s7 2 7 6M13 24c0-5 4-8 11-8s11 3 11 8M9 34c0-6 5-10 15-10s15 4 15 10M7 42h34M9 34v8M39 34v8M21 42v-6h6v6"/>'),
    church: ico('<path d="M24 4v10M20 8h8M14 42V24l10-10 10 10v18zM21 42v-8h6v8M8 42h32"/>'),
    mosque: ico('<path d="M12 42V28c0-8 5-13 12-17 7 4 12 9 12 17v14zM24 11V6M6 42h36M21 42v-8a3 3 0 0 1 6 0v8M40 42V22M8 42V22"/>'),
    association: ico('<circle cx="24" cy="14" r="5"/><circle cx="11" cy="22" r="4"/><circle cx="37" cy="22" r="4"/><path d="M14 40c1-8 4-12 10-12s9 4 10 12M4 38c0-5 3-8 7-8M44 38c0-5-3-8-7-8"/>'),
    sports: ico('<circle cx="24" cy="24" r="17"/><path d="M24 7c-6 6-6 28 0 34M24 7c6 6 6 28 0 34M8 19c8 4 24 4 32 0M8 30c8-4 24-4 32 0"/>'),
    business: ico('<path d="M7 20l3-11h28l3 11M7 20v20h34V20M7 20c0 6 9 6 9 0 0 6 8 6 8 0 0 6 8 6 8 0 0 6 9 6 9 0M19 40V29h10v11"/>'),
    website: ico('<circle cx="24" cy="24" r="17"/><path d="M7 24h34M24 7c-9 9-9 25 0 34M24 7c9 9 9 25 0 34"/>'),
    news: ico('<path d="M8 10h26v28H12a4 4 0 0 1-4-4zM34 18h6v16a4 4 0 0 1-4 4M14 17h14M14 24h14M14 31h8"/>'),
    government: ico('<path d="M6 18L24 7l18 11zM10 18v18M19 18v18M29 18v18M38 18v18M6 40h36"/>'),
    other: ico('<path d="M24 43s13-12 13-22a13 13 0 0 0-26 0c0 10 13 22 13 22z"/><circle cx="24" cy="21" r="5"/>')
  };
  var TABS = [["square", "Square"], ["places", "Places"], ["news", "News"], ["projects", "Projects"]];
  var when = function (d) { try { return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return ""; } };
  var n = function (k, one, many) { return k + " " + (k === 1 ? one : many); };
  var same = function (a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); };

  // News from a newspaper shows its month; news a reporter sent shows its day.
  var newsWhen = function (x) { if (!x.source) return when(x.at); try { return new Date(x.at).toLocaleDateString("en-GB", { month: "long", year: "numeric" }); } catch (e) { return ""; } };
  // Village profile (SURESH 15 Dec 2026): the village's official name, parts, division, school and how people live, with sources.
  var profileHTML = function (v) {
    var p = v.profile; if (!p || !(p.facts || []).length) return "";
    return '<div class="vk-profile">' +
      "<dl>" + p.facts.concat(p.needs ? [["Asking for", p.needs]] : []).map(function (f) { return "<dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd>"; }).join("") + "</dl>" +
      ((p.sources || []).length ? '<p class="vk-fine">From public pages: ' + p.sources.map(function (x) { return '<a href="' + esc(x.url) + '" target="_blank" rel="noopener nofollow">' + esc(x.name) + "</a>"; }).join(", ") + (p.checked ? ". Checked " + esc(p.checked) + "." : ".") + "</p>" : "") +
      "</div>";
  };

  // News feed (SURESH 15 Dec 2026): each item looks like its own link preview: the article's picture, its headline and
  // opening lines in its own language (Tamil), the paper's name; a short English line under it. Raavanaa projects from
  // the village come into the same feed with their own picture.
  var feedPaper = function (x) {
    var head = x.title_orig || x.title, lede = x.body_orig || x.body, ta = !!x.title_orig;
    var inner = (x.image ? '<span class="vk-fimg"><img src="' + esc(x.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></span>'
        : x.url ? '<span class="vk-fimg paper"><b>' + esc(x.source || "News") + "</b></span>" : "") +
      '<span class="vk-fbody"><span class="vk-fsrc"><b>' + esc(x.source || x.by) + "</b> · " + esc(newsWhen(x)) + "</span>" +
      "<h3" + (ta ? ' lang="ta"' : "") + ">" + esc(head) + "</h3>" + (lede ? "<p" + (ta ? ' lang="ta"' : "") + ">" + esc(lede) + "</p>" : "") +
      (ta && x.body ? '<small class="vk-fen">In English: ' + esc(x.body) + "</small>" : "") +
      (x.url ? '<span class="vk-fgo">Read on ' + esc(x.source || "the paper") + "</span>" : "") + "</span>";
    return x.url ? '<a class="vk-feed" href="' + esc(x.url) + '" target="_blank" rel="noopener nofollow">' + inner + "</a>" : '<div class="vk-feed">' + inner + "</div>";
  };
  var stageOf = function (p) { if (p.review) return "Being reviewed"; var s = String(p.status || "").toLowerCase(); return /^complete/.test(s) ? "Impact" : s === "active" ? "Activated" : "Initiated"; };
  var feedProject = function (p) {
    return '<a class="vk-feed proj" href="/projects/' + enc(p.slug) + '">' + (p.cover ? '<span class="vk-fimg"><img src="' + esc(p.cover) + '" alt="" loading="lazy"></span>' : "") +
      '<span class="vk-fbody"><span class="vk-fsrc"><b>Raavanaa project</b> · ' + esc(stageOf(p)) + (p.listed ? " · " + esc(newsWhen({ source: "x", at: p.listed })) : "") + "</span>" +
      "<h3>" + esc(p.title) + "</h3>" + (p.tagline ? "<p>" + esc(p.tagline) + "</p>" : "") + '<span class="vk-fgo">See the project</span></span></a>';
  };
  var feed = function () { // papers, reporters and projects together, newest first
    var all = D.news.map(function (x) { return { at: x.at, html: feedPaper(x) }; })
      .concat((D.projects || []).map(function (p) { return { at: p.listed || "", html: feedProject(p) }; }));
    return all.sort(function (a, b) { return String(b.at) < String(a.at) ? -1 : 1; });
  };

  var LIST = null, PROJ = null;
  var list = function () { return LIST ? Promise.resolve(LIST) : api("/api/villages").then(function (d) { LIST = d.villages || []; return LIST; }).catch(function () { LIST = []; return LIST; }); };
  var projects = function () {
    if (PROJ) return Promise.resolve(PROJ);
    var get = function (u) { return fetch(u).then(function (r) { return r.json(); }).catch(function () { return { projects: [] }; }); };
    return Promise.all([get("/projects.json"), get("/api/projects")]).then(function (r) { PROJ = (r[0].projects || []).concat(r[1].projects || []); return PROJ; });
  };

  function route() {
    var p = location.pathname.replace(/\/+$/, "").split("/").slice(2).map(decodeURIComponent);
    if (!p.length) return { level: "country" };
    if (p[0] === "in") return p[2] ? { level: "division", district: p[1], division: p[2] } : p[1] ? { level: "district", district: p[1] } : { level: "country" };
    return { level: "village", slug: p[0] };
  }
  function crumbs(items) { // [name, href] ... the last one is where you are
    crumbsEl.innerHTML = items.map(function (c, i) { return i === items.length - 1 ? "<b>" + esc(c[0]) + "</b>" : '<a href="' + esc(c[1]) + '">' + esc(c[0]) + "</a>" + CHEV; }).join("");
    var up = items.length > 1 ? items[items.length - 2][1] : "";
    backEl.hidden = !up; if (up) backEl.setAttribute("href", up);
  }
  var dHref = function (d) { return "/village/in/" + enc(d); };
  var dvHref = function (d, dv) { return dHref(d) + "/" + enc(dv); };
  var waitTag = function (v) { return v.status !== "listed" ? '<span class="vk-wait">Team preview</span>' : ""; };

  function country(vs) {
    document.title = "Raavanaa Kingdom";
    crumbs([["Sri Lanka", "/village"]]);
    var count = function (d) { return vs.filter(function (v) { return same(v.district, d); }).length; };
    var lit = PROVINCES.filter(function (p) { return p[1].some(count); }), rest = PROVINCES.filter(function (p) { return !p[1].some(count); });
    var block = function (p) {
      return '<section><p class="vk-kicker">' + esc(p[0]) + ' Province</p><div class="vk-grid2 wide" style="margin-top:8px">' + p[1].map(function (d) {
        var k = count(d);
        return k ? '<a class="vk-dist" href="' + dHref(d) + '"><b>' + esc(d) + "</b><span>" + n(k, "village", "villages") + "</span></a>" : '<div class="vk-dist"><b>' + esc(d) + "</b><span>Not yet</span></div>";
      }).join("") + "</div></section>";
    };
    main.innerHTML = '<div class="vk-pad"><div><h1>Find your village</h1><p class="vk-sub" style="margin-top:6px">Its school, temples, people, businesses and news, all in one place. Start with the district.</p></div>' +
      (lit.length ? lit.map(block).join("") : '<p class="vk-note">The first villages are being prepared.</p>') +
      '<p class="vk-note">A district lights up when Raavanaa has its first project there. Each project adds one more village.</p>' +
      rest.map(block).join("") + "</div>";
  }
  function district(vs, r) {
    var mine = vs.filter(function (v) { return same(v.district, r.district); });
    var name = mine[0] ? mine[0].district : r.district;
    document.title = name + " · Raavanaa Kingdom";
    crumbs([["Sri Lanka", "/village"], [name, dHref(name)]]);
    var divs = []; mine.forEach(function (v) { var d = v.division || "Other"; if (divs.indexOf(d) < 0) divs.push(d); });
    main.innerHTML = '<div class="vk-pad"><div><p class="vk-kicker">District</p><h1>' + esc(name) + '</h1><p class="vk-sub">Choose a division.</p></div>' +
      (divs.length ? divs.map(function (d) { var k = mine.filter(function (v) { return (v.division || "Other") === d; }).length;
        return '<a class="vk-row" href="' + dvHref(name, d) + '"><span><b>' + esc(d) + "</b><small>" + n(k, "village", "villages") + "</small></span>" + CHEV_BIG + "</a>"; }).join("")
        : '<p class="vk-note">No villages here yet.</p>') +
      '<p class="vk-fine">More divisions appear as projects reach them.</p></div>';
  }
  function division(vs, r) {
    var mine = vs.filter(function (v) { return same(v.district, r.district) && same(v.division || "Other", r.division); });
    var d = mine[0] ? mine[0].district : r.district, dv = mine[0] ? (mine[0].division || "Other") : r.division;
    document.title = dv + " · Raavanaa Kingdom";
    crumbs([["Sri Lanka", "/village"], [d, dHref(d)], [dv, dvHref(d, dv)]]);
    main.innerHTML = '<div class="vk-pad"><div><p class="vk-kicker">Division</p><h1>' + esc(dv) + '</h1><p class="vk-sub">Choose a village.</p></div>' +
      (mine.length ? mine.map(function (v) {
        return '<a class="vk-vcard" href="/village/' + enc(v.slug) + '">' + (v.image ? '<img src="' + esc(v.image) + '" alt="" loading="lazy">' : "") +
          '<span class="head"><b>' + esc(v.name) + waitTag(v) + "</b>" + (v.name_ta ? "<span>" + esc(v.name_ta) + "</span>" : "") + "</span>" +
          '<span class="foot"><span>' + n(v.links, "place", "places") + " · " + n((v.projects || []).length, "project", "projects") + " · " + n(v.followers, "follower", "followers") + "</span><b>Enter</b></span></a>";
      }).join("") : '<p class="vk-note">No villages here yet.</p>') + "</div>";
  }

  var D = null, open = "", msg = "", tab = "square";
  function village(r) {
    var signin = "/members?next=" + enc(location.pathname);
    var slug = r.slug;
    var draw = function () {
      var v = D.village, me = D.me, kinds = D.kinds || {};
      document.title = v.name + " · Raavanaa Kingdom";
      crumbs([["Sri Lanka", "/village"], [v.district, dHref(v.district)], [v.division || "Other", dvHref(v.district, v.division || "Other")], [v.name, "/village/" + enc(v.slug)]]);
      var links = D.links.slice().sort(function (a, b) { return ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind); });
      var school = links.filter(function (l) { return l.kind === "school"; })[0];
      var mineP = (D.projects || []);
      var stage = function (p) { if (p.review) return "Being reviewed"; var s = String(p.status || "").toLowerCase(); return /^complete/.test(s) ? "Impact" : s === "active" ? "Activated" : "Initiated"; };
      // ONE PAGE (SURESH 15 Dec 2026, rule for every village and place page): the main points fit one screen. Projects
      // are the headline, then the village's places and their pages (schools, old students, kovil, Facebook). Everything
      // else (profile, news, adding a page) is one line with an arrow that opens.
      var placeRow = function (l) {
        var pic = l.logo ? '<span class="vk-pic logo"><img src="' + esc(l.logo) + '" alt="" loading="lazy"></span>'
          : l.image ? '<span class="vk-pic"><img src="' + esc(l.image) + '" alt="" loading="lazy"></span>' : '<span class="vk-pic draw">' + (DRAW[l.kind] || DRAW.other) + "</span>";
        var fb = /facebook\.com/i.test(l.url || ""), yt = /youtube\.com|youtu\.be/i.test(l.url || "");
        var go = l.site ? "Their page" : fb ? "Facebook" : yt ? "YouTube" : /\.pdf($|\?)/i.test(l.url || "") ? "School list" : "Open";
        var style = l.accent && /^#[0-9a-f]{6}$/i.test(l.accent) ? ' style="--pc:' + l.accent + '"' : "";
        var href = l.site || l.url;
        var inner = pic + '<span class="vk-rtext"><b>' + esc(l.name) + "</b><small>" + esc(l.kindName) + "</small></span>" + (href ? '<span class="vk-rgo' + (fb && !l.site ? " fb" : "") + '">' + go + "</span>" : "");
        return href ? '<a class="vk-row2' + (style ? " own" : "") + '"' + style + ' href="' + esc(href) + '"' + (l.site || /^\//.test(href) ? "" : ' target="_blank" rel="noopener nofollow"') + ">" + inner + "</a>"
          : '<div class="vk-row2"' + style + ">" + inner + "</div>";
      };
      var projRow = function (p) {
        return '<a class="vk-prow" href="/projects/' + enc(p.slug) + '">' + (p.cover ? '<img src="' + esc(p.cover) + '" alt="" loading="lazy">' : "") +
          '<span><span class="vk-chip dark">' + esc(stage(p)) + "</span><b>" + esc(p.title) + "</b></span>" + CHEV_BIG + "</a>";
      };
      // Icon openers (SURESH 15 Dec 2026: "instead of a text, put it in an icon, then expand it"): one row of small
      // Kingdom icons; tapping one opens its panel under the row, tapping again closes it.
      var ICON = {
        profile: ico('<rect x="7" y="9" width="34" height="30" rx="4"/><circle cx="18" cy="21" r="4"/><path d="M11 33c1-4 4-6 7-6s6 2 7 6M29 19h7M29 25h7M29 31h5"/>'),
        news: ico('<path d="M8 10h26v28H12a4 4 0 0 1-4-4zM34 18h6v16a4 4 0 0 1-4 4M14 17h14M14 24h14M14 31h8"/>'),
        link: ico('<circle cx="24" cy="24" r="16"/><path d="M24 16v16M16 24h16"/>')
      };
      var icons = function (items) { // [key, label, count, body]
        var cur = items.filter(function (x) { return x[0] === open; })[0];
        return '<div class="vk-icons" role="tablist">' + items.map(function (x) {
          return '<button type="button" class="vk-ibtn' + (x[0] === open ? " on" : "") + '" data-ico="' + x[0] + '" aria-expanded="' + (x[0] === open) + '"><span class="vk-iic">' + ICON[x[0]] + (x[2] ? "<em>" + x[2] + "</em>" : "") + "</span><small>" + esc(x[1]) + "</small></button>";
        }).join("") + "</div>" + (cur ? '<div class="vk-ipanel">' + cur[3] + "</div>" : "");
      };
      // Projects (SURESH 15 Dec 2026): up to three as highlighted pictures side by side, nothing to expand.
      var projPic = function (p) {
        return '<a class="vk-ppic" href="/projects/' + enc(p.slug) + '">' + (p.cover ? '<img src="' + esc(p.cover) + '" alt="" loading="lazy">' : "") +
          '<span class="vk-chip dark">' + esc(stage(p)) + "</span><b>" + esc(p.title) + "</b></a>";
      };
      var all = feed();
      var addForm = '<form class="vk-form" data-linkform><label>What is it?<select name="kind">' + ORDER.filter(function (k) { return kinds[k]; }).map(function (k) { return '<option value="' + k + '">' + esc(kinds[k]) + "</option>"; }).join("") + "</select></label>" +
        '<label>Name<input name="name" maxlength="120" required placeholder="e.g. Kannaki Vidyalayam old students, 2005 batch"></label>' +
        '<label>Its page (Facebook, Instagram, YouTube or website)<input name="url" maxlength="300" placeholder="https://"></label>' +
        '<label>Anything to add<input name="note" maxlength="300" placeholder="No phone numbers or emails, please"></label>' +
        '<label class="vk-consent" data-consent hidden><input type="checkbox" name="consent"> This is my own page, and I agree to it being shown on this village page.</label>' +
        '<button class="vk-btn">Send to the team</button></form>';
      var room =
        '<section class="vk-sec"><h2>Raavanaa projects here</h2>' + (mineP.length ? '<div class="vk-ppics n' + Math.min(mineP.length, 3) + '">' + mineP.slice(0, 3).map(projPic).join("") + "</div>" +
          (mineP.length > 3 ? mineP.slice(3).map(projRow).join("") : "") : '<p class="vk-fine">No Raavanaa projects here yet.</p>') + "</section>" +
        '<section class="vk-sec"><h2>Schools, kovils and pages</h2>' + (links.length ? links.map(placeRow).join("") : '<p class="vk-fine">No places yet.</p>') + "</section>" +
        icons([
          ["profile", "Profile", "", (v.about ? '<p class="vk-about">' + esc(v.about) + "</p>" : "") + profileHTML(v)],
          ["news", "News", all.filter(function (x) { return !/vk-feed proj/.test(x.html); }).length || "",
            (me.reporter ? '<form class="vk-form" data-newsform><label>Title<input name="title" maxlength="140" required></label><label>The news<textarea name="body" rows="5" maxlength="4000"></textarea></label><button class="vk-btn">Send to the team</button></form>' : "") +
            (all.length ? all.map(function (x) { return x.html; }).join("") : '<p class="vk-fine">No news yet.</p>')],
          ["link", "Add your page", "", me.signedIn ? addForm + '<p class="vk-fine">Tamil school, old students, kovil, church, group, or your own page. Checked, then the team adds it.</p>'
            : '<a class="vk-btn" href="' + signin + '">Sign in to add your page</a>']
        ]);
      main.innerHTML = '<div class="vk-hero">' +
        (v.image ? '<img src="' + esc(v.image) + '" alt="">' + (v.image_credit ? '<p class="vk-credit">' + (v.image_source ? '<a href="' + esc(v.image_source) + '" target="_blank" rel="noopener">' + esc(v.image_credit) + "</a>" : esc(v.image_credit)) + "</p>" : "") : "") +
        '<div class="in"><div><h1>' + esc(v.name) + waitTag(v) + "</h1>" + (v.name_ta ? '<span class="ta">' + esc(v.name_ta) + "</span>" : "") + '<span class="vk-where">' + esc([v.division, v.district].filter(Boolean).join(", ")) + "</span></div>" +
        '<div class="vk-fl">' + (me.signedIn ? '<button type="button" class="vk-follow' + (me.following ? " on" : "") + '" data-follow>' + (me.following ? "Following" : "Follow this village") + "</button>"
          : '<a class="vk-follow" href="' + signin + '">Follow this village</a>') +
        '<span class="vk-count">' + n(v.followers, "follower", "followers") + "</span></div></div></div>" +
        '<div class="vk-room one">' + (msg ? '<p class="vk-msg" role="status">' + esc(msg) + "</p>" : "") + room + "</div>";
      wire();
    };
    var wire = function () {
      main.querySelectorAll("[data-tab]").forEach(function (b) { b.onclick = function () { tab = b.dataset.tab; open = ""; msg = ""; history.replaceState(null, "", location.pathname + (tab === "square" ? "" : "#" + tab)); draw(); }; });
      var f = main.querySelector("[data-follow]");
      if (f) f.onclick = function () { api("/api/villages/" + enc(slug) + "/follow", "POST", { on: !D.me.following }).then(function (x) { D.me.following = x.following; D.village.followers = x.followers; draw(); }).catch(function (e) { msg = e.message; draw(); }); };
      main.querySelectorAll("[data-open]").forEach(function (b) { b.onclick = function () { if (!D.me.signedIn) { location.href = signin; return; } open = b.dataset.open; msg = ""; draw(); }; });
      var send = function (form, path) { form.onsubmit = function (e) { e.preventDefault(); var body = {}; new FormData(form).forEach(function (val, key) { body[key] = val; }); if (form.consent) body.consent = form.consent.checked;
        api("/api/villages/" + enc(slug) + path, "POST", body).then(function (x) { open = ""; msg = x.message; draw(); }).catch(function (er) { msg = er.message; draw(); }); }; };
      var lf = main.querySelector("[data-linkform]"); if (lf) { send(lf, "/links");
        // "Person from here" = the person's own page: ask for their consent tick.
        var ks = lf.querySelector("select[name=kind]"), cb = lf.querySelector("[data-consent]");
        var tick = function () { cb.hidden = ks.value !== "person"; cb.querySelector("input").required = ks.value === "person"; };
        ks.onchange = tick; tick(); }
      main.querySelectorAll("[data-ico]").forEach(function (b) { b.onclick = function () { open = open === b.dataset.ico ? "" : b.dataset.ico; draw(); }; });
      main.querySelectorAll("details[data-fold]").forEach(function (d) { d.ontoggle = function () { if (d.open) open = d.dataset.fold; else if (open === d.dataset.fold) open = ""; }; });
      var nf = main.querySelector("[data-newsform]"); if (nf) send(nf, "/news");
    };
    var h = location.hash.replace("#", ""); open = h === "news" || h === "profile" || h === "link" ? h : ""; msg = "";
    Promise.all([api("/api/villages/" + enc(slug)), projects()]).then(function (res) {
      D = res[0]; var want = D.village.projects || [];
      D.projects = want.map(function (s) { return res[1].filter(function (p) { return p.slug === s && !p.hidden; })[0]; }).filter(Boolean);
      draw();
    }).catch(function () {
      crumbs([["Sri Lanka", "/village"], ["Not found", location.pathname]]);
      main.innerHTML = '<div class="vk-pad"><h1>Village not found</h1><p class="vk-sub"><a href="/village">See all villages</a></p></div>';
    });
  }

  function render() {
    var r = route(); window.scrollTo(0, 0);
    if (r.level === "village") { village(r); return; }
    list().then(function (vs) { (r.level === "country" ? country : r.level === "district" ? district : division)(vs, r); });
  }
  // Moving between the levels without a full page load.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var href = a.getAttribute("href");
    if (href !== "/village" && href.indexOf("/village/") !== 0) return;
    e.preventDefault(); history.pushState(null, "", href); render();
  });
  window.addEventListener("popstate", render);
  render();
})();
