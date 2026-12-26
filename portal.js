/* Raavanaa Team Portal: DESIGN PREVIEW.
   Screens: Dashboard and Suggestions inbox (more to come). Uses the real projects.json for the stage numbers
   and portal-demo.json for invented suggestions. Changes live in memory only; a reload resets everything. */
(function () {
  "use strict";
  const app = document.getElementById("pt-app");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = v => { const n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.]/g, "")); return isFinite(n) ? n : 0; };
  const money = n => "$" + Math.round(n).toLocaleString("en-US");
  let NOW = new Date("2026-10-09T09:00"); // fixed "today" so the demo always reads the same
  const ago = iso => {
    const d = new Date(iso), days = Math.floor((NOW - d) / 864e5);
    if (days <= 0) return "Today"; if (days === 1) return "Yesterday"; if (days < 7) return days + " days ago";
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  };
  const fmtDay = iso => new Date(/T/.test(iso) ? iso : iso + "T12:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const initials = n => String(n).trim().split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).map(w => w[0]).slice(0, 2).join("").toUpperCase();

  // Same stage rules as the public site.
  const budget = p => {
    const goal = num(p.goal) || (p.budget || []).filter(x => x && x.item).reduce((s, x) => s + num(x.amount), 0);
    // Website gifts count too (26 Nov 2026: the Kandy trip, fully funded by two website gifts, showed as 0 Activated).
    const web = (typeof ASKS !== "undefined" && ASKS ? ASKS : []).filter(a => a.project === p.slug && a.status !== "closed").reduce((s, a) => s + num(a.amountValue), 0);
    const raised = (p.funders || []).filter(x => x && x.name).reduce((s, x) => s + num(x.amount), 0) + web;
    return { goal, raised };
  };
  const stageNum = p => {
    if (/complete/i.test(p.status || "")) return 3;
    const b = budget(p); return p.verified && b.goal > 0 && b.raised >= b.goal * 0.995 ? 2 : 1; // 99.5% = fully funded (currency rounding, SURESH 25 Dec 2026)
  };

  const STATUS = {
    new: { label: "New", c: "s-new" },
    visit: { label: "Visit planned", c: "s-visit" },
    verified: { label: "Verified", c: "s-verified" },
    approved: { label: "Approved", c: "s-approved" },
    declined: { label: "Not suitable", c: "s-declined" },
    project: { label: "Became a project", c: "s-project" }
  };
  // One clear place for every request (SURESH 18 Dec 2026: "lots of approved ones are already posted, but still on the
  // requested tab"). Pages made by hand in projects.json carry from_request = the S-number but the request row was never
  // moved on, so the stage is worked out here from both: Requested -> Approved, not posted -> Posted live.
  const RQSTAGE = {
    requested: { label: "Requested", c: "s-new" },
    ready: { label: "Approved, not posted", c: "s-approved" },
    posted: { label: "Posted live", c: "s-project" },
    declined: { label: "Not suitable", c: "s-declined" }
  };
  const pagesOf = s => (P || []).filter(p => p.from_request === s.id && !p.hidden);
  const livePage = s => s.projectSlug ? { slug: s.projectSlug, db: true } : pagesOf(s).find(p => !p.review) || null;
  const handLive = s => { const lp = livePage(s); return !!lp && !lp.db; };
  const stageOf = s => s.status === "declined" ? "declined"
    : (s.status === "project" || livePage(s)) ? "posted"
    : (["verified", "approved"].includes(s.status) || s.shareOk || pagesOf(s).some(p => p.review)) ? "ready" : "requested";
  const stagePill = s => { const k = stageOf(s); return `<span class="pt-pill ${RQSTAGE[k].c}">${k === "requested" && s.reviewingAt ? "Being reviewed" : RQSTAGE[k].label}</span>`; };
  const ICON = {
    materials: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/>',
    dashboard: '<path d="M4 13h7V4H4zM13 20h7v-9h-7zM4 20h7v-5H4zM13 4v5h7V4z"/>',
    suggestions: '<path d="M4 6.5h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H10l-4 3v-3H4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z"/><path d="M7 10.5h8M7 13.5h5"/>',
    projects: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sponsors: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.2c0 5.6-7.5 10.2-7.5 10.2z"/>',
    day: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
    close: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    requesters: '<circle cx="8" cy="7.5" r="3"/><path d="M2.5 19c.5-3.8 2.6-5.8 5.5-5.8s5 2 5.5 5.8"/><path d="M15 7h6M15 11h6M17 15h4"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c.5-4 2.8-6 6-6s5.5 2 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14c2.7 0 4.4 1.7 5 5"/>',
    team: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    circles: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="5" r="2"/><circle cx="5.5" cy="15" r="2"/><circle cx="18.5" cy="15" r="2"/>',
    volunteers: '<path d="M12 20s-6.5-4-6.5-9a3.6 3.6 0 0 1 6.5-2 3.6 3.6 0 0 1 6.5 2c0 5-6.5 9-6.5 9z"/><path d="M3 21h18"/>',
    champions: '<path d="M12 3.5l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.4l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',
    voices: '<path d="M12 3.5l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.4l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/><path d="M4 21h16"/>',
    reports: '<path d="M12 3l8 3v6c0 4.6-3.3 8-8 9-4.7-1-8-4.4-8-9V6z"/><path d="M12 8v5M12 16h.01" stroke-width="2.2"/>',
    members: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20c.6-4 3.2-6.3 7-6.3s6.4 2.3 7 6.3"/><path d="M18.5 4.5v4M16.5 6.5h4"/>',
    groups: '<circle cx="8" cy="9" r="2.6"/><circle cx="16" cy="9" r="2.6"/><circle cx="12" cy="5.5" r="2.3"/><path d="M3 19c.4-3.2 2.3-5 5-5 1.6 0 2.9.6 3.8 1.8M21 19c-.4-3.2-2.3-5-5-5-1.6 0-2.9.6-3.8 1.8M8.5 20c.4-2.6 1.6-3.8 3.5-3.8s3.1 1.2 3.5 3.8"/>',
    villages: '<path d="M3 20h18M5 20v-7l4-3 4 3v7M13 20v-9l3-2.5 3 2.5v9M8 20v-3h2v3"/><path d="M9 6.5V4M16 6V3.5"/>',
    schools: '<path d="M3 10l9-5 9 5-9 5z"/><path d="M7 12.2V17c1.4 1.4 3 2 5 2s3.6-.6 5-2v-4.8"/><path d="M21 10v5"/>',
    traffic: '<path d="M4 19V11M9.3 19V6M14.6 19v-5M20 19V9"/><path d="M3 21h18"/>',
    drafts: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 16.5h4.5"/><path d="M8.5 9.5h3" stroke-dasharray="1.5 1.8"/>',
    albums: '<path d="M4 7h5l2 2h9v10H4z"/><circle cx="12" cy="14" r="2.4"/><path d="M10 4h4"/>',
    agreements: '<path d="M9 11l2 2 4-4"/><path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/>',
    followers: '<path d="M4 11v2a1 1 0 0 0 1 1h2l5 4V6L7 10H5a1 1 0 0 0-1 1z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    books: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6M9 11h4"/>',
    orgs: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    studio: '<rect x="4" y="3" width="12" height="16" rx="2"/><path d="M7 7h6M7 10h6M7 13h3"/><path d="M14 15l6-3v9l-6-3z"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'
  };
  const svg = (d, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const MENU = [
    ["dashboard", "Dashboard", true], ["suggestions", "Suggestions", true], ["requesters", "Who sent what", true], ["projects", "Projects", true], ["reports", "Reports & feedback", true], ["voices", "Vouches & ratings", true], ["followers", "Followers & updates", true], ["materials", "Today's materials", true], ["albums", "Family albums", true], ["agreements", "People in charge", true],
    ["sponsors", "Sponsors & pledges", true], ["books", "Money books", true], ["day", "Day preparation", true], ["close", "Close the day", true],
    ["schools", "Schools", true], ["people", "People", true], ["champions", "Champions", true], ["members", "Members", true], ["volunteers", "Volunteers", true], ["groups", "Groups", true], ["villages", "Villages & news", true], ["orgs", "Organisations", true], ["circles", "Family circles", true], ["traffic", "Traffic", true], ["studio", "Campaign kit", true], ["drafts", "Draft pages", true], ["team", "Team & logins", true]
  ];

  // Groups screen: on the draft preview (SURESH 26 Nov 2026); on raavanaa.org once released (set GROUPS_ON = true).
  let GROUPS_ON = false; try { GROUPS_ON = /^(draft--|localhost$|127\.0\.0\.1$)/.test(location.hostname) ; } catch (e) { /* storage blocked */ }
  if (!GROUPS_ON) MENU.splice(MENU.findIndex(m => m[0] === "groups"), 1);
  // Organisations (Inaippu, SURESH 4 Dec 2026): Tamil organisations worldwide. Draft preview only until released.
  if (!GROUPS_ON) MENU.splice(MENU.findIndex(m => m[0] === "orgs"), 1);
  // Villages & news for RaavanaaPost (SURESH 30 Nov 2026): same rule, draft preview only until released.
  if (!GROUPS_ON) MENU.splice(MENU.findIndex(m => m[0] === "villages"), 1);
  let D = null, P = [], C = { list: [], districts: [] }, chDistrict = "All", chEdit = null;
  // People who filled in "I'd like to give" on the website (live only; null in the demo).
  let ASKS = null;
  // Sponsors added by hand (projects.json "funders") and the ones the team took off (SURESH, 22 Nov 2026).
  let FOFF = null; const HAND = {};
  const keepHand = () => P.forEach(p => { HAND[p.slug] = (p.funders || []).filter(x => x && x.name).map(f => ({ name: String(f.name).trim(), amount: num(f.amount) })); });
  const applyOff = () => P.forEach(p => { if (!HAND[p.slug]) return; const off = (FOFF || []).filter(x => x.slug === p.slug);
    p.funders = HAND[p.slug].filter(f => !off.some(x => x.name === f.name && +x.amount === f.amount)); });
  // Vouches and ratings from project pages (live only).
  let VOICES_P = null;
  const toast = msg => { const t = document.getElementById("pt-toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2600); };
  const route = () => (location.hash.replace(/^#\/?/, "") || "dashboard").split("/");

  // "Go to raavanaa.org" (SURESH, 2 Dec 2026): on a computer it opens in a new tab so the portal stays open;
  // on a phone it opens in the same window, so inside the installed app it stays in the app.
  document.querySelectorAll("[data-golive]").forEach(a => { if (matchMedia("(min-width:900px)").matches) { a.target = "_blank"; a.rel = "noopener"; } });
  function drawNav(cur) {
    const newCount = D.suggestions.filter(s => stageOf(s) === "requested").length, openRep = D.reports.filter(r => r.status !== "closed").length;
    const newAsk = ASKS ? ASKS.filter(x => x.status === "new").length : 0;
    const waitV = 0; // words show at once since 22 Nov 2026 (signed-in accounts); nothing waits to be read
    // Laptop sidebar foot (20 Nov 2026): who is signed in and Sign out kept together and lined up. The way to the main
    // site is now the "Go to raavanaa.org" button at the top, on phone and computer (SURESH, 2 Dec 2026).
    const side = document.querySelector(".pt-side");
    if (side && LIVE && !document.getElementById("pt-signout")) {
      const foot = document.createElement("div"); foot.className = "pt-sidefoot";
      foot.innerHTML = `<span class="pt-who">${esc(ME.name)}<small>${ME.admin ? "Admin" : "Team"}</small></span>`;
      side.appendChild(foot);
      const b = document.createElement("button"); b.id = "pt-signout"; b.type = "button"; b.className = "pt-site pt-signout"; b.innerHTML = `${svg('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>', 16)}<span>Sign out</span>`; b.onclick = signOut; foot.appendChild(b);
    }
    document.getElementById("pt-nav").innerHTML = MENU.map(([k, l, ready]) => ready
      ? `<a href="#/${k}" class="${cur === k ? "on" : ""}" ${cur === k ? 'aria-current="page"' : ""}>${svg(ICON[k])}<span>${l}</span>${k === "sponsors" && newAsk ? `<b class="pt-badge">${newAsk}</b>` : k === "suggestions" && newCount ? `<b class="pt-badge">${newCount}</b>` : k === "reports" && openRep ? `<b class="pt-badge">${openRep}</b>` : k === "voices" && waitV ? `<b class="pt-badge">${waitV}</b>` : ""}</a>`
      : `<span class="soon" title="Designed next">${svg(ICON[k])}<span>${l}</span><small>Next</small></span>`).join("");
    document.getElementById("pt-tabbar").innerHTML = [["dashboard", "Home"], ["suggestions", "Suggestions"], ["projects", "Projects"], ["reports", "Reports"], ["more", "More"]].map(([k, l]) => {
      const ready = k !== "more";
      return ready ? `<a href="#/${k}" class="${cur === k ? "on" : ""}">${svg(ICON[k], 22)}<span>${l}</span>${k === "sponsors" && newAsk ? `<b class="pt-badge">${newAsk}</b>` : k === "suggestions" && newCount ? `<b class="pt-badge">${newCount}</b>` : k === "reports" && openRep ? `<b class="pt-badge">${openRep}</b>` : ""}</a>`
        : `<button type="button" class="${["voices", "followers", "agreements", "albums", "sponsors", "books", "day", "close", "schools", "people", "champions", "members", "volunteers", "groups", "villages", "orgs", "circles", "traffic", "studio", "drafts", "team"].includes(cur) ? "on" : ""}" data-soon>${svg(ICON[k], 22)}<span>${l}</span></button>`;
    }).join("");
    document.querySelectorAll("[data-soon]").forEach(b => b.onclick = () => {
      let m = document.getElementById("pt-more");
      if (m) { m.remove(); return; }
      m = document.createElement("div"); m.id = "pt-more"; m.className = "pt-more-menu";
      m.innerHTML = MENU.filter(([k]) => !["dashboard", "suggestions", "projects", "reports"].includes(k)).map(([k, l]) => `<a href="#/${k}">${svg(ICON[k])}<span>${l}</span></a>`).join("") +
        `<a href="https://raavanaa.org/" class="pt-more-live">${svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>')}<span>Go to raavanaa.org</span></a>` + (LIVE ? `<a href="#" data-so>${svg(ICON.team)}<span>Sign out</span></a>` : "");
      const so2 = m.querySelector("[data-so]"); if (so2) so2.onclick = e => { e.preventDefault(); signOut(); };
      document.body.appendChild(m); m.addEventListener("click", () => m.remove());
    });
  }

  // Project Smile links at the top of the dashboard (SURESH 25 Dec 2026): each sponsor's private page, one tap to copy or
  // send. A link is made by itself when a gift for a project is marked received (or by hand on the project's People page).
  function smileUrl(l) { return `${location.origin}/projects/${l.slug}/people?s=${l.token}`; }
  function smileMsg(l) { return `Dear ${l.to_name}, thank you. Here is your own Project Smile page for "${l.title}". Sign in once and follow everything, from the money arriving to the photos of the day and the children's thank-you: ${smileUrl(l)}`; }
  async function smileCard() {
    const box = app.querySelector("#pt-smile"); if (!box) return;
    let d; try { d = await api("/api/agreements/smile-links"); } catch (e) { return; }
    const L = (d && d.links) || []; if (!L.length || !app.contains(box)) return;
    box.innerHTML = `<h2>Project Smile links <span class="pt-count">${L.length}</span></h2>
      <p class="pt-sub">Each sponsor's private page. Send it to them; they sign in once and it stays theirs.</p>
      <ul class="pt-notes">${L.slice(0, 8).map((l, i) => `<li><div><b>${esc(l.in_name || l.to_name)}</b> <small>${esc(l.title)}${l.give_ref ? " · " + esc(l.give_ref) : ""} · ${l.signed_in ? "signed in ✓" : l.opened ? "opened" : "not opened yet"}</small>
        <p class="pt-golive-btns"><a class="pt-btn sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(smileMsg(l))}">Send on WhatsApp</a>
        <button type="button" class="pt-btn ghost sm" data-smcopy="${i}">Copy link</button>
        <a class="pt-btn ghost sm" target="_blank" rel="noopener" href="${esc(smileUrl(l))}">Open</a></p></div></li>`).join("")}</ul>`;
    box.hidden = false;
    box.querySelectorAll("[data-smcopy]").forEach(b => b.onclick = () => { const u = smileUrl(L[+b.dataset.smcopy]); navigator.clipboard.writeText(u).then(() => toast("Link copied"), () => toast(u)); });
  }

  // ---------- Dashboard ----------
  function dashboard() {
    const st = [1, 2, 3].map(n => P.filter(p => stageNum(p) === n));
    const sNew = D.suggestions.filter(s => s.status === "new" && stageOf(s) === "requested"), sVisit = D.suggestions.filter(s => s.status === "visit");
    const attention = [];
    D.reports.filter(r => r.status !== "closed").forEach(r => attention.push({ c: "a-report", t: `${r.type === "concern" ? LEVEL[r.level].label : "Feedback needs a look"} · ${r.status === "open" ? "not yet picked up" : "being looked into"}`, s: r.type === "concern" ? `Report: ${r.about}` : "Visit feedback", href: `#/reports/${r.id}` }));
    if (ASKS) ASKS.filter(x => x.status === "new").forEach(x => attention.push({ c: "a-fund", t: `${esc(x.name)} would like to give · waiting for a personal reply`, s: `${x.amount || "Amount not said"} → ${x.kind === "member" ? "every month" : x.project ? projOf(x.project).title : "the Raavanaa Fund"}`, href: "#/sponsors" }));
    D.pledges.filter(x => x.status === "pledged").forEach(x => attention.push({ c: "a-fund", t: `Pledge of ${money(x.amount)} · waiting to receive`, s: x.name + " → " + projOf(x.project).title, href: "#/sponsors" }));
    sNew.filter(s => !s.assigned).forEach(s => attention.push({ c: "a-new", t: `New · waiting for someone to take it`, s: s.title, href: `#/suggestions/${s.id}` }));
    sVisit.forEach(s => attention.push({ c: "a-visit", t: `Visit on ${fmtDay(s.visit)} · ${esc(s.assigned)}`, s: s.title, href: `#/suggestions/${s.id}` }));
    sNew.filter(s => s.assigned).forEach(s => { const d = callDue(s); if (d) attention.push({ c: d.late ? "a-report" : "a-new", t: `${d.text} · ${esc(s.assigned)}`, s: det(s).title || s.title, href: `#/suggestions/${s.id}` }); });
    D.suggestions.filter(s => s.status === "verified").forEach(s => attention.push({ c: "a-init", t: `Verified by ${esc(s.verifiedBy || s.assigned || "the team")} · waiting for approval`, s: det(s).title || s.title, href: `#/suggestions/${s.id}` }));
    D.suggestions.filter(s => s.status === "approved").forEach(s => attention.push({ c: "a-fund", t: planDone(s) ? "Approved · ready to create the project" : "Approved · add the budget and expectations", s: det(s).title || s.title, href: `#/suggestions/${s.id}` }));
    P.forEach(p => {
      const n = stageNum(p), b = budget(p);
      if (n === 1 && !p.verified) attention.push({ c: "a-init", t: "Initiated · not visited and verified yet", s: p.title });
      if (n === 1 && b.goal && b.raised < b.goal * 0.995) attention.push({ c: "a-fund", t: `Initiated · ${money(b.goal - b.raised)} still needed`, s: p.title });
      if (n === 2 && !p.volunteers) attention.push({ c: "a-day", t: "Activated · volunteers not ready", s: p.title });
      if (n === 2 && !p.date_set) attention.push({ c: "a-day", t: "Activated · date not confirmed", s: p.title });
      if (n === 2 && LIVE && AGALL && !(AGALL[p.slug] && AGALL[p.slug].signed)) attention.push({ c: "a-report", t: "Activated · organiser agreement not signed", s: p.title, href: `#/agreements/${p.slug}` });
    });
    const funding = st[0].reduce((a, p) => { const b = budget(p); a.goal += b.goal; a.raised += b.raised; return a; }, { goal: 0, raised: 0 });
    const pct = funding.goal ? Math.round(funding.raised / funding.goal * 100) : 0;
    return `
      <header class="pt-head"><div><p class="pt-kicker">Dashboard</p><h1>Hello, ${esc(D.user.name)}</h1></div>
        <div class="pt-actions-row"><a class="pt-btn ghost" href="#/suggestions">Open suggestions</a><a class="pt-btn ghost" href="#/traffic">${svg(ICON.traffic, 18)} Traffic</a>${LIVE ? `<a class="pt-btn" href="#/followers/${esc((P.find(p => stageNum(p) === 2) || P.find(p => p.slug === "pussellawa-kandy-trip") || {}).slug || "")}">${svg(ICON.followers, 18)} Updates &amp; thank-yous</a>` : ""}</div></header>
      <section class="pt-stats">
        <a class="pt-stat s1" href="#/suggestions"><b>${sNew.length}</b><span>New suggestions</span></a>
        <div class="pt-stat st1"><b>${st[0].length}</b><span>Initiated</span></div>
        <div class="pt-stat st2"><b>${st[1].length}</b><span>Activated</span></div>
        <div class="pt-stat st3"><b>${st[2].length}</b><span>Impact</span></div>
      </section>
      <section class="pt-card" id="pt-smile" hidden></section>
      <div class="pt-grid">
        <section class="pt-card">
          <h2>Needs attention <span class="pt-count">${attention.length}</span></h2>
          <ul class="pt-attn">${attention.map(a => `<li class="${a.c}">${a.href ? `<a href="${a.href}">` : "<div>"}<i></i><span><b>${esc(a.s)}</b><small>${a.t}</small></span>${a.href ? "<em>›</em></a>" : "</div>"}</li>`).join("") || `<li class="pt-empty">All clear.</li>`}</ul>
        </section>
        <section class="pt-card">
          <h2>Funding still needed</h2>
          <p class="pt-big"><b>${money(funding.goal - funding.raised)}</b> <span>across ${st[0].length} initiated projects</span></p>
          <div class="pt-bar"><i style="width:${pct}%"></i></div>
          <p class="pt-sub">${money(funding.raised)} pledged of ${money(funding.goal)} · ${pct}%</p>
          <ul class="pt-mini">${st[0].map(p => { const b = budget(p), q = b.goal ? Math.round(b.raised / b.goal * 100) : 0; return `<li><span>${esc(p.title)}</span><b>${b.goal ? q + "%" : "No budget"}</b></li>`; }).join("")}</ul>
        </section>
        <section class="pt-card">
          <h2>Newest suggestions</h2>
          <ul class="pt-list">${D.suggestions.slice(0, 3).map(rowHTML).join("")}</ul>
          <a class="pt-more" href="#/suggestions">See all suggestions →</a>
        </section>
        <section class="pt-card">
          <h2>Recent activity</h2>
          <ul class="pt-feed">${D.activity.map(a => `<li><time>${ago(a.at)}</time><span>${esc(a.text)}</span></li>`).join("")}</ul>
        </section>
      </div>`;
  }

  // ---------- Suggestions ----------
  const howMany = v => /^\d+$/.test(String(v || "")) ? `${v} children` : String(v || "");
  // Needs from /send or added by hand say how they came ("Came in by: WhatsApp ...") and what is still to ask.
  const ASK = "To ask on the call";
  const cameBy = s => ((String(s.additional || "").match(/^Came in by: ([^(\n]+)/) || [])[1] || "").trim();
  const placeOf = s => [s.village, s.city].filter(x => x && x !== ASK).join(", ");
  const rowHTML = s => { const k = stageOf(s), d = k === "requested" ? callDue(s) : null, m = s.status === "new" && k === "requested" && s.called ? callMissing(s) : [], lp = k === "posted" ? livePage(s) : null;
    return `<li><a class="pt-row" href="#/suggestions/${s.id}">
      <span class="pt-row-main"><b>${esc((lp && lp.title) || det(s).title || s.title)}</b><small>${esc(s.category || s.kind || "")} · ${esc(placeOf(s) ? (s.village !== ASK ? s.village : s.city) : s.location.split(",")[0] || "Place to ask")}${s.children && s.children !== ASK ? ` · ${esc(howMany(s.children))}` : ""}</small>
        ${cameBy(s) ? `<em class="pt-came">${esc(cameBy(s))}</em>` : ""}
        ${d ? `<em class="pt-due ${d.late ? "late" : ""}">${d.text}</em>` : ""}${m.length ? `<em class="pt-miss">Missing ${m.length}</em>` : ""}${(s.endorsements || []).length ? `<em class="pt-due">${vouch(s).backed ? "Community-backed" : `Vouched ${s.endorsements.length} of ${s.vouchesNeeded || 3}`}</em>` : ""}</span>
      <span class="pt-row-side">${stagePill(s)}<time>${ago(s.received)}</time></span></a></li>`; };
  let filter = "requested", query = "", handOpen = false, alertNote = "";
  // Add a need by hand (SURESH 28 Nov 2026): for needs that came by WhatsApp, email, a photo of the paper sheet or a
  // phone call. It gets an S-number like any other request; what is not known yet says "To ask on the call".
  const HAND_SOURCES = ["WhatsApp", "Email", "Paper sheet", "Phone call", "In person", "Other"];
  const handFormHTML = () => `<form class="pt-card pt-hand-form" data-hand>
      <h2>Add a need by hand</h2>
      <p class="pt-sub">Copy in what they sent. Leave a box empty if you don't know yet: you'll ask on the call.</p>
      <fieldset class="pt-src"><legend>How did it come?</legend>${HAND_SOURCES.map((x, i) => `<label><input type="radio" name="source" value="${x}" ${i === 0 ? "checked" : ""}> ${x}</label>`).join("")}</fieldset>
      <div class="pt-pfs">
        <label class="pt-pf"><span>Their name *</span><input name="contact" maxlength="120" required></label>
        <label class="pt-pf"><span>Phone, WhatsApp or email *</span><input name="reach" maxlength="120" required placeholder="+94 77 123 4567"></label>
        <label class="pt-pf"><span>Village or area</span><input name="village" maxlength="80"></label>
        <label class="pt-pf"><span>Town or district</span><input name="city" maxlength="60"></label>
        <label class="pt-pf"><span>How many people</span><input name="children" maxlength="30"></label>
        <label class="pt-pf"><span>Short title (optional)</span><input name="title" maxlength="120" placeholder="e.g. School shoes for 40 children"></label>
        <label class="pt-pf pt-wide"><span>What they asked for (paste their message, or what they said)</span><textarea name="description" rows="5" maxlength="1000"></textarea></label>
        <label class="pt-pf"><span>Person in charge there (optional)</span><input name="incharge_name" maxlength="120" placeholder="e.g. the principal"></label>
        <label class="pt-pf"><span>Their phone</span><input name="incharge_phone" maxlength="40"></label>
      </div>
      <p class="pt-sub"><b>Voice notes and photos</b> (up to 4): save them from WhatsApp or email to your phone or computer first, then add them here. Please no photos that show children's faces.</p>
      <p><input type="file" name="files" multiple accept="image/*,application/pdf,audio/*,video/*"></p>
      <p class="pt-hand-msg" role="status"></p>
      <p><button type="submit" class="pt-btn">Add it to the list</button> <button type="button" class="pt-btn ghost" data-hand-open>Cancel</button></p>
    </form>`;
  // Same upload as the website form: each file in parts of up to 4 MB, to /api/suggest/evidence with the upload code.
  async function uploadHand(code, files, say) {
    const PART = 4 * 1024 * 1024; let failed = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i], type = (f.type || "").split(";")[0] || ({ ogg: "audio/ogg", opus: "audio/ogg", m4a: "audio/mp4", mp3: "audio/mpeg", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", pdf: "application/pdf", mp4: "video/mp4" }[(f.name.split(".").pop() || "").toLowerCase()] || "");
      const parts = Math.max(1, Math.ceil(f.size / PART)), id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + i).replace(/[^0-9a-z-]/gi, "");
      try {
        for (let p = 0; p < parts; p++) {
          say.textContent = `Uploading ${i + 1} of ${files.length}${parts > 1 ? ` (${Math.round(p / parts * 100)}%)` : ""}...`;
          const r = await fetch("/api/suggest/evidence", { method: "POST", body: f.slice(p * PART, (p + 1) * PART),
            headers: { "x-upload": code, "x-file": id, "x-part": String(p), "x-parts": String(parts), "x-name": f.name.replace(/[^\w.\- ()]/g, "_"), "x-type": type, "x-size": String(f.size) } });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || String(r.status));
        }
      } catch (e) { failed++; say.dataset.err = (say.dataset.err || "") + ` ${f.name}: ${e.message}.`; }
    }
    return failed;
  }
  function suggestions() {
    if (!RQSTAGE[filter] && filter !== "all") filter = "requested";
    const counts = Object.fromEntries(Object.keys(RQSTAGE).map(k => [k, D.suggestions.filter(s => stageOf(s) === k).length]));
    const tabs = [["requested", "Requested"], ["ready", "Approved, not posted"], ["posted", "Posted live"], ["declined", "Not suitable"], ["all", "All"]];
    const list = D.suggestions.filter(s => (filter === "all" || stageOf(s) === filter) && (!query || (s.title + " " + s.location + " " + s.category).toLowerCase().includes(query)));
    return `
      <header class="pt-head"><div><p class="pt-kicker">Suggestions</p><h1>Suggestions inbox</h1>
        <p class="pt-sub">Everything sent through the website, and needs added by hand from WhatsApp, email, paper or a call.</p></div>
        <div class="pt-actions-row"><button type="button" class="pt-btn" data-hand-open aria-expanded="${handOpen}">+ Add a need by hand</button></div></header>
      ${handOpen ? handFormHTML() : ""}
      <div class="pt-tools">
        <div class="pt-chips" role="group" aria-label="Show suggestions">${tabs.map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${filter === k}">${l}${k !== "all" ? ` <b>${counts[k]}</b>` : ""}</button>`).join("")}</div>
        <input class="pt-search" type="search" placeholder="Search title, place or category" value="${esc(query)}" aria-label="Search suggestions">
      </div>
      <ul class="pt-list big">${list.map(rowHTML).join("") || `<li class="pt-empty">Nothing here.</li>`}</ul>`;
  }
  function wireSuggestions() {
    app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { filter = b.dataset.f; render(); });
    app.querySelectorAll("[data-hand-open]").forEach(b => b.onclick = () => { handOpen = !handOpen; render(); if (handOpen) app.querySelector("[data-hand] input[name=contact]")?.focus(); });
    const hf = app.querySelector("[data-hand]");
    if (hf) hf.onsubmit = async e => {
      e.preventDefault();
      const say = hf.querySelector(".pt-hand-msg"), btn = hf.querySelector("button[type=submit]"), fd = new FormData(hf);
      const files = [...(hf.querySelector("input[type=file]").files || [])].slice(0, 4);
      const body = Object.fromEntries([...fd.entries()].filter(([k]) => k !== "files")); body.files = files.length;
      if (!LIVE) { say.textContent = "This is the demo. Sign in with a team account to add needs."; return; }
      btn.disabled = true; say.textContent = "Adding..."; say.dataset.err = "";
      try {
        const r = await api("/api/portal/suggestions", { method: "POST", body: JSON.stringify(body) });
        const failed = files.length && r.upload ? await uploadHand(r.upload, files, say) : 0;
        D.suggestions = (await api("/api/portal/suggestions")).suggestions;
        handOpen = false; filter = "new";
        if (failed) alertNote = `Added as ${r.ref}, but ${failed} file${failed > 1 ? "s" : ""} did not upload:${say.dataset.err}`;
        location.hash = `#/suggestions/${r.ref}`;
      } catch (err) { btn.disabled = false; say.textContent = err.message; }
    };
    const q = app.querySelector(".pt-search");
    q.oninput = () => { query = q.value.trim().toLowerCase(); const pos = q.selectionStart; render(); const n = app.querySelector(".pt-search"); n.focus(); n.setSelectionRange(pos, pos); };
  }

  // ---------- Request check: files by kind, the AI draft, what's missing, and approval for sharing ----------
  const KINDS = [["document", "Documents"], ["image", "Images"], ["video", "Video"], ["audio", "Voice notes"]];
  const AI_LABEL = { "": ["Not checked yet", "gray"], running: ["AI check running…", "amber"], done: ["AI draft ready", "blue"], failed: ["AI check failed", "red"] };
  const profileOf = s => {
    const p = s.profile || {}, d = (s.ai && s.ai.draft) || {};
    const lines = (d.budget_items || []).map(x => `${x.item}: ${x.amount}`).join("\n");
    return { title: p.title || d.title || s.title || "", tagline: p.tagline || d.tagline || "", summary: p.summary || d.full_story || s.description || d.summary || "", impact: p.impact || d.impact || "", activity: p.activity || d.activity || s.kind || "",
      place: p.place || d.place || [s.village, s.city].filter(Boolean).join(", "), children: p.children || d.children || howMany(s.children), when: p.when || d.when || "",
      budget: p.budget || lines, budget_total: p.budget_total || d.budget_total || "" };
  };
  const reviewHTML = s => {
    const ai = s.ai || { status: "", draft: {} }, d = ai.draft || {}, files = s.files || [];
    const [lab, tone] = s.shareOk ? ["Approved for sharing", "green"] : AI_LABEL[ai.status] || AI_LABEL[""];
    const counts = KINDS.map(([k, l]) => { const n = files.filter(f => (f.kind || "document") === k).length; return `<span class="pt-kind ${n ? "" : "none"}">${l} <b>${n}</b></span>`; }).join("");
    const miss = d.missing || [], conc = d.concerns || [], pf = profileOf(s);
    const inp = (k, l, area) => `<label class="pt-pf"><span>${l}</span>${area ? `<textarea rows="4" data-pf="${k}">${esc(pf[k])}</textarea>` : `<input data-pf="${k}" value="${esc(pf[k])}">`}</label>`;
    return `<section class="pt-card pt-review">
      <h2>Request check <span class="pt-pill ${tone}">${lab}</span></h2>
      <div class="pt-kinds">${counts}</div>
      ${ai.status === "failed" ? `<p class="pt-flag red">${esc(ai.error || "The AI check did not finish.")}</p>` : ""}
      ${ai.status === "running" ? `<p class="pt-sub">Gemini is reading the request and its files. This can take up to 5 minutes. Reload the page to see the result.</p>` : ""}
      <p><button type="button" class="pt-btn ${ai.status === "done" ? "ghost" : ""}" data-ai ${ai.status === "running" && ai.mine ? "disabled" : ""}>${ai.status === "done" ? "Run the AI check again" : "Run the AI check"}</button>
        ${ai.at && ai.status === "done" ? `<span class="pt-sub">Checked ${ago(ai.at)}${d._model ? ` · ${esc(d._model)}` : ""}</span>` : ""}</p>
      ${ai.status === "done" ? `
        <h3>Missing <span class="pt-count">${miss.length}</span></h3>
        ${miss.length ? `<ul class="pt-flags">${miss.map(m => `<li class="pt-flag red"><b>${esc(m.field)}</b> ${esc(m.why)}</li>`).join("")}</ul>` : `<p class="pt-sub">Nothing missing.</p>`}
        ${conc.length ? `<h3>Concerns</h3><ul class="pt-flags">${conc.map(c => `<li class="pt-flag amber">${esc(c)}</li>`).join("")}</ul>` : ""}
        ${(d.files || []).length ? `<h3>What the files show</h3><ul class="pt-what">${d.files.map(f => `<li><b>${esc(f.name)}</b> <small>${esc(f.kind)}</small><br>${esc(f.what)}</li>`).join("")}</ul>` : ""}
        ${(d._skipped || []).length ? `<p class="pt-flag amber">Too big for the AI check, please look yourself: ${esc(d._skipped.join(", "))}</p>` : ""}
        ${(d.transcripts || []).map(t => `<details class="pt-tr"><summary>Voice note: ${esc(t.file)} (${esc(t.language)})</summary><p>${esc(t.english)}</p>${t.original && t.original !== t.english ? `<p class="pt-sub">${esc(t.original)}</p>` : ""}</details>`).join("")}
        ${(d.people || []).length ? `<h3>People named</h3><p class="pt-sub">${d.people.map(x => `${esc(x.name)} (${esc(x.role)})`).join(" · ")}</p>` : ""}` : ""}
      ${handLive(s) ? `<details class="pt-tr"><summary>The request's page boxes (not used: the live page was made by hand)</summary>` : ""}
      <h3>The page people will see</h3>
      <p class="pt-sub">Check every line. No children's names. The school's name is fine.</p>
      <div class="pt-pfs">${inp("title", "Title")}${inp("tagline", "One line under the title")}${inp("summary", "The story: everything they wrote, without children's names (a blank line starts a new paragraph)", true)}${inp("impact", "The impact it will make (2 to 4 sentences, from what they wrote)", true)}${inp("activity", "The day")}${inp("place", "Place")}${inp("children", "Children")}${inp("when", "When")}${inp("budget", "Budget, one item per line, e.g. Bus: Rs 30,000", true)}${inp("budget_total", "Total, e.g. Rs 61,000")}</div>${handLive(s) ? "</details>" : ""}
      ${s.openVouch ? approveHTML(s) : s.shareOk
        ? `<p class="pt-sub">Approved by ${esc(s.shareOkBy || "the team")}${s.shareOkAt ? ` ${ago(s.shareOkAt)}` : ""}. The requester can share it now.</p>
           <p><button type="button" class="pt-btn" data-share="save">Save changes</button> <button type="button" class="pt-btn ghost" data-share="stop">Stop sharing</button></p>`
        : `<p><button type="button" class="pt-btn" data-share="yes">Approve page for sharing</button></p>`}
      ${s.openVouch ? "" : goLiveHTML(s)}
      ${messagesHTML(s)}
      ${s.endorseLink ? `<p><button type="button" class="pt-btn ghost" data-preview>Preview the page</button></p>
        <p class="pt-sub">Page: <a href="${esc(s.endorseLink)}" target="_blank" rel="noopener">raavanaa.org${esc(s.endorseLink)}</a></p>` : ""}
    </section>`;
  };
  // The simple path (SURESH 20 Nov 2026): make the page, send it to the person in charge, their vouch puts it live.
  // Open requests (nobody to vouch): an admin presses Publish now.
  const digits = v => String(v || "").replace(/\D/g, "").replace(/^0(?=7\d{8}$)/, "94");
  // While one vouch is enough (request-project.mts switch), the old six steps and, for open requests, the vouch card
  // are hidden: make the page, then Publish now or wait for the person in charge (SURESH 20 Nov 2026).
  const simpleFlow = s => s.openVouch || (s.vouchesNeeded === 1 && !s.vouchNeedsRole);
  // "We received your request" and "Your project is listed" (SURESH 21 Nov 2026). Email goes by itself once email
  // sending is on; WhatsApp is a tap here until there is an automatic WhatsApp sender.
  function messagesHTML(s) {
    const m = s.messages || {}; if (!m.received) return "";
    const row = x => `<li><b>${esc(x.to.name || x.to.who)}</b> <small>${esc(x.to.who)}</small>
      <span class="pt-golive-btns">${x.to.phone ? `<a class="pt-btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${digits(x.to.phone)}?text=${encodeURIComponent(x.text)}">WhatsApp</a>` : ""}
      ${x.to.email ? ` <a class="pt-btn ghost sm" href="mailto:${esc(x.to.email)}?subject=${encodeURIComponent(x.subject)}&body=${encodeURIComponent(x.text)}">Email</a>` : ""}</span>
      <details class="pt-tr"><summary>Read the message</summary><p style="white-space:pre-line">${esc(x.text)}</p></details></li>`;
    const block = (h, list) => list.length ? `<h3>${h}</h3><ul class="pt-what">${list.map(row).join("")}</ul>` : "";
    return `<div class="pt-golive"><h3>Messages to them</h3>
      <p class="pt-sub">${m.emailOn ? "Emails go out by themselves. " : "Automatic email is off for now, so use the Email button. "}WhatsApp: tap the button and press send. The notes below show what has gone out.</p>
      ${block("1. We received your request", m.received)}${block("2. Your project is listed", m.listed)}</div>`;
  }
  // Approve and post (SURESH 22 Nov 2026: "Give me the approval directly from now. So I can customize and create the
  // page and post it."). Nothing goes live by itself: an admin reads the boxes above, changes anything, and posts it.
  // Anyone can vouch, before or after (open vouching), so the page can also be shared first.
  function approveHTML(s) {
    const admin = /admin/i.test(D.user.role || ""), lp = livePage(s), live = !!lp || s.status === "project";
    // A page made by hand (projects.json) is already live: Approve and post here would make a second page.
    if (lp && !lp.db) return `<div class="pt-golive pt-approve"><div class="pt-live"><b>✓ Posted live</b> <a href="/projects/${esc(lp.slug)}" target="_blank" rel="noopener">${esc(lp.title || "Open the project page")} →</a></div>
      <p class="pt-sub">This page was made by hand for this request, so the boxes above are not used. To change the live page, ask Claude.</p></div>`;
    const ic = s.incharge || {}, ref = s.requestType === "referred" && ic.name;
    const who = ref ? ic.name : (s.contact || "").split(/[,(]/)[0].trim();
    const phone = ref ? ic.phone : ((s.reach || "").match(/\+?[\d][\d\s-]{7,}/) || [""])[0];
    const email = ref ? ic.email : ((s.reach || "").match(/[^\s,]+@[^\s,]+/) || [""])[0];
    const link = live ? `${location.origin}/projects/${s.projectSlug}` : s.endorseLink ? location.origin + s.endorseLink : "";
    const msg = `Hello ${who.split(" ")[0]}, Raavanaa has made the page for the need you told us about: ${link} Please check it, and vouch for it if it is right. Anyone who knows about it can vouch too, so please share the link.`;
    const n = (s.endorsements || []).length;
    return `<div class="pt-golive pt-approve">
      ${live ? `<div class="pt-live"><b>✓ Live on Projects</b> <a href="/projects/${esc(s.projectSlug || "")}" target="_blank" rel="noopener">Open the project page →</a></div>
        <p class="pt-sub">Change anything in the boxes above, then press Update the live page.</p>`
      : `<h3>Your approval</h3><p class="pt-sub">Nothing goes live by itself. Read the page above, change anything you like, then press Approve and post. It goes on Projects as an Initiated project straight away.</p>`}
      ${admin ? `<p><button type="button" class="pt-btn" data-approve>${live ? "Update the live page" : "Approve and post"}</button>
        ${!live && !s.shareOk ? ` <button type="button" class="pt-btn ghost" data-share="yes">Save, share for vouching first</button>` : !live ? ` <button type="button" class="pt-btn ghost" data-share="save">Save changes</button>` : ""}</p>`
      : `<p class="pt-sub">Only an admin can approve and post. ${s.shareOk ? "" : `<button type="button" class="pt-btn ghost" data-share="yes">Save, share for vouching</button>`}</p>`}
      <p class="pt-sub">Vouches so far: <b>${n}</b>. Anyone can vouch, as many people as like, before or after it is live.</p>
      ${(s.shareOk || live) && link ? `<p class="pt-golive-btns">${phone ? `<a class="pt-btn ghost" target="_blank" rel="noopener" href="https://wa.me/${digits(phone)}?text=${encodeURIComponent(msg)}">Send to ${esc(who.split(" ")[0] || "them")} on WhatsApp</a>` : ""}${email ? ` <a class="pt-btn ghost" href="mailto:${esc(email)}?subject=${encodeURIComponent("Your Raavanaa project page")}&body=${encodeURIComponent(msg)}">Send by email</a>` : ""}</p>` : ""}
    </div>`;
  }
  function goLiveHTML(s) {
    if (s.projectSlug || s.status === "project") return `<div class="pt-live"><b>✓ Live on Projects</b> <a href="/projects/${esc(s.projectSlug || "")}" target="_blank" rel="noopener">Open the project page →</a></div>`;
    const ic = s.incharge || {}, ref = s.requestType === "referred" && ic.name;
    const who = ref ? ic.name : (s.contact || "").split(/[,(]/)[0].trim();
    const phone = ref ? ic.phone : ((s.reach || "").match(/\+?[\d][\d\s-]{7,}/) || [""])[0];
    const email = ref ? ic.email : ((s.reach || "").match(/[^\s,]+@[^\s,]+/) || [""])[0];
    const link = s.endorseLink ? location.origin + s.endorseLink : "";
    const msg = `Hello ${who.split(" ")[0]}, Raavanaa has made the page for the need you told us about: ${link} Please check it. If anything needs changing, reply to this message. If it is right, press Vouch, and it goes live on raavanaa.org.`;
    const admin = /admin/i.test(D.user.role || "");
    return `<div class="pt-golive">
      <h3>${ref ? "Person in charge" : "Open request"}</h3>
      <p class="pt-sub">${ref ? `Sent for <b>${esc(ic.name)}</b>${ic.phone ? ` · <a href="tel:${esc(digits(ic.phone))}">${esc(ic.phone)}</a>` : ""}${ic.email ? ` · <a href="mailto:${esc(ic.email)}">${esc(ic.email)}</a>` : ""}. When the page is ready, send it to them. Their vouch puts it live.` : "Sent by the person in charge, or by someone who doesn't know anyone there. No vouch needed: an admin publishes it."}</p>
      ${s.shareOk && link ? `<p class="pt-golive-btns">${phone ? `<a class="pt-btn ghost" target="_blank" rel="noopener" href="https://wa.me/${digits(phone)}?text=${encodeURIComponent(msg)}">Send on WhatsApp</a>` : ""}${email ? ` <a class="pt-btn ghost" href="mailto:${esc(email)}?subject=${encodeURIComponent("Your Raavanaa project page")}&body=${encodeURIComponent(msg)}">Send by email</a>` : ""}</p>` : `<p class="pt-sub">First make the page above and press Approve page for sharing.</p>`}
      ${admin && s.shareOk ? `<p><button type="button" class="pt-btn" data-publish>Publish now</button> <span class="pt-sub">${ref ? "Or wait for their vouch." : "It goes on Projects as an Initiated project."}</span></p>` : ""}
    </div>`;
  }
  function wireReview(s) {
    const ap = app.querySelector("[data-approve]");
    if (ap) ap.onclick = async () => {
      const profile = {}; app.querySelectorAll("[data-pf]").forEach(i => profile[i.dataset.pf] = i.value.trim());
      if (!profile.title) { toast("Give the page a title first"); return; }
      const live = !!(s.projectSlug || s.status === "project");
      const lp = livePage(s); if (lp && !lp.db) { toast("Already live as " + (lp.title || lp.slug)); return; }
      if (!LIVE) { Object.assign(s, { profile, shareOk: true, status: "project", projectSlug: s.projectSlug || "demo-project" }); render(); toast((live ? "Live page updated" : "Approved and posted") + " (demo)"); return; }
      ap.disabled = true;
      try {
        const r = await api(`/api/portal/suggestions/${encodeURIComponent(s.id)}/publish`, { method: "POST", body: JSON.stringify({ profile }) });
        Object.assign(s, { profile, shareOk: true, status: "project", projectSlug: r.slug }); render();
        toast(r.updated ? "Live page updated" : "Approved and posted. It is on Projects now.");
      } catch (e) { ap.disabled = false; toast(e.message || "Could not post"); }
    };
    const pub = app.querySelector("[data-publish]");
    if (pub) pub.onclick = async () => {
      if (!LIVE) { toast("Publishing works on the real portal only"); return; }
      pub.disabled = true;
      try {
        const r = await api(`/api/portal/suggestions/${encodeURIComponent(s.id)}/publish`, { method: "POST", body: "{}" });
        Object.assign(s, { status: "project", projectSlug: r.slug }); render(); toast("Live on Projects");
      } catch (e) { pub.disabled = false; toast(e.message || "Could not publish"); }
    };
    const aiBtn = app.querySelector("[data-ai]");
    if (aiBtn) aiBtn.onclick = async () => {
      if (!LIVE) { toast("The AI check works on the real portal only"); return; }
      aiBtn.disabled = true; s.ai = { ...(s.ai || {}), status: "running", mine: true }; render();
      try { await api(`/api/portal/suggestions/${encodeURIComponent(s.id)}/analyse`, { method: "POST", body: "{}" }); }
      catch (e) { s.ai = { ...s.ai, status: "failed", error: e.message }; render(); toast("AI check failed"); return; }
      const t0 = Date.now();
      const poll = async () => {
        try {
          const r = await api("/api/portal/suggestions"), n = (r.suggestions || []).find(x => x.id === s.id);
          if (n) Object.assign(s, n);
        } catch (e) { /* try again */ }
        if (s.ai && s.ai.status === "running" && Date.now() - t0 < 6 * 60e3) { setTimeout(poll, 6000); return; }
        if (s.ai && s.ai.status === "running") s.ai = { ...s.ai, status: "failed", error: "No answer yet. Try again in a few minutes." };
        render(); toast(s.ai.status === "done" ? "AI draft ready" : "AI check failed");
      };
      setTimeout(poll, 8000);
    };
    // Preview: the page as people will see it, with what is in the boxes now (nothing is saved or shared).
    const pv = app.querySelector("[data-preview]");
    if (pv) pv.onclick = () => {
      const profile = {}; app.querySelectorAll("[data-pf]").forEach(i => profile[i.dataset.pf] = i.value.trim());
      const token = (s.endorseLink || "").split("/").pop().toLowerCase();
      try { localStorage.setItem("raav-preview-" + token, JSON.stringify(profile)); } catch (e) { /* private mode */ }
      window.open(s.endorseLink + "?preview=1", "_blank", "noopener");
    };
    app.querySelectorAll("[data-share]").forEach(b => b.onclick = async () => {
      const profile = {}; app.querySelectorAll("[data-pf]").forEach(i => profile[i.dataset.pf] = i.value.trim());
      const share = b.dataset.share !== "stop";
      if (share && !profile.title) { toast("Give the page a title first"); return; }
      if (!LIVE) { Object.assign(s, { shareOk: share, profile, shareOkBy: D.user.name, shareOkAt: NOW.toISOString() }); render(); toast((share ? "Approved" : "Stopped") + " (demo)"); return; }
      b.disabled = true;
      try {
        const r = await api(`/api/portal/suggestions/${encodeURIComponent(s.id)}`, { method: "PATCH", body: JSON.stringify({ share, profile, note: share ? (b.dataset.share === "yes" ? "Page approved for sharing and vouching." : "") : "Sharing stopped." }) });
        Object.assign(s, r.suggestion); render(); toast(share ? "Saved. The requester can share the page." : "Sharing stopped");
      } catch (e) { b.disabled = false; toast(e.message || "Could not save"); }
    });
    const rs0 = app.querySelector("[data-resend]");
    if (rs0) rs0.onclick = async () => {
      if (!LIVE) { toast("Sent (demo)"); return; }
      rs0.disabled = true;
      try {
        const r = await api(`/api/portal/suggestions/${encodeURIComponent(s.id)}`, { method: "PATCH", body: JSON.stringify({ resendReceived: true }) });
        Object.assign(s, r.suggestion); render(); toast("Sent. See the team notes.");
      } catch (e) { rs0.disabled = false; toast(e.message || "Could not send"); }
    };
    app.querySelectorAll("[data-reviewing]").forEach(b => b.onclick = async () => {
      const on = b.dataset.reviewing === "yes";
      if (!LIVE) { Object.assign(s, { reviewingAt: on ? NOW.toISOString() : null, reviewingBy: on ? D.user.name : "" }); render(); toast((on ? "Marked" : "Undone") + " (demo)"); return; }
      b.disabled = true;
      try {
        const r = await api(`/api/portal/suggestions/${encodeURIComponent(s.id)}`, { method: "PATCH", body: JSON.stringify({ reviewing: on, note: on ? "Marked: being reviewed by Raavanaa." : "Being-reviewed mark taken off." }) });
        Object.assign(s, r.suggestion); render(); toast(on ? "Marked. The sender is being told." : "Undone");
      } catch (e) { b.disabled = false; toast(e.message || "Could not save"); }
    });
    app.querySelectorAll("[data-vouch-ok]").forEach(b => b.onclick = async () => {
      const ok = b.dataset.vouchOk === "yes";
      if (!LIVE) { Object.assign(s, { vouchOkBy: ok ? D.user.name : "" }); render(); toast((ok ? "Marked as vouched" : "Undone") + " (demo)"); return; }
      b.disabled = true;
      try {
        const r = await api(`/api/portal/suggestions/${encodeURIComponent(s.id)}`, { method: "PATCH", body: JSON.stringify({ vouchOk: ok, note: ok ? "Admin: one vouch is enough. Marked as vouched." : "Vouched mark taken off; waiting for 3 vouches again." }) });
        Object.assign(s, r.suggestion); render(); toast(ok ? "Marked as vouched" : "Undone");
      } catch (e) { b.disabled = false; toast(e.message || "Could not save"); }
    });
  }

  // Community endorsement: people who vouched through the request's share link. 3, one of them in a role = backed.
  const vouch = s => { const e = s.endorsements || [], need = s.vouchesNeeded || 3, roleOk = !s.vouchNeedsRole && s.vouchesNeeded ? true : e.some(x => x.relation === "role"), over = !!s.vouchOkBy && e.length >= 1; return { n: e.length, need, role: e.some(x => x.relation === "role"), over, backed: over || (e.length >= need && roleOk) }; };
  const REL = { role: "Role", know: "Knows them", seen: "Seen the need" };
  // Open vouching (SURESH 22 Nov 2026): anyone can vouch, no target, no role. Phones stay private to the team.
  const openVouchHTML = s => {
    const e = s.endorsements || [];
    if (!e.length && !s.endorseLink) return "";
    return `<section class="pt-card">
      <h2>Vouched for by <span class="pt-count">${e.length}</span></h2>
      <p class="pt-sub">Anyone who knows about it can vouch, signed in with their account. There is no limit. Write to one of them if you want to check. Vouches made on the live project page are under Vouches &amp; ratings.</p>
      <ul class="pt-notes">${e.map(x => `<li><span class="pt-av">${esc(initials(x.name))}</span><div><b>${esc(x.name)}</b> <time>${ago(x.at)}</time><p>${esc(x.role || REL[x.relation] || "")}${x.phone ? ` · <a href="tel:${esc(String(x.phone).replace(/\s/g, ""))}">${esc(x.phone)}</a> <small>(private)</small>` : x.email ? ` · <a href="mailto:${esc(x.email)}">${esc(x.email)}</a> <small>(private)</small>` : ""}</p></div></li>`).join("") || `<li class="pt-empty">Nobody yet.</li>`}</ul>
      ${s.endorseLink ? `<p class="pt-sub">Share link: <a href="${esc(s.endorseLink)}" target="_blank" rel="noopener">raavanaa.org${esc(s.endorseLink)}</a></p>` : ""}
    </section>`;
  };
  const vouchHTML = s => {
    const e = s.endorsements || [], v = vouch(s);
    if (!e.length && !s.endorseLink) return "";
    return `<section class="pt-card">
      <h2>Vouched for by <span class="pt-count">${e.length} of ${v.need}</span></h2>
      <p class="pt-sub">${v.over ? `Vouched. ${esc(s.vouchOkBy)} (admin) said ${e.length === 1 ? "one vouch is" : "these vouches are"} enough.` : v.backed ? "Backed by the community. Call one of them before the visit." : e.length >= 3 ? "Still needs someone in a role (principal, teacher, Grama Niladhari…)." : "Waiting for people to vouch through the share link."}</p>
      <ul class="pt-notes">${e.map(x => `<li><span class="pt-av">${esc(initials(x.name))}</span><div><b>${esc(x.name)}</b> <time>${ago(x.at)}</time><p>${esc(x.role || REL[x.relation] || "")} · <a href="tel:${esc(String(x.phone).replace(/\s/g, ""))}">${esc(x.phone)}</a> <small>(private)</small></p></div></li>`).join("") || `<li class="pt-empty">Nobody yet.</li>`}</ul>
      ${/admin/i.test(D.user.role || "") && e.length && (v.over || !v.backed) ? `<p><button type="button" class="pt-btn ${v.over ? "ghost" : ""}" data-vouch-ok="${v.over ? "no" : "yes"}">${v.over ? "Undo: wait for 3 vouches again" : `Mark as vouched (${e.length === 1 ? "one vouch is" : "these are"} enough)`}</button></p><p class="pt-sub">Admins only. The page then shows Vouched.</p>` : ""}
      ${s.endorseLink ? `<p class="pt-sub">Share link: <a href="${esc(s.endorseLink)}" target="_blank" rel="noopener">raavanaa.org${esc(s.endorseLink)}</a></p>` : ""}
    </section>`;
  };

  // "Call them back" (SURESH 28 Nov 2026): for a need sent by voice, photo, email or WhatsApp, the questions still to
  // ask, with a tap to call or WhatsApp them. After the call, write the answers in "The page people will see" below.
  // "Being reviewed by Raavanaa" (SURESH 30 Nov 2026: "once I feel it's a good one to proceed, I will [mark] it's
  // being reviewed by Raavanaa"). One admin button; the sender is told by email at once (when email sending is on),
  // and here is the same message to send on WhatsApp for people who gave only a phone.
  function reviewingHTML(s) {
    if (s.status === "declined" || s.status === "project" || s.projectSlug || stageOf(s) === "posted") return "";
    const admin = /admin/i.test(D.user.role || "");
    // "We received your request" again, in the neat template (SURESH 30 Nov 2026: replies for requests that came in
    // before email was on). Email: sent by the website on a tap. WhatsApp: the same words, ready to send.
    const got = ((s.messages && s.messages.received) || []).filter(x => x.to.who === "requester")[0];
    const gotHTML = got ? `<p class="pt-sub" style="margin-top:12px">"We received your request" reply to ${esc(got.to.name || "them")}:</p>
      <p class="pt-golive-btns">${got.to.email && s.messages.emailOn ? `<button type="button" class="pt-btn ghost sm" data-resend>Email it to ${esc(got.to.email)}</button>` : ""}
      ${got.to.phone ? ` <a class="pt-btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${digits(got.to.phone)}?text=${encodeURIComponent(got.text)}">Send on WhatsApp</a>` : ""}</p>` : "";
    if (!s.reviewingAt) return `<section class="pt-card pt-reviewing">
      <h2>Take it forward?</h2>
      <p class="pt-sub">When this request looks worth taking forward, mark it. ${esc((s.contact || "The sender").split(/[,(]/)[0].trim())} is told, in a short note, that it is <b>being reviewed by Raavanaa</b> (no full detail yet).</p>
      ${admin ? `<p><button type="button" class="pt-btn" data-reviewing="yes">Mark: being reviewed by Raavanaa</button></p>` : `<p class="pt-sub">Only an admin can mark it.</p>`}
      ${admin ? gotHTML : ""}
    </section>`;
    const list = (s.messages && s.messages.reviewing) || [];
    const row = x => `<li><b>${esc(x.to.name || x.to.who)}</b> <small>${esc(x.to.who)}</small>
      <span class="pt-golive-btns">${x.to.phone ? `<a class="pt-btn sm" target="_blank" rel="noopener" href="https://wa.me/${digits(x.to.phone)}?text=${encodeURIComponent(x.text)}">Send on WhatsApp</a>` : ""}
      ${x.to.email ? ` <a class="pt-btn ghost sm" href="mailto:${esc(x.to.email)}?subject=${encodeURIComponent(x.subject)}&body=${encodeURIComponent(x.text)}">Email</a>` : ""}</span>
      <details class="pt-tr"><summary>Read the message</summary><p style="white-space:pre-line">${esc(x.text)}</p></details></li>`;
    return `<section class="pt-card pt-reviewing on">
      <h2><span class="pt-pill s-approved">Being reviewed by Raavanaa</span></h2>
      <p class="pt-sub">Marked by ${esc(s.reviewingBy || "the team")} ${ago(s.reviewingAt)}. ${s.messages && s.messages.emailOn ? "The email went out by itself (see the team notes). " : ""}For a phone number, tap Send on WhatsApp and press send.</p>
      ${list.length ? `<ul class="pt-what">${list.map(row).join("")}</ul>` : ""}
      ${admin ? `<p><button type="button" class="pt-btn ghost sm" data-reviewing="no">Undo the mark</button></p>` : ""}
    </section>`;
  }
  function callBackHTML(s) {
    const came = cameBy(s), q = [];
    if (s.village === ASK || s.city === ASK) q.push("Where exactly? The village and the district.");
    if (!s.kind) q.push("What exactly is needed, and roughly what it costs.");
    if (s.children === ASK) q.push("Who is it for, and how many people? (children, mothers, elders, a school)");
    if (!s.incharge || !s.incharge.name) q.push("Who is in charge there? Their name and phone (for a school, the principal).");
    q.push("When would it happen, and is there a date that matters?");
    q.push("Can they send a photo of the place or a document (no children's faces)?");
    if (!came && s.village !== ASK && s.city !== ASK && s.children !== ASK) return ""; // a full website request
    const num = digits(s.reach), mail = /@/.test(s.reach || "");
    const first = String(s.contact || "").split(" ")[0];
    const msg = `Hello ${first}, this is ${(ME && ME.name) || "the team"} from Raavanaa. Thank you for telling us about this need (request ${s.id}). Can we talk for a few minutes today?\n\nவணக்கம், நான் Raavanaa-விலிருந்து பேசுகிறேன். இந்தத் தேவை பற்றி சொன்னதற்கு நன்றி (கோரிக்கை எண் ${s.id}). இன்று சில நிமிடங்கள் பேசலாமா?`;
    return `<section class="pt-card pt-callback">
      <h2>Call them back${came ? ` <span class="pt-pill blue">Came by ${esc(came.replace(/ page$/, ""))}</span>` : ""}</h2>
      <p class="pt-sub">Listen to the voice note or look at the photos first. Then ask:</p>
      <ol class="pt-ask">${q.map(x => `<li>${esc(x)}</li>`).join("")}</ol>
      <p class="pt-golive-btns">${num.length >= 9 ? `<a class="pt-btn" href="tel:+${esc(num)}">Call ${esc(first || "them")}</a> <a class="pt-btn ghost" target="_blank" rel="noopener" href="https://wa.me/${esc(num)}?text=${encodeURIComponent(msg)}">WhatsApp ${esc(first || "them")}</a>` : ""}${mail ? ` <a class="pt-btn ghost" href="mailto:${esc(s.reach)}?subject=${encodeURIComponent(`Your request ${s.id} to Raavanaa`)}&body=${encodeURIComponent(msg)}">Email ${esc(first || "them")}</a>` : ""}</p>
      <p class="pt-sub">After the call, write the answers in <b>The page people will see</b> below, and add a team note with anything else they said. The WhatsApp message is in English and Tamil (Tamil not yet checked by a Tamil speaker).</p>
    </section>`;
  }
  function detail(id) {
    const s = D.suggestions.find(x => x.id === id);
    const note = alertNote; alertNote = "";
    if (!s) return `<p>Not found. <a href="#/suggestions">Back to suggestions</a></p>`;
    const field = (l, v) => v ? `<div><dt>${l}</dt><dd>${v}</dd></div>` : "";
    // Evidence: private files, only the team sees them (served by /api/portal/files/:id).
    const evidenceHTML = s => {
      const files = s.files || [];
      if (!files.length) return s.noEvidence || LIVE ? `<div class="pt-ev"><h3>Evidence</h3><p class="pt-sub">${s.noEvidence ? "No evidence yet – they will show it at the visit." : "No files."}</p></div>` : "";
      const order = { document: 0, image: 1, video: 2, audio: 3 };
      files.sort((a, b) => (order[a.kind] ?? 0) - (order[b.kind] ?? 0));
      return `<div class="pt-ev"><h3>Evidence <small>private · team only</small></h3><ul>${files.map(f => {
        const u = `/api/portal/files/${f.id}`;
        if (/^image\//.test(f.type)) return `<li><a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="${esc(f.name)}" loading="lazy"></a></li>`;
        if (/^video\//.test(f.type)) return `<li><video src="${u}" controls preload="metadata" playsinline></video></li>`;
        if (/^audio\//.test(f.type)) return `<li class="pt-ev-audio"><audio src="${u}" controls preload="metadata"></audio><small>${esc(f.name)} · voice note, to turn into text</small></li>`;
        return `<li><a class="pt-ev-doc" href="${u}" target="_blank" rel="noopener">📄 ${esc(f.name)}</a></li>`;
      }).join("")}</ul></div>`;
    };
    const F = flowState(s), cur = F.findIndex(x => !x.done);
    const step = (k, l) => { const j = F.findIndex(x => x.key === k); return `<li class="${s.status === "declined" ? "" : F[j].done ? "done" : j === cur ? "now" : ""}"><i></i><span>${l}</span></li>`; };
    return `
      <a class="pt-back" href="#/suggestions">‹ All suggestions</a>
      <header class="pt-head"><div><p class="pt-kicker">Suggestion ${esc(s.id)} · received ${ago(s.received)}</p><h1>${esc(det(s).title || s.title)}</h1>
        <p>${stagePill(s)}${s.status === "visit" && s.visit ? ` <span class="pt-sub">Visit on ${fmtDay(s.visit)}</span>` : ""}</p></div></header>
      ${s.status === "declined" ? "" : (() => { const k = stageOf(s), lp = livePage(s), n = ["requested", "ready", "posted"].indexOf(k);
        return `<ol class="pt-steps">${["Requested", "Approved", "Posted live"].map((l, j) => `<li class="${j < n || (j === n && k === "posted") ? "done" : j === n ? "now" : ""}"><i></i><span>${l}</span></li>`).join("")}</ol>
        ${lp ? `<div class="pt-live"><b>✓ Posted live</b> <a href="/projects/${esc(lp.slug)}" target="_blank" rel="noopener">${esc(lp.title || "Open the project page")} →</a></div>` : ""}`; })()}
      ${s.status === "declined" || s.openVouch ? "" : `<ol class="pt-steps six">${step("take", "Taken")}${step("call", "Called")}${step("visit", "Visited")}${step("approve", "Approved")}${step("budget", "Budget")}${step("create", "Initiated")}</ol>`}
      <div class="pt-detail">
        <section class="pt-card">
          <h2>What they sent</h2>
          <p class="pt-desc">${esc(s.description)}</p>
          <dl class="pt-facts">
            ${field("Moment", esc(s.kind || ""))}
            ${field("Category", esc(s.category))}
            ${field("Focus", esc((s.focus || []).join(", ")))}
            ${s.village || s.city ? `${field("Village", esc(s.village || ""))}${field("City or district", esc(s.city || ""))}` : field("Location", esc(s.location))}
            ${field("How many", esc(howMany(s.children)))}
            ${field("Contact", esc(s.contact) + (LIVE && ME && !ME.admin ? "" : ` · <a href="#/requesters/${esc(s.id)}">Everything from this person</a>`))}
            ${field("Member account", esc(s.memberEmail || ""))}
            ${field("Email or phone", `<a href="${/@/.test(s.reach) ? "mailto:" : "tel:"}${esc(s.reach.replace(/\s/g, ""))}">${esc(s.reach)}</a>`)}
            ${field("More", esc(s.additional))}
          </dl>
          ${evidenceHTML(s)}
        </section>
        <div class="pt-col">
          ${note ? `<p class="pt-flag amber">${esc(note)}</p>` : ""}
          ${reviewingHTML(s)}
          ${callBackHTML(s)}
          ${reviewHTML(s)}
          ${s.openVouch ? openVouchHTML(s) : simpleFlow(s) && s.requestType !== "referred" ? "" : vouchHTML(s)}
          ${simpleFlow(s) ? "" : flowHTML(s, F, cur)}
          ${visitFeedbackHTML(s)}
          ${deleteHTML(s)}
          <section class="pt-card">
            <h2>Team notes <span class="pt-count">${s.notes.length}</span></h2>
            <ul class="pt-notes">${s.notes.map(n => `<li><span class="pt-av">${esc(initials(n.by))}</span><div><b>${esc(n.by)}</b> <time>${ago(n.at)}</time><p>${esc(n.text)}</p></div></li>`).join("") || `<li class="pt-empty">No notes yet.</li>`}</ul>
            <form class="pt-note-form"><textarea rows="2" placeholder="Add a note for the team" aria-label="Add a note"></textarea><button class="pt-btn" type="submit">Add note</button></form>
          </section>
        </div>
      </div>`;
  }
  // Delete a test request for good (SURESH 7 Dec 2026). Admins only; never once it is a project. Press twice.
  function deleteHTML(s) {
    if (!/admin/i.test(D.user.role || "") || s.status === "project" || s.project || s.projectSlug) return "";
    return `<section class="pt-card pt-delete"><h2>Test or spam?</h2>
      <p class="pt-sub">Delete it for good, with its notes and files. Real requests that don't fit: use Not suitable instead.</p>
      <button type="button" class="pt-btn ghost danger" data-delete-req>Delete this request</button></section>`;
  }
  function wireDelete(s) {
    const b = app.querySelector("[data-delete-req]"); if (!b) return;
    b.onclick = async () => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = `Press again to delete ${s.id} for good`; return; }
      b.disabled = true;
      if (LIVE) {
        try { await api(`/api/portal/suggestions/${encodeURIComponent(s.id)}`, { method: "DELETE" }); }
        catch (e) { b.disabled = false; toast(e.message || "Could not delete it."); return; }
      }
      D.suggestions = D.suggestions.filter(x => x.id !== s.id);
      location.hash = "#/suggestions"; toast(`${s.id} deleted${LIVE ? "" : " (demo)"}`);
    };
  }
  // ---------- From request to Initiated: six steps ----------
  // 1 Take it · 2 First call (collect the details the short form doesn't ask) · 3 Visit and verify
  // 4 Approve (an admin; not the person who visited) · 5 Budget and expectations · 6 Create the Initiated project
  const CALL_DAYS = 2;
  const rs = n => "Rs " + Math.round(n).toLocaleString("en-US"); // projects are in Sri Lankan rupees
  const det = s => { if (!s.details) s.details = {}; return s.details; };
  const plan = s => { if (!s.plan) s.plan = { lines: [], expect: [] }; return s.plan; };
  const callMissing = s => { const d = det(s), o = ob(s), m = [];
    if (!d.title) m.push("Title"); if (!d.story) m.push("Story"); if (!d.place) m.push("Exact place of the day");
    if (o.contact === "trusted" && !(o.trusted && o.trusted.name && o.trusted.phone)) m.push("Trusted contact");
    return m; };
  const evidenceOk = s => (s.files || []).length > 0 || !!det(s).evidenceSeen;
  const after = (st, k) => { const order = ["new", "visit", "verified", "approved", "project"]; return order.indexOf(st) >= order.indexOf(k); };
  const planDone = s => { const q = plan(s); return q.lines.some(x => x.item && num(x.amount) > 0) && q.expect.some(Boolean); };
  const callDue = s => {
    if (s.status !== "new" || s.called) return null;
    const due = new Date(new Date(s.received).getTime() + CALL_DAYS * 864e5), late = NOW > due;
    return { late, text: late ? `First call overdue (was due ${fmtDay(due.toISOString())})` : `First call by ${fmtDay(due.toISOString())}` };
  };
  const flowState = s => [
    { key: "take", done: !!s.assigned },
    { key: "call", done: !!s.called && !callMissing(s).length },
    { key: "visit", done: after(s.status, "verified") },
    { key: "approve", done: after(s.status, "approved") },
    { key: "budget", done: planDone(s) },
    { key: "create", done: s.status === "project" }
  ];
  function flowHTML(s, F, cur) {
    if (s.status === "declined") return `<section class="pt-card"><h2>Not suitable</h2><p class="pt-sub">Call the person and explain kindly. You can reopen it if things change.</p><button type="button" class="pt-btn ghost" data-act="new">Reopen</button></section>`;
    const d = det(s), o = ob(s), t = o.trusted || {}, q = plan(s), miss = callMissing(s), due = callDue(s);
    const admin = /admin/i.test(D.user.role || ""), own = s.verifiedBy && s.verifiedBy === D.user.name;
    const total = q.lines.reduce((a, x) => a + num(x.amount), 0);
    const box = (i, title, summary, body) => { const st = F[i].done ? "done" : i === cur ? "now" : "next";
      return `<details class="pt-step ${st}" ${i === cur || (F[i].done && openStep === F[i].key) ? "open" : ""} data-step="${F[i].key}"><summary><i>${F[i].done ? "✓" : i + 1}</i><span><b>${title}</b>${summary ? `<small>${summary}</small>` : ""}</span></summary><div class="pt-step-body">${body}</div></details>`; };
    const STEPS = [
      box(0, "Take it", s.assigned ? `${esc(s.assigned)}${s.takenAt ? " · " + fmtDay(s.takenAt) : ""}` : "Nobody yet",
        `<label class="pt-field">Looked after by<select data-assign><option value="">Nobody yet</option>${D.team.map(m => `<option ${s.assigned === m ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></label>
         <p class="pt-sub">The person who takes it makes the first call and usually does the visit.</p>`),
      box(1, "First call", F[1].done ? `Called ${fmtDay(s.called)} · all details in` : due ? `<span class="pt-due ${due.late ? "late" : ""}">${due.text}</span>` : miss.length ? `Missing: ${miss.join(", ")}` : "",
        `<p class="pt-sub">Call ${esc(s.contact || "them")} on <a href="${/@/.test(s.reach || "") ? "mailto:" : "tel:"}${esc(String(s.reach || "").replace(/\s/g, ""))}">${esc(s.reach || "")}</a>. Ask for what the short form didn't.</p>
         <label class="pt-field">Title for the project <input data-d="title" value="${esc(d.title || "")}" placeholder="e.g. Sports day at the Paranthan girls' home"></label>
         <label class="pt-field">The story: the need and the plan <textarea data-d="story" rows="4" placeholder="Who the children are, what they need, what the day will be">${esc(d.story || "")}</textarea></label>
         <label class="pt-field">Organisation <small>(optional)</small><input data-d="org" value="${esc(d.org || "")}" placeholder="e.g. a children's home"></label>
         <label class="pt-field">Exact place of the day <small>(private, team only)</small><input data-d="place" value="${esc(d.place || "")}" placeholder="Home, school or hall, and the address"></label>
         <div class="pt-ob-who"><span>Who sends feedback for them?</span>
           <label><input type="radio" name="ob-contact" value="self" ${o.contact === "self" ? "checked" : ""}> They use a phone themselves</label>
           <label><input type="radio" name="ob-contact" value="trusted" ${o.contact === "trusted" ? "checked" : ""}> A trusted contact (family or someone close)</label>
           ${o.contact === "trusted" ? `<div class="pt-ob-trusted">
             <input data-tr="name" placeholder="Name" value="${esc(t.name || "")}" aria-label="Trusted contact name">
             <input data-tr="relation" placeholder="Relation (e.g. son, niece)" value="${esc(t.relation || "")}" aria-label="Relation">
             <input data-tr="phone" placeholder="Phone" inputmode="tel" value="${esc(t.phone || "")}" aria-label="Trusted contact phone"></div>` : ""}
         </div>
         <div class="pt-row2"><label class="pt-field">Called on<input type="date" data-called value="${esc((s.called || NOW.toISOString()).slice(0, 10))}"></label>
           <button type="button" class="pt-btn" data-save-call>${s.called ? "Save changes" : "Save the call"}</button></div>
         ${miss.length ? `<p class="pt-miss-line">Still missing: ${miss.join(" · ")}</p>` : ""}`),
      box(2, "Visit and verify", after(s.status, "verified") ? `Verified by ${esc(s.verifiedBy || s.assigned || "the team")}${s.verifiedAt ? " · " + fmtDay(s.verifiedAt) : ""}` : [s.status === "visit" && s.visit && `Visit on ${fmtDay(s.visit)}`, chById(s.champion) && `Champion: ${esc(chById(s.champion).name)}`].filter(Boolean).join(" · "),
        `${champPick(s)}` + (s.status === "new"
          ? `<div class="pt-visit"><label class="pt-field">Visit date<input type="date" data-visit value="${esc(s.visit || "2026-10-20")}"></label><button type="button" class="pt-btn" data-act="visit">Plan the visit</button></div>
             ${!F[1].done ? `<p class="pt-sub">Best after the first call, so you know where you are going.</p>` : ""}`
          : after(s.status, "verified") ? `<p class="pt-sub">The visit checklist was completed${o.contact === "trusted" && t.name ? `, with ${esc(t.name)} as trusted contact` : ""}.</p>`
          : `${onboardHTML(s, true)}
             <label class="pt-check"><input type="checkbox" data-evseen ${evidenceOk(s) ? "checked" : ""} ${(s.files || []).length ? "disabled" : ""}><span>${(s.files || []).length ? "Evidence received with the request" : "Evidence seen at the visit (add a photo to Notes if you can)"}</span></label>
             <button type="button" class="pt-btn" data-act="verified" ${onboardDone(s) && evidenceOk(s) && F[1].done ? "" : "disabled"}>Visited · the need is real</button>
             ${onboardDone(s) && evidenceOk(s) && F[1].done ? "" : `<p class="pt-sub">Needs: ${[!F[1].done && "the first call details", !onboardDone(s) && "the visit checklist", !evidenceOk(s) && "evidence"].filter(Boolean).join(", ")}.</p>`}`)),
      box(3, "Approve", after(s.status, "approved") ? `Approved by ${esc(s.approvedBy || "")}${s.approvedAt ? " · " + fmtDay(s.approvedAt) : ""}${s.approvedOverride ? " (also the visitor)" : ""}` : "",
        !after(s.status, "verified") ? `<p class="pt-sub">After the visit. Only an admin approves, and not the person who visited.</p>`
          : after(s.status, "approved") ? `<p class="pt-sub">Approved. Next: the budget and what the organisers hope for.</p>`
          : !admin ? `<p class="pt-sub">Waiting for an admin to approve.</p>`
          : own ? `<p class="pt-sub">You verified this visit, so another admin should approve it.</p>
                   <label class="pt-check"><input type="checkbox" data-override><span>I did both (early weeks). Approve anyway; this is noted.</span></label>
                   <button type="button" class="pt-btn" data-approve disabled>Approve</button>`
          : `<p class="pt-sub">Verified by ${esc(s.verifiedBy || s.assigned || "the team")}. Read the notes and the visit feedback, then approve.</p><button type="button" class="pt-btn" data-approve>Approve</button>`),
      box(4, "Budget and expectations", F[4].done ? `${rs(total)} · ${q.expect.filter(Boolean).length} expectation${q.expect.filter(Boolean).length === 1 ? "" : "s"}` : "",
        `<p class="pt-sub">Estimated costs, line by line. They show on the website as estimates until the day.</p>
         <ul class="pt-lines">${q.lines.map((x, k) => `<li><input data-li="${k}" data-f="item" value="${esc(x.item)}" placeholder="e.g. Van hire" aria-label="Item"><span class="pt-cur">Rs</span><input data-li="${k}" data-f="amount" value="${esc(x.amount)}" inputmode="decimal" placeholder="0" aria-label="Amount"><button type="button" data-rm="${k}" aria-label="Remove">✕</button></li>`).join("")}</ul>
         <div class="pt-row2"><button type="button" class="pt-btn ghost" data-addline>+ Add a line</button><p class="pt-total">Total <b>${rs(total)}</b></p></div>
         <p class="pt-field-h">What the organisers hope for <small>(ticked off after the day)</small></p>
         ${[0, 1, 2].map(k => `<input class="pt-exp" data-ex="${k}" value="${esc(q.expect[k] || "")}" placeholder="${["e.g. Every child plays at least one game", "e.g. A hot lunch for everyone", "e.g. Each family takes home a photo"][k]}">`).join("")}
         <button type="button" class="pt-btn" data-save-plan>Save budget and expectations</button>`),
      box(5, "Create the Initiated project", s.status === "project" ? "On the website as an Initiated project" : "",
        s.status === "project" ? `<p class="pt-sub">Done. <a href="/projects/${esc(s.project || "")}" target="_blank" rel="noopener">Open the project page →</a></p>`
          : `<div class="pt-preview"><p class="pt-preview-h">On the website it will show</p>
              <b>${esc((s.profile && s.profile.title) || d.title || s.title)}</b><small>Initiated · ${esc([s.village, s.city].filter(Boolean).join(", ") || s.location)} · Budget ${rs(total)}</small>
              <ol><li>Requested by ${esc(s.contact || "")}${d.org ? ", " + esc(d.org) : ""}</li><li>Verified by ${esc(s.verifiedBy || "…")}</li><li>Approved by ${esc(s.approvedBy || "…")}</li></ol></div>
             <button type="button" class="pt-btn" data-act="project" ${after(s.status, "approved") && F[4].done ? "" : "disabled"}>Create the Initiated project</button>
             ${after(s.status, "approved") && F[4].done ? "" : `<p class="pt-sub">Needs approval and a budget with expectations first.</p>`}`)
    ];
    return `<section class="pt-card pt-flow"><h2>From request to Initiated <span class="pt-count">${F.filter(x => x.done).length}/6</span></h2>${STEPS.join("")}
      <button type="button" class="pt-btn ghost danger pt-decline" data-act="declined">Not suitable</button></section>`;
  }
  let openStep = "";
  function wireFlow(s) {
    app.querySelectorAll(".pt-step").forEach(dd => dd.addEventListener("toggle", () => { if (dd.open) openStep = dd.dataset.step; }));
    const callBtn = app.querySelector("[data-save-call]");
    if (callBtn) callBtn.onclick = () => {
      const d = { ...det(s) }; app.querySelectorAll("[data-d]").forEach(i => d[i.dataset.d] = i.value.trim());
      const o = { ...ob(s), trusted: { ...(ob(s).trusted || {}) } };
      app.querySelectorAll("[data-tr]").forEach(i => o.trusted[i.dataset.tr] = i.value.trim());
      const was = !!s.called; openStep = "call";
      save(s, { details: d, onboard: o, called: app.querySelector("[data-called]").value }, was ? "" : `First call done. ${callMissing({ ...s, details: d, onboard: o }).length ? "Some details still missing." : "All details in."}`, "Call saved");
    };
    app.querySelectorAll('input[name="ob-contact"]').forEach(r => r.onchange = () => { ob(s).contact = r.value; openStep = "call"; render(); });
    const ev = app.querySelector("[data-evseen]");
    if (ev) ev.onchange = () => save(s, { details: { ...det(s), evidenceSeen: ev.checked } });
    const ov = app.querySelector("[data-override]"), ap = app.querySelector("[data-approve]");
    if (ov) ov.onchange = () => { ap.disabled = !ov.checked; };
    if (ap) ap.onclick = () => save(s, LIVE ? { status: "approved", override: !!(ov && ov.checked) } : { status: "approved", approvedBy: D.user.name, approvedAt: NOW.toISOString(), approvedOverride: !!(ov && ov.checked) },
      `Approved${ov && ov.checked ? " (also did the visit; early-weeks override)" : ""}.`, "Approved");
    const q = plan(s), readPlan = () => {
      app.querySelectorAll("[data-li]").forEach(i => { q.lines[+i.dataset.li][i.dataset.f] = i.value.trim(); });
      q.expect = [...app.querySelectorAll("[data-ex]")].map(i => i.value.trim());
    };
    const add = app.querySelector("[data-addline]"); if (add) add.onclick = () => { readPlan(); q.lines.push({ item: "", amount: "" }); openStep = "budget"; render(); const ins = app.querySelectorAll("[data-li][data-f=item]"); if (ins.length) ins[ins.length - 1].focus(); };
    app.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { readPlan(); q.lines.splice(+b.dataset.rm, 1); openStep = "budget"; render(); });
    app.querySelectorAll("[data-li][data-f=amount]").forEach(i => i.oninput = () => { readPlan(); const t = app.querySelector(".pt-total b"); if (t) t.textContent = rs(q.lines.reduce((a, x) => a + num(x.amount), 0)); });
    const sp = app.querySelector("[data-save-plan]"); if (sp) sp.onclick = () => { readPlan(); q.lines = q.lines.filter(x => x.item || x.amount); openStep = "budget"; save(s, { plan: q }, "Budget and expectations saved.", "Saved"); };
  }

  function actionsHTML(s) {
    const b = (act, label, cls = "") => `<button type="button" class="pt-btn ${cls}" data-act="${act}">${label}</button>`;
    if (s.status === "new") return `<div class="pt-visit"><label class="pt-field">Visit date<input type="date" data-visit value="2026-10-20"></label>${b("visit", "Plan a visit")}</div>${b("declined", "Not suitable", "ghost danger")}`;
    if (s.status === "visit") { const ok = onboardDone(s); return `${onboardHTML(s)}<button type="button" class="pt-btn" data-act="verified" ${ok ? "" : "disabled"}>Visited · the need is real</button>${ok ? "" : `<p class="pt-sub">Finish the visit checklist first.</p>`}${b("declined", "Not suitable", "ghost danger")}`; }
    if (s.status === "verified") return `${b("project", "Turn into a project")}<p class="pt-sub">Creates an Initiated project with these details. You add the picture, story and estimated costs next.</p>${b("declined", "Not suitable", "ghost danger")}`;
    if (s.status === "project") return `<p class="pt-sub">This suggestion is now an Initiated project. The project editor is designed next.</p>`;
    return `<p class="pt-sub">Marked not suitable. A kind reply is sent to the person who suggested it.</p>${b("new", "Reopen", "ghost")}`;
  }
  // Visit checklist: before a suggestion can be verified, the visitor must show the requester how everything works
  // and the requester sends a practice feedback message. If they do not use a phone, a trusted contact
  // (family member or someone close) is connected with us instead.
  const OB = [
    ["explained", "Explained the three stages: Initiated, Activated, Impact"],
    ["showed", "Showed how to give feedback and report a concern"],
    ["safety", "Explained: we never ask for money, gifts or favours"]
  ];
  const ob = s => { if (!s.onboard) s.onboard = {}; if (!s.onboard.contact) s.onboard.contact = "self"; return s.onboard; };
  const onboardDone = s => { const o = ob(s); return OB.every(([k]) => o[k]) && o.test && (o.contact === "self" || (o.trusted && o.trusted.name && o.trusted.phone)); };
  function onboardHTML(s, noWho) {
    const o = ob(s), t = o.trusted || {};
    return `<div class="pt-ob">
      <p class="pt-ob-h">Visit checklist <span>${OB.filter(([k]) => o[k]).length + (o.test ? 1 : 0)}/4</span></p>
      ${OB.map(([k, l]) => `<label class="pt-check"><input type="checkbox" data-ob="${k}" ${o[k] ? "checked" : ""}><span>${l}</span></label>`).join("")}
      <div class="pt-ob-who" ${noWho ? "hidden" : ""}><span>Who sends feedback for them?</span>
        <label><input type="radio" name="ob-contact" value="self" ${o.contact === "self" ? "checked" : ""}> They use a phone themselves</label>
        <label><input type="radio" name="ob-contact" value="trusted" ${o.contact === "trusted" ? "checked" : ""}> A trusted contact (family or someone close)</label>
        ${o.contact === "trusted" ? `<div class="pt-ob-trusted">
          <input data-tr="name" placeholder="Name" value="${esc(t.name || "")}" aria-label="Trusted contact name">
          <input data-tr="relation" placeholder="Relation (e.g. son, niece)" value="${esc(t.relation || "")}" aria-label="Relation">
          <input data-tr="phone" placeholder="Phone" inputmode="tel" value="${esc(t.phone || "")}" aria-label="Trusted contact phone"></div>` : ""}
      </div>
      <div class="pt-ob-test ${o.test ? "ok" : ""}">${o.test
        ? `<b>✓ Practice message received</b><span>${esc(o.contact === "trusted" && t.name ? t.name : "They")} sent a test through the feedback form, so they know how it works.</span>`
        : `<b>Practice message</b><span>Help them open the practice form on their phone and press Send. It shows here when it arrives.</span>
           <code>/feedback?ref=${esc(s.id)}&amp;practice=1</code><button type="button" class="pt-btn ghost" data-ob-test>Practice message arrived (demo)</button>`}</div>
    </div>`;
  }
  // Live mode: every change is saved through the portal API; the saved suggestion comes back and replaces the local one.
  // Champions: trusted local volunteers who call or visit a request (SURESH, 10 Nov 2026).
  const chById = id => C.list.find(c => c.id === id);
  function champPick(s) {
    const cur = chById(s.champion), active = C.list.filter(c => c.active || c.id === s.champion);
    if (!active.length) return `<p class="pt-sub">No Champions yet. <a href="#/champions">Add the volunteers who visit</a>, then pick one here.</p>`;
    const where = [s.city, s.location, s.village].filter(Boolean).join(" ").toLowerCase(), near = c => where.includes(c.district.toLowerCase()) ? 0 : 1;
    const opts = [...active].sort((a, b) => near(a) - near(b) || a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
    return `<label class="pt-field">Champion who visits<select data-champ><option value="">Not chosen yet</option>${opts.map(c => `<option value="${c.id}" ${c.id === s.champion ? "selected" : ""}>${esc(c.name)} · ${esc(c.district)}${c.active ? "" : " (paused)"}</option>`).join("")}</select></label>
      ${cur ? `<p class="pt-sub">Call ${esc(cur.name.split(" ")[0])} on <a href="tel:${esc(cur.phone.replace(/\s/g, ""))}">${esc(cur.phone)}</a>. The vouching page shows their first name and district only.</p>` : ""}`;
  }
  function champions() {
    const ds = ["All", ...new Set(C.list.map(c => c.district))];
    const list = C.list.filter(c => chDistrict === "All" || c.district === chDistrict);
    const form = (c = {}) => `<form class="pt-card pt-champ-form" data-chform="${c.id || ""}">
        <h2>${c.id ? "Edit Champion" : "Add a Champion"}</h2>
        <div class="pt-row2"><label class="pt-field">Name<input name="name" required maxlength="80" value="${esc(c.name || "")}"></label>
          <label class="pt-field">Phone<input name="phone" required inputmode="tel" maxlength="40" value="${esc(c.phone || "")}"></label></div>
        <div class="pt-row2"><label class="pt-field">District<select name="district" required><option value="">Choose</option>${C.districts.map(d => `<option ${c.district === d ? "selected" : ""}>${d}</option>`).join("")}</select></label>
          <label class="pt-field">Email (optional)<input name="email" type="email" maxlength="120" value="${esc(c.email || "")}"></label></div>
        <label class="pt-field">Villages or towns they can reach<input name="areas" maxlength="300" placeholder="Pussellawa, Gampola, Nawalapitiya" value="${esc(c.areas || "")}"></label>
        <label class="pt-field">Note for the team<textarea name="note" rows="2" maxlength="500">${esc(c.note || "")}</textarea></label>
        <div class="pt-actions-row"><button class="pt-btn">${c.id ? "Save changes" : "Add Champion"}</button>${c.id ? `<button type="button" class="pt-btn ghost" data-chcancel>Cancel</button>` : ""}</div></form>`;
    return `
      <header class="pt-head"><div><p class="pt-kicker">Champions</p><h1>Volunteers who visit</h1>
        <p class="pt-sub">Trusted local people who call or visit a request before it can take gifts. Their phone stays inside the team; the vouching page shows only a first name and district.</p></div></header>
      <section class="pt-stats">
        <div class="pt-stat st1"><b>${C.list.filter(c => c.active).length}</b><span>Active</span></div>
        <div class="pt-stat st2"><b>${new Set(C.list.filter(c => c.active).map(c => c.district)).size}</b><span>Districts</span></div>
        <div class="pt-stat st3"><b>${C.list.reduce((a, c) => a + (c.visits || 0), 0)}</b><span>Requests given</span></div>
      </section>
      ${ds.length > 2 ? `<div class="pt-chips">${ds.map(d => `<button type="button" aria-pressed="${d === chDistrict}" data-chd="${esc(d)}">${esc(d)}</button>`).join("")}</div>` : ""}
      <section class="pt-champs">${list.length ? list.map(c => chEdit === c.id ? form(c) : `
        <article class="pt-card pt-champ ${c.active ? "" : "off"}">
          <div><h3>${esc(c.name)}</h3><p class="pt-sub">${esc(c.district)}${c.areas ? " · " + esc(c.areas) : ""}</p>
            <p class="pt-champ-meta"><a href="tel:${esc(c.phone.replace(/\s/g, ""))}">${esc(c.phone)}</a>${c.email ? ` · ${esc(c.email)}` : ""} · ${c.visits || 0} request${c.visits === 1 ? "" : "s"}${c.active ? "" : " · paused"}</p>
            ${c.note ? `<p class="pt-sub">${esc(c.note)}</p>` : ""}</div>
          <div class="pt-actions-row"><button type="button" class="pt-btn ghost" data-chedit="${c.id}">Edit</button><button type="button" class="pt-btn ghost" data-chact="${c.id}">${c.active ? "Pause" : "Make active"}</button></div>
        </article>`).join("") : `<p class="pt-sub">No Champions${chDistrict === "All" ? " yet" : " in " + esc(chDistrict)}.</p>`}</section>
      ${chEdit ? "" : form()}`;
  }
  // Family circles that chose a project (13 Nov 2026). "Being funded by <name>'s circle" shows on the website only
  // after the team approves the hold here; a hold not approved lapses after 7 days. Approve once the first gift is in.
  let HOLDS = null;
  function circles() {
    if (HOLDS === null) { loadHolds(); return `<header class="pt-head"><div><p class="pt-kicker">Family circles</p><h1>Projects chosen by families</h1></div></header><p class="pt-sub">Loading…</p>`; }
    const when = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
    const waiting = HOLDS.filter(h => !h.approved);
    return `
      <header class="pt-head"><div><p class="pt-kicker">Family circles</p><h1>Projects chosen by families</h1>
        <p class="pt-sub">When a family circle chooses a project, it waits here. Approve it once you know the family (ideally after their first gift). Only then does the website say “Being funded by … circle”, and no other circle can take it. A hold you do not approve lapses after 7 days.</p></div></header>
      <section class="pt-stats">
        <div class="pt-stat st1"><b>${waiting.length}</b><span>Waiting</span></div>
        <div class="pt-stat st2"><b>${HOLDS.length - waiting.length}</b><span>Approved</span></div>
      </section>
      <section class="pt-champs">${HOLDS.length ? HOLDS.map(h => `
        <article class="pt-card pt-champ">
          <div><h3>${esc(h.name)}’s circle <small>${h.approved ? "· approved" + (h.approvedBy ? " by " + esc(h.approvedBy) : "") : "· waiting"}</small></h3>
            <p class="pt-sub">${esc((h.words ? h.words + " " : "") + h.name)} · project <a href="/projects/${esc(h.project)}" target="_blank" rel="noopener">${esc(h.project)}</a></p>
            <p class="pt-champ-meta">Chosen ${when(h.since)}${h.lapses ? ` · lapses ${when(h.lapses)}` : ""} · ${h.gifts} gift${h.gifts === 1 ? "" : "s"} · ${h.members} in the circle · organiser ${esc(h.from || "")} ${h.owner ? `&lt;${esc(h.owner)}&gt;` : ""} · <a href="/m/${esc(h.code)}" target="_blank" rel="noopener">family page</a></p></div>
          <div class="pt-actions-row">${h.approved ? "" : `<button type="button" class="pt-btn" data-hold="approve" data-code="${esc(h.code)}">Approve</button>`}<button type="button" class="pt-btn ghost" data-hold="release" data-code="${esc(h.code)}">Release</button></div>
        </article>`).join("") : `<p class="pt-sub">No family circle has chosen a project yet.</p>`}</section>`;
  }
  async function loadHolds() {
    await null; // let render() finish drawing "Loading" first
    if (!LIVE) { HOLDS = [{ code: "abc234", name: "Amma", words: "In loving memory of", project: "pussellawa-kandy-trip", since: new Date().toISOString(), approved: false, gifts: 1, members: 4, from: "Ravi", owner: "ravi@example.com", lapses: new Date(Date.now() + 7 * 864e5).toISOString() }]; render(); return; }
    try { HOLDS = (await api("/api/circle-team")).holds || []; } catch (e) { HOLDS = []; toast(e.message || "Could not load."); }
    render();
  }
  function wireCircles() {
    app.querySelectorAll("[data-hold]").forEach(b => b.onclick = async () => {
      const action = b.dataset.hold, code = b.dataset.code;
      if (!LIVE) { HOLDS = action === "release" ? HOLDS.filter(h => h.code !== code) : HOLDS.map(h => h.code === code ? { ...h, approved: true } : h); render(); toast((action === "approve" ? "Approved" : "Released") + " (demo)"); return; }
      b.disabled = true;
      try { HOLDS = (await api("/api/circle-team", { method: "POST", body: JSON.stringify({ code, action }) })).holds || []; render(); toast(action === "approve" ? "Approved: the website now shows it" : "Released: other circles can choose it"); }
      catch (e) { b.disabled = false; toast(e.message || "Could not save."); }
    });
  }
  // Volunteers (17 Nov 2026): everyone who joined through Join Raavanaa or the Volunteer form, with their contact
  // details for the team. "On the page" = they ticked "Show me" and the team has not hidden them (/volunteers).
  let VOLS = null;
  function volunteers() {
    if (VOLS === null) { loadVols(); return `<header class="pt-head"><div><p class="pt-kicker">Volunteers</p><h1>Everyone who joined</h1></div></header><p class="pt-sub">Loading…</p>`; }
    const when = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
    const shown = VOLS.filter(v => v.show_public && !v.hidden);
    return `
      <header class="pt-head"><div><p class="pt-kicker">Volunteers</p><h1>Everyone who joined</h1>
        <p class="pt-sub">People who joined through Join Raavanaa (/spark) or the Volunteer form. Reply to each one personally. Those who ticked “Show me” are on the public <a href="/volunteers" target="_blank" rel="noopener">Volunteers page</a> (first name, town and skills only); hide anyone who should not be there.</p></div></header>
      <section class="pt-stats">
        <div class="pt-stat st1"><b>${VOLS.length}</b><span>Joined</span></div>
        <div class="pt-stat st2"><b>${shown.length}</b><span>On the page</span></div>
        <div class="pt-stat st3"><b>${VOLS.filter(v => v.member_email).length}</b><span>Members too</span></div>
      </section>
      <section class="pt-champs">${VOLS.length ? VOLS.map(v => `
        <article class="pt-card pt-champ ${v.hidden ? "off" : ""}">
          <div><h3>${esc(v.name)} <small>${v.show_public ? (v.hidden ? "· hidden from the page" : "· on the page") : "· not listed (did not tick)"}${v.member_email ? " · member" : ""}</small></h3>
            <p class="pt-sub">${esc(v.city || "No town given")} · joined ${when(v.created_at)} from ${v.source === "spark" ? "Join Raavanaa" : v.source === "volunteers" ? "the Volunteers page" : "the Volunteer form"}</p>
            <p class="pt-champ-meta">${esc(v.contact)}${v.phone ? " · " + esc(v.phone) : ""}${v.availability ? " · free " + esc(v.availability) : ""}</p>
            ${(v.skills || []).length ? `<p class="pt-sub">${(v.skills || []).map(esc).join(", ")}</p>` : ""}
            ${v.message ? `<p class="pt-sub">“${esc(v.message)}”</p>` : ""}</div>
          ${v.show_public ? `<div class="pt-actions-row"><button type="button" class="pt-btn ghost" data-vhide="${v.id}" data-on="${v.hidden ? "" : "1"}">${v.hidden ? "Show on the page" : "Hide from the page"}</button></div>` : ""}
        </article>`).join("") : `<p class="pt-sub">Nobody has joined through the website yet.</p>`}</section>`;
  }
  async function loadVols() {
    await null;
    if (!LIVE) { VOLS = [{ id: 1, name: "Priya Sivakumar", contact: "priya@example.com", phone: "", city: "Toronto, Canada", skills: ["Social media", "Photos and video"], source: "spark", member_email: "priya@example.com", show_public: true, hidden: false, created_at: new Date().toISOString(), availability: "", message: "" }]; render(); return; }
    try { VOLS = (await api("/api/volunteers/team")).volunteers || []; } catch (e) { VOLS = []; toast(e.message || "Could not load."); }
    render();
  }
  function wireVolunteers() {
    app.querySelectorAll("[data-vhide]").forEach(b => b.onclick = async () => {
      const id = Number(b.dataset.vhide), hidden = !!b.dataset.on;
      if (!LIVE) { VOLS = VOLS.map(v => v.id === id ? { ...v, hidden } : v); render(); toast((hidden ? "Hidden" : "Shown") + " (demo)"); return; }
      b.disabled = true;
      try { VOLS = (await api("/api/volunteers/team", { method: "PATCH", body: JSON.stringify({ id, hidden }) })).volunteers || []; render(); toast(hidden ? "Hidden from the Volunteers page" : "Back on the Volunteers page"); }
      catch (e) { b.disabled = false; toast(e.message || "Could not save."); }
    });
  }
  // Community groups (SURESH, 23 Nov 2026): groups that collect in their own WhatsApp circle register at /groups.
  // The team calls the contact, then presses "List it" so the page /g/<name> is public. "Checked by Raavanaa" after
  // the call. The team can also link a raavanaa.org project to the group (only the team, so nobody claims another's
  // project). Contact details here are private.
  let GRPS = null, grpF = "waiting";
  function groups() {
    if (GRPS === null) { loadGroups(); return `<header class="pt-head"><div><p class="pt-kicker">Groups</p><h1>Groups and organisations</h1></div></header><p class="pt-sub">Loading…</p>`; }
    const when = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
    const n = k => GRPS.filter(g => g.status === k).length;
    const list = GRPS.filter(g => grpF === "all" || g.status === grpF);
    const opts = P.filter(p => !p.sample).map(p => `<option value="${esc(p.slug)}">${esc(p.title)}</option>`).join("");
    const SAY = { waiting: "Waiting for a call", listed: "Live on the website", hidden: "Taken off" };
    return `
      <header class="pt-head"><div><p class="pt-kicker">Groups</p><h1>Groups and organisations</h1>
        <p class="pt-sub">Groups (WhatsApp circles, past pupils, villages) and registered organisations create a profile at <a href="/groups" target="_blank" rel="noopener">/groups</a>. Call the contact, then press <b>List it</b> so their page goes live. Tick <b>Checked by Raavanaa</b> once you have spoken to them. For an organisation, press <b>Verified</b> only after you have seen its registration certificate (never put the certificate on the site). Raavanaa never holds their money.</p></div></header>
      <section class="pt-stats">
        <div class="pt-stat st1"><b>${n("waiting")}</b><span>Waiting</span></div>
        <div class="pt-stat st2"><b>${n("listed")}</b><span>Live</span></div>
        <div class="pt-stat st3"><b>${GRPS.reduce((a, g) => a + (g.followers || 0), 0)}</b><span>Followers</span></div>
      </section>
      <div class="pt-chips">${[["waiting", "Waiting"], ["listed", "Live"], ["hidden", "Taken off"], ["all", "All"]].map(([k, l]) => `<button type="button" aria-pressed="${grpF === k}" data-gf="${k}">${l}</button>`).join("")}</div>
      <section class="pt-champs">${list.length ? list.map(g => `
        <article class="pt-card pt-champ ${g.status === "hidden" ? "off" : ""}">
          <div><h3><a href="/g/${esc(g.slug)}" target="_blank" rel="noopener">${esc(g.name)}</a> <small>· ${g.profile_type === "organisation" ? (g.verified ? "✓ Verified organisation" : "Organisation") : "Group"} · ${esc(g.kind)} · ${SAY[g.status] || g.status}${g.checked ? " · ✓ checked" : ""}${g.levelName ? ` · ★ ${esc(g.levelName)}` : ""}</small></h3>
            ${g.profile_type === "organisation" ? `<p class="pt-champ-meta">Registered with ${esc(g.reg_body)} · No. ${esc(g.reg_number)}${g.website ? ` · <a href="${esc(g.website)}" target="_blank" rel="noopener">${esc(g.website)}</a>` : ""}${g.verified ? ` · verified by ${esc(g.verified_by)}` : " · ask to see the certificate before you verify"}</p>` : ""}
            <p class="pt-sub">${esc(g.places || "No place given")} · ${g.members_count || 0} members · registered ${when(g.created_at)} · ${g.followers || 0} followers · ${g.projects?.length || 0} linked</p>
            <p class="pt-champ-meta">${esc(g.contact_name)} · <a href="https://wa.me/${esc(String(g.contact_phone).replace(/[^\d]/g, ""))}" target="_blank" rel="noopener">${esc(g.contact_phone)}</a> · ${esc(g.owner_email)}</p>
            <p class="pt-sub">“${esc(g.about)}”</p>
            ${g.collect ? `<p class="pt-sub">How they collect: ${esc(g.collect)}</p>` : ""}
            <p class="pt-champ-meta">Ladder: ${g.done || 0} finished project${g.done === 1 ? "" : "s"} with an Impact page · organiser agreement ${g.agreed ? "signed" : "not yet signed"}. Associate = agreement + 1 finished; Trusted Associate = agreement + 3.</p>
            ${(g.projects || []).filter(x => x.raavanaa_slug).map(x => `<p class="pt-sub">${x.role === "partner" ? "Together with" : "Runs"}: ${esc(x.title || x.raavanaa_slug)} <button type="button" class="pt-btn ghost" data-gunlink="${g.id}:${x.id}">Unlink</button></p>`).join("")}
            <p class="pt-sub"><label>Link a Raavanaa project: <select data-glink="${g.id}"><option value="">Choose…</option>${opts}</select></label>
              <label><select data-grole="${g.id}"><option value="owner">they run it</option><option value="partner">together with (partner)</option></select></label></p>
            ${(g.projects || []).filter(x => !x.raavanaa_slug).map(x => `<p class="pt-sub">Own project: ${esc(x.title)} · ${esc(x.stage)}${x.theme ? " · " + esc(x.theme) : ""} ${x.on_raavanaa ? `<b>· in the Raavanaa list</b> <button type="button" class="pt-btn ghost" data-gshow="${g.id}:${x.id}:">Take out of the list</button>` : `<button type="button" class="pt-btn ghost" data-gshow="${g.id}:${x.id}:1">Show on Raavanaa</button>`}</p>`).join("")}</div>
          <div class="pt-actions-row">
            ${g.status !== "listed" ? `<button type="button" class="pt-btn" data-gst="${g.id}:listed">List it</button>` : ""}
            <button type="button" class="pt-btn ghost" data-gchk="${g.id}" data-on="${g.checked ? "" : "1"}">${g.checked ? "Untick Checked" : "Checked by Raavanaa"}</button>
            <button type="button" class="pt-btn ghost" data-gagr="${g.id}" data-on="${g.agreed ? "" : "1"}">${g.agreed ? "Agreement: untick" : "Organiser agreement signed"}</button>
            ${g.profile_type === "organisation" ? `<button type="button" class="pt-btn ${g.verified ? "ghost" : ""}" data-gver="${g.id}" data-on="${g.verified ? "" : "1"}">${g.verified ? "Remove Verified" : "I saw the certificate: Verified"}</button>` : ""}
            ${g.status !== "hidden" ? `<button type="button" class="pt-btn ghost" data-gst="${g.id}:hidden">Take off</button>` : ""}
            ${g.status === "hidden" ? `<button type="button" class="pt-btn ghost" data-gst="${g.id}:waiting">Back to waiting</button>` : ""}
          </div>
        </article>`).join("") : `<p class="pt-sub">${grpF === "waiting" ? "No group is waiting for a call." : "No groups here yet."}</p>`}</section>`;
  }
  async function loadGroups() {
    await null;
    if (!LIVE) { GRPS = [{ id: 1, slug: "jaffna-friends-circle", name: "Jaffna Friends Circle", kind: "WhatsApp circle", about: "Forty friends from Jaffna who give a little every month for school days.", places: "Toronto, London, Jaffna", members_count: 40, collect: "Each of us puts 20 dollars a month into the circle.", contact_name: "Ravi", contact_phone: "+1 416 555 0100", owner_email: "ravi@example.com", status: "waiting", checked: false, followers: 0, projects: [], created_at: new Date().toISOString(), profile_type: "group" },
      { id: 2, slug: "vanni-hope-foundation", name: "Vanni Hope Foundation", kind: "Charity or NGO", about: "A registered charity that runs after-school classes and school days in Mullaitivu and Kilinochchi.", places: "Mullaitivu, Kilinochchi, London", members_count: 25, collect: "", contact_name: "Nila", contact_phone: "+94 77 123 0000", owner_email: "nila@example.com", status: "waiting", checked: false, followers: 0, projects: [], created_at: new Date().toISOString(), profile_type: "organisation", reg_body: "NGO Secretariat", reg_number: "FL 12345", website: "https://vannihope.org/", verified: false }]; render(); return; }
    try { GRPS = (await api("/api/groups/team")).groups || []; } catch (e) { GRPS = []; toast(e.message || "Could not load."); }
    render();
  }
  function wireGroups() {
    const save = async (body, msg) => {
      if (!LIVE) { const g = GRPS.find(x => x.id === body.id); if (body.status) g.status = body.status; if ("checked" in body) g.checked = body.checked; if ("verified" in body) g.verified = body.verified; if (body.link) g.projects.push({ id: Date.now(), raavanaa_slug: body.link, title: body.title }); if (body.unlink) g.projects = g.projects.filter(x => x.id !== body.unlink); render(); toast(msg + " (demo)"); return; }
      try { GRPS = (await api("/api/groups/team", { method: "PATCH", body: JSON.stringify(body) })).groups || []; render(); toast(msg); }
      catch (e) { toast(e.message || "Could not save."); }
    };
    app.querySelectorAll("[data-gf]").forEach(b => b.onclick = () => { grpF = b.dataset.gf; render(); });
    app.querySelectorAll("[data-gst]").forEach(b => b.onclick = () => { const [id, status] = b.dataset.gst.split(":"); save({ id: +id, status }, status === "listed" ? "Listed: the page is live" : status === "hidden" ? "Taken off the website" : "Back to waiting"); });
    app.querySelectorAll("[data-gver]").forEach(b => b.onclick = () => save({ id: +b.dataset.gver, verified: !!b.dataset.on }, b.dataset.on ? "Verified organisation" : "Verified badge removed"));
    app.querySelectorAll("[data-gchk]").forEach(b => b.onclick = () => save({ id: +b.dataset.gchk, checked: !!b.dataset.on }, b.dataset.on ? "Marked Checked by Raavanaa" : "Checked tick removed"));
    app.querySelectorAll("[data-glink]").forEach(s => s.onchange = () => { if (!s.value) return; const p = P.find(x => x.slug === s.value), r = app.querySelector(`[data-grole="${s.dataset.glink}"]`), role = r ? r.value : "owner";
      save({ id: +s.dataset.glink, link: s.value, role, title: p ? p.title : s.value, stage: ["Initiated", "Activated", "Impact"][stageNum(p || {}) - 1] || "Initiated" }, role === "partner" ? "Linked as a partner (together with)" : "Linked: they run this project"); });
    app.querySelectorAll("[data-gagr]").forEach(b => b.onclick = () => save({ id: +b.dataset.gagr, agreed: !!b.dataset.on }, b.dataset.on ? "Organiser agreement marked signed" : "Agreement tick removed"));
    app.querySelectorAll("[data-gshow]").forEach(b => b.onclick = () => { const [id, pid, on] = b.dataset.gshow.split(":"); save({ id: +id, show: { id: +pid, on: !!on } }, on ? "Shown in the Raavanaa project list" : "Taken out of the Raavanaa list"); });
    app.querySelectorAll("[data-gunlink]").forEach(b => b.onclick = () => { const [id, pid] = b.dataset.gunlink.split(":"); save({ id: +id, unlink: +pid }, "Unlinked"); });
  }
  // Villages & news (SURESH 30 Nov 2026): RaavanaaPost village pages. The team lists a village, adds the links around it
  // (school, old students, temples, churches, associations), checks links people suggest, adds trusted local reporters,
  // and approves the news they send. Nothing is public until it is listed, shown or approved here.
  let VILS = null, vilOpen = "";
  const VKINDS = { school: "School", "old-students": "Old students", preschool: "Pre-school", temple: "Temple", church: "Church", mosque: "Mosque", association: "Association", sports: "Sports club", person: "Person from here", business: "Business", website: "Website", news: "Local news", government: "Government office", other: "Other" };
  const vKindOpts = (sel = "") => Object.entries(VKINDS).map(([k, l]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${l}</option>`).join("");
  // ----- Organisations (Inaippu): load the research list, answer claims and correct/remove requests -----
  let ORGS = null, ORGLOAD = "";
  async function loadOrgs() { try { ORGS = await api("/api/inaippu/team"); } catch (e) { ORGS = { error: e.message || "Could not load." }; } render(); }
  function orgs() {
    if (ORGS === null) { loadOrgs(); return `<header class="pt-head"><div><p class="pt-kicker">Inaippu</p><h1>Organisations</h1></div></header><p class="pt-sub">Loading…</p>`; }
    if (ORGS.error) return `<header class="pt-head"><div><p class="pt-kicker">Inaippu</p><h1>Organisations</h1></div></header><p class="pt-sub">${esc(ORGS.error)}</p>`;
    const T = ORGS.totals || {}, when = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
    const claims = ORGS.claims || [], rem = ORGS.removals || [];
    const cl = claims.length ? claims.map(c => `<tr><td><b>${esc(c.org_name)}</b><br><small>${esc(c.country)}</small></td><td>${esc(c.name || "")} ${c.role ? "(" + esc(c.role) + ")" : ""}<br><small>${esc(c.email)}</small></td><td><small>Office: ${esc(c.office_email || "none on record")}</small></td><td>${c.status === "waiting" ? `<button class="pt-btn" data-oc="${c.id}" data-ok="1">Approve</button> <button class="pt-btn ghost" data-oc="${c.id}" data-ok="0">Refuse</button>` : esc(c.status)}</td></tr>`).join("") : `<tr><td colspan="4">No claims yet.</td></tr>`;
    const rm = rem.length ? rem.map(r => `<tr><td><b>${esc(r.org_name)}</b><br><small>${when(r.created_at)}</small></td><td>${r.request === "remove" ? "Remove" : "Correct"}: ${esc(r.details)}</td><td><small>${esc(r.contact)}</small></td><td>${r.status === "waiting" ? `<button class="pt-btn" data-orm="${r.id}" data-st="done">Done</button> <button class="pt-btn ghost" data-orm="${r.id}" data-st="refused">Refuse</button>` : esc(r.status)}</td></tr>`).join("") : `<tr><td colspan="4">No requests yet.</td></tr>`;
    return `<header class="pt-head"><div><p class="pt-kicker">Inaippu · draft preview only</p><h1>Organisations</h1></div></header>
      <p class="pt-sub">${T.listed || 0} listed · ${T.held || 0} held back (team only) · ${T.removed || 0} removed. Loading the list again only updates details: it never undoes a claim, a hold or a removal.</p>
      <section class="pt-card"><h2>Load the research list</h2><p class="pt-sub">Choose <code>orgs.json</code> from the private research folder (org-directory/data). Private notes stay in the database and never show on a public page.</p>
        <input type="file" accept=".json,application/json" data-ofile> <span class="pt-sub" data-oprog>${esc(ORGLOAD)}</span></section>
      <section class="pt-card"><h2>Requests to manage a page</h2><div class="pt-table"><table><tbody>${cl}</tbody></table></div></section>
      <section class="pt-card"><h2>Correct or remove requests</h2><div class="pt-table"><table><tbody>${rm}</tbody></table></div></section>`;
  }
  function wireOrgs() {
    const f = app.querySelector("[data-ofile]"), prog = app.querySelector("[data-oprog]");
    if (f) f.onchange = async () => {
      try {
        const d = JSON.parse(await f.files[0].text()), rows = d.rows || [], held = d.held || [], n = { added: 0, updated: 0, skipped: 0 };
        const parts = []; for (let i = 0; i < rows.length; i += 100) parts.push({ rows: rows.slice(i, i + 100) }); for (let i = 0; i < held.length; i += 100) parts.push({ held: held.slice(i, i + 100) });
        f.disabled = true;
        for (let i = 0; i < parts.length; i++) { prog.textContent = `Loading part ${i + 1} of ${parts.length}…`; const r = await api("/api/inaippu/team", { method: "POST", body: JSON.stringify({ action: "import", ...parts[i] }) }); n.added += r.added; n.updated += r.updated; n.skipped += r.skipped; }
        ORGLOAD = `Done: ${n.added} added, ${n.updated} updated${n.skipped ? ", " + n.skipped + " skipped" : ""}.`; toast(ORGLOAD); ORGS = null; render();
      } catch (e) { prog.textContent = e.message || "Could not read that file."; f.disabled = false; }
    };
    const act = async body => { try { ORGS = await api("/api/inaippu/team", { method: "POST", body: JSON.stringify(body) }); toast("Saved"); render(); } catch (e) { toast(e.message || "Could not save"); } };
    app.querySelectorAll("[data-oc]").forEach(b => b.onclick = () => act({ action: "claim", id: +b.dataset.oc, approve: b.dataset.ok === "1" }));
    app.querySelectorAll("[data-orm]").forEach(b => b.onclick = () => act({ action: "removal", id: +b.dataset.orm, status: b.dataset.st }));
  }

  function villages() {
    if (VILS === null) { loadVillages(); return `<header class="pt-head"><div><p class="pt-kicker">RaavanaaPost</p><h1>Villages & news</h1></div></header><p class="pt-sub">Loading…</p>`; }
    const when = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
    const vname = id => (VILS.villages.find(v => v.id === id) || {}).name || "?";
    const waitNews = VILS.news.filter(n => n.status === "received");
    const waitLinks = VILS.villages.flatMap(v => v.links.filter(l => l.status === "suggested").map(l => ({ ...l, village: v.name })));
    const SAY = { waiting: "Not public yet", listed: "Live", hidden: "Taken off" };
    return `
      <header class="pt-head"><div><p class="pt-kicker">RaavanaaPost</p><h1>Villages & news</h1>
        <p class="pt-sub">Each village gets a page with its school, old students, temples, churches, associations and local news. People follow a village by signing in. Trusted local reporters send news; it shows only after you press <b>Approve</b>. Nothing here is public until you press <b>List it</b>.</p></div></header>
      <section class="pt-stats">
        <div class="pt-stat st1"><b>${VILS.villages.filter(v => v.status === "listed").length} / ${VILS.villages.length}</b><span>Villages live</span></div>
        <div class="pt-stat st2"><b>${VILS.villages.reduce((a, v) => a + (v.followers || 0), 0)}</b><span>Followers</span></div>
        <div class="pt-stat st3"><b>${waitNews.length + waitLinks.length}</b><span>Waiting for you</span></div>
      </section>
      ${waitNews.length ? `<h2>News waiting</h2><section class="pt-champs">${waitNews.map(n => `
        <article class="pt-card pt-champ"><div><h3>${esc(n.title)} <small>· ${esc(vname(n.village_id))} · from ${esc(n.by)} · ${when(n.created_at)}</small></h3>
          <p class="pt-sub" style="white-space:pre-line">${esc(n.body)}</p></div>
          <div class="pt-actions-row"><button type="button" class="pt-btn" data-vnews="${n.id}:approved">Approve: put it on the page</button><button type="button" class="pt-btn ghost" data-vnews="${n.id}:hidden">Don't use</button></div></article>`).join("")}</section>` : ""}
      ${waitLinks.length ? `<h2>Links people suggested</h2><section class="pt-champs">${waitLinks.map(l => `
        <article class="pt-card pt-champ"><div><h3>${esc(l.name)} <small>· ${esc(VKINDS[l.kind] || "Other")} · ${esc(l.village)}</small></h3>
          <p class="pt-champ-meta">${l.url ? `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.url)}</a>` : "No link given"}${l.note ? ` · ${esc(l.note)}` : ""} · from ${esc(l.added_by)}</p>${l.robot ? `<p class="pt-champ-meta"><b>${l.robot_ok === false ? "Robot: problem" : "Robot: checked"}</b> · ${esc(l.robot)}</p>` : ""}${l.own_page ? `<p class="pt-champ-meta">The person's own page. They ticked consent. Show the name and link only.</p>` : ""}</div>
          <div class="pt-actions-row"><button type="button" class="pt-btn" data-vlink="${l.id}:shown">Show on the page</button><button type="button" class="pt-btn ghost" data-vlink="${l.id}:hidden">Don't use</button></div></article>`).join("")}</section>` : ""}
      <h2>Villages</h2>
      <section class="pt-champs">${VILS.villages.map(v => `
        <article class="pt-card pt-champ ${v.status === "hidden" ? "off" : ""}">
          <div><h3>${esc(v.name)}${v.name_ta ? ` · ${esc(v.name_ta)}` : ""} <small>· ${esc([v.province, v.district, v.division].filter(Boolean).join(" › "))} · ${SAY[v.status] || v.status} · ${v.followers || 0} followers</small></h3>
            ${v.other_names ? `<p class="pt-champ-meta">Also spelled: ${esc(v.other_names)}</p>` : ""}
            <p class="pt-sub">${esc(v.about)}</p>
            <ul class="pt-sub">${v.links.filter(l => l.status === "shown").map(l => `<li><b>${esc(VKINDS[l.kind] || "Other")}:</b> ${l.url ? `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)}</a>` : esc(l.name)}${l.note ? ` <small>(${esc(l.note)})</small>` : ""} ${l.site ? `<a class="pt-btn" href="/o/${esc(l.site.key)}" target="_blank" rel="noopener">Their site (${l.site.status === "public" ? "public" : l.site.status === "hidden" ? "not used" : "private"})</a>${l.site.status !== "public" ? ` <button type="button" class="pt-btn" data-vsite="${esc(l.site.key)}:approve">Approve site</button>` : ` <button type="button" class="pt-btn ghost" data-vsite="${esc(l.site.key)}:private">Make private</button>`}` : `<button type="button" class="pt-btn ghost" data-vmake="${l.id}">Make their site</button>`} <button type="button" class="pt-btn ghost" data-vlink="${l.id}:area">Take off (keep in area study)</button></li>`).join("") || "<li>No links yet.</li>"}</ul>
            ${v.links.some(l => l.status === "area") ? `<details><summary class="pt-sub"><b>Area study, team only (${v.links.filter(l => l.status === "area").length})</b>: everything found around ${esc(v.name)}, for understanding the area and visits. Only Tamil places go on the public page.</summary>
            <ul class="pt-sub">${v.links.filter(l => l.status === "area").map(l => `<li><b>${esc(VKINDS[l.kind] || "Other")}:</b> ${l.url ? `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)}</a>` : esc(l.name)}${l.tamil === true ? " <small>(Tamil)</small>" : l.tamil === false ? " <small>(not Tamil)</small>" : " <small>(Tamil? your call)</small>"}${l.note ? ` <small>${esc(l.note)}</small>` : ""} <button type="button" class="pt-btn ghost" data-vlink="${l.id}:shown">Show on the page</button></li>`).join("")}</ul></details>` : ""}
            <p class="pt-sub">${VILS.news.filter(n => n.village_id === v.id && n.status === "approved").length} news items live · reporters: ${esc(VILS.reporters.filter(r => r.active && r.village_ids.includes(v.id)).map(r => r.name || r.email).join(", ") || "none yet")}</p>
            ${vilOpen === "link" + v.id ? `<form class="pt-pfs" data-vaddlink="${v.id}">
              <label class="pt-pf"><span>What kind</span><select name="kind">${vKindOpts()}</select></label>
              <label class="pt-pf"><span>Name *</span><input name="name" maxlength="120" required placeholder="e.g. Kannaki Vidyalayam Old Students (Toronto)"></label>
              <label class="pt-pf"><span>Public link (Facebook page, website, news)</span><input name="url" maxlength="300" placeholder="https://"></label>
              <label class="pt-pf"><span>Short note</span><input name="note" maxlength="300"></label>
              <p><button class="pt-btn">Add the link</button> <button type="button" class="pt-btn ghost" data-vopen="">Cancel</button></p></form>` : ""}
            ${vilOpen === "news" + v.id ? `<form class="pt-pfs" data-vwrite="${v.id}">
              <label class="pt-pf"><span>Title *</span><input name="title" maxlength="140" required></label>
              <label class="pt-pf"><span>The news</span><textarea name="body" rows="5" maxlength="4000"></textarea></label>
              <p><button class="pt-btn">Put it on the page</button> <button type="button" class="pt-btn ghost" data-vopen="">Cancel</button></p></form>` : ""}</div>
          <div class="pt-actions-row">
            ${v.status !== "listed" ? `<button type="button" class="pt-btn" data-vst="${v.id}:listed">List it</button>` : ""}
            <button type="button" class="pt-btn ghost" data-vopen="link${v.id}">Add a link</button>
            <button type="button" class="pt-btn ghost" data-vopen="news${v.id}">Write news</button>
            ${v.status === "listed" ? `<button type="button" class="pt-btn ghost" data-vst="${v.id}:waiting">Take off for now</button>` : ""}
            ${v.status !== "hidden" ? "" : `<button type="button" class="pt-btn ghost" data-vst="${v.id}:waiting">Back</button>`}
          </div>
        </article>`).join("") || `<p class="pt-sub">No villages yet.</p>`}</section>
      ${vilOpen === "village" ? `<form class="pt-card pt-pfs" data-vaddvil>
          <h2>Add a village</h2>
          <label class="pt-pf"><span>Village name *</span><input name="name" maxlength="80" required></label>
          <label class="pt-pf"><span>Name in Tamil or Sinhala</span><input name="name_ta" maxlength="80"></label>
          <label class="pt-pf"><span>Other spellings</span><input name="other_names" maxlength="160"></label>
          <label class="pt-pf"><span>Division (DS)</span><input name="division" maxlength="80"></label>
          <label class="pt-pf"><span>District *</span><input name="district" maxlength="40" required></label>
          <label class="pt-pf"><span>Province</span><input name="province" maxlength="40"></label>
          <label class="pt-pf"><span>About the village (a few lines, no street or home)</span><textarea name="about" rows="3" maxlength="1200"></textarea></label>
          <p><button class="pt-btn">Add the village</button> <button type="button" class="pt-btn ghost" data-vopen="">Cancel</button></p></form>`
        : `<p><button type="button" class="pt-btn" data-vopen="village">Add a village</button></p>`}
      <h2>Reporters</h2>
      <p class="pt-sub">Trusted local people you know. They sign in at <a href="/members" target="_blank" rel="noopener">/members</a> with this email and can then send news for their villages. You approve every item.</p>
      <section class="pt-champs">${VILS.reporters.map(r => `
        <article class="pt-card pt-champ ${r.active ? "" : "off"}"><div><h3>${esc(r.name || r.email)} <small>· ${esc(r.email)} · ${r.village_ids.map(vname).map(esc).join(", ") || "no village"}</small></h3></div>
          <div class="pt-actions-row"><button type="button" class="pt-btn ghost" data-vrep="${esc(r.email)}" data-on="${r.active ? "" : "1"}">${r.active ? "Stop" : "Start again"}</button></div></article>`).join("") || `<p class="pt-sub">No reporters yet.</p>`}</section>
      <form class="pt-card pt-pfs" data-vaddrep>
        <h3>Add a reporter</h3>
        <label class="pt-pf"><span>Name *</span><input name="name" maxlength="80" required></label>
        <label class="pt-pf"><span>Their sign-in email *</span><input name="email" type="email" maxlength="120" required></label>
        <fieldset class="pt-src"><legend>Villages they report for</legend>${VILS.villages.map(v => `<label><input type="checkbox" name="v" value="${v.id}"> ${esc(v.name)}</label>`).join("")}</fieldset>
        <p><button class="pt-btn">Add the reporter</button></p></form>`;
  }
  async function loadVillages() {
    await null;
    if (!LIVE) { VILS = { villages: [{ id: 1, slug: "kannaki-gramam", name: "Kannaki Gramam", name_ta: "கண்ணகி கிராமம்", other_names: "Kannakipuram, Kannagi village", division: "Alayadivembu", district: "Ampara", province: "Eastern", about: "A farming village near Akkaraipattu in the Alayadivembu division of Ampara.", status: "waiting", followers: 0,
      links: [{ id: 1, kind: "school", name: "Kannaki Vidyalayam", url: "https://dmb.moe.gov.lk/2024/01/01_PDF/Tbl20240106.pdf", note: "Grades 1 to 11", status: "shown" }, { id: 2, kind: "temple", name: "Pillaiyar kovil, Kannaki Gramam 1", url: "", note: "", status: "shown" }, { id: 3, kind: "old-students", name: "Kannaki Vidyalayam old students (London)", url: "https://www.facebook.com/", note: "", status: "suggested", added_by: "someone@example.com" }] }],
      reporters: [{ email: "reporter@example.com", name: "Seenui", village_ids: [1], active: true }],
      news: [{ id: 1, village_id: 1, title: "Clean-up day at the main canal", body: "People from both parts of the village cleaned the main canal on Saturday.", by: "Seenui", status: "received", created_at: new Date().toISOString() }] }; render(); return; }
    try { VILS = await api("/api/villages/team"); } catch (e) { VILS = { villages: [], reporters: [], news: [] }; toast(e.message || "Could not load."); }
    render();
  }
  function wireVillages() {
    const save = async (body, msg) => {
      if (!LIVE) { toast(msg + " (demo)"); return; }
      try { VILS = await api("/api/villages/team", { method: "POST", body: JSON.stringify(body) }); vilOpen = ""; render(); toast(msg); }
      catch (e) { toast(e.message || "Could not save."); }
    };
    const form = f => Object.fromEntries(new FormData(f).entries());
    app.querySelectorAll("[data-vopen]").forEach(b => b.onclick = () => { vilOpen = b.dataset.vopen; render(); });
    app.querySelectorAll("[data-vst]").forEach(b => b.onclick = () => { const [id, status] = b.dataset.vst.split(":"); save({ action: "village", id: +id, status }, status === "listed" ? "Listed: the village page is live" : "Taken off for now"); });
    app.querySelectorAll("[data-vnews]").forEach(b => b.onclick = () => { const [id, status] = b.dataset.vnews.split(":"); save({ action: "news", id: +id, status }, status === "approved" ? "Approved: it is on the village page" : "Set aside"); });
    const siteCall = (path, body, msg) => api(path, { method: "POST", body: JSON.stringify(body) }).then(async d => { VILS = await api("/api/villages/team"); render(); toast(d.message || msg); }).catch(e => { render(); toast(e.message || "Could not save."); });
    app.querySelectorAll("[data-vmake]").forEach(b => b.onclick = () => { b.disabled = true; b.textContent = "Making…"; siteCall("/api/place-sites/make", { link_id: +b.dataset.vmake }, "Private site made"); });
    app.querySelectorAll("[data-vsite]").forEach(b => b.onclick = () => { const [k, action] = b.dataset.vsite.split(":"); siteCall("/api/place-sites/" + encodeURIComponent(k), { action }, action === "approve" ? "Site is public now" : "Site is private again"); });
    app.querySelectorAll("[data-vlink]").forEach(b => b.onclick = () => { const [id, status] = b.dataset.vlink.split(":"); save({ action: "link", id: +id, status }, status === "shown" ? "Link shown on the page" : status === "area" ? "Moved to the area study (team only)" : "Link taken off"); });
    app.querySelectorAll("[data-vrep]").forEach(b => b.onclick = () => { const r = VILS.reporters.find(x => x.email === b.dataset.vrep); save({ action: "reporter", email: r.email, name: r.name, village_ids: r.village_ids, active: !!b.dataset.on }, b.dataset.on ? "Reporter started again" : "Reporter stopped"); });
    const al = app.querySelector("[data-vaddlink]"); if (al) al.onsubmit = e => { e.preventDefault(); save({ action: "link", village_id: +al.dataset.vaddlink, status: "shown", ...form(al) }, "Link added"); };
    const wr = app.querySelector("[data-vwrite]"); if (wr) wr.onsubmit = e => { e.preventDefault(); save({ action: "write", village_id: +wr.dataset.vwrite, ...form(wr) }, "News is on the village page"); };
    const av = app.querySelector("[data-vaddvil]"); if (av) av.onsubmit = e => { e.preventDefault(); save({ action: "village", ...form(av) }, "Village added (not public yet)"); };
    const ar = app.querySelector("[data-vaddrep]"); if (ar) ar.onsubmit = e => { e.preventDefault(); const f = form(ar); save({ action: "reporter", name: f.name, email: f.email, village_ids: [...ar.querySelectorAll("[name=v]:checked")].map(x => +x.value) }, "Reporter added. Ask them to sign in with that email."); };
  }
  // Schools network (SURESH 20 Dec 2026, plan https://claude.ai/artifact/PHxYTjaaLArNbosRBKF6pR): every Tamil school,
  // Kandy first, in one pipeline (prospect -> contacted -> agreed -> live). Staff who register on a school page and
  // "Talk to Raavanaa" messages wait here; news, events and competitions posted here show on the school's page.
  // Phones and emails are for the team only. A save from an old screen is refused and the screen refreshes.
  let SCH = null, schF = "waiting", schZone = "", schQ = "", schOpen = 0, schAdd = false, SCHLOG = {};
  const SCH_SAY = { prospect: "Not contacted", contacted: "Contacted", agreed: "Agreed", live: "Live", paused: "Paused" };
  const SCH_NEXT = { prospect: ["contacted"], contacted: ["agreed", "paused"], agreed: ["live", "paused"], live: ["paused"], paused: ["contacted"] };
  const waLink = v => { const d = String(v || "").replace(/\D/g, ""); if (d.length < 9) return ""; const n = d.startsWith("0") ? "94" + d.slice(1) : d; return "https://wa.me/" + n; };
  async function loadSchools() { try { SCH = await api("/api/schools/team"); } catch (e) { SCH = { error: e.message || "Could not load." }; } render(); }
  function schools() {
    const head = `<header class="pt-head"><div><p class="pt-kicker">Schools network</p><h1>Schools</h1>
      <p class="pt-sub">Every Tamil school we work with, Kandy first. Move a school along as the organiser contacts it. Teachers who register on a school page wait here until you approve them; only their name and role ever show on the page.</p></div></header>`;
    if (!LIVE) return head + `<p class="pt-sub">The Schools screen works when you are signed in on raavanaa.org or the draft preview.</p>`;
    if (SCH === null) { loadSchools(); return head + `<p class="pt-sub">Loading…</p>`; }
    if (SCH.error && !SCH.schools) return head + `<p class="pt-sub">${esc(SCH.error)}</p>`;
    const T = SCH.totals, when = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
    const byId = id => SCH.schools.find(s => s.id === id) || {};
    const waitP = SCH.people.filter(p => p.status === "new"), waitM = SCH.messages.filter(m => m.status === "new"), waitF = (SCH.followers || []).filter(f => f.status === "new"), waitE = (SCH.entries || []).filter(e => e.status === "new");
    const nWait = waitP.length + waitM.length + waitF.length + waitE.length;
    const zones = [...new Set(SCH.schools.map(s => s.zone).filter(Boolean))].sort();
    const count = k => SCH.schools.filter(s => s.status === k).length;
    const list = SCH.schools.filter(s => (schF === "all" || schF === "waiting" || s.status === schF) && (!schZone || s.zone === schZone) &&
      (!schQ || [s.name, s.place, s.division, s.organiser].join(" ").toLowerCase().includes(schQ)));
    const reach = v => { const w = waLink(v); return w ? `<a href="${w}" target="_blank" rel="noopener">${esc(v)} (WhatsApp)</a>` : /@/.test(v) ? `<a href="mailto:${esc(v)}">${esc(v)}</a>` : esc(v); };
    const personCard = p => `<article class="pt-card pt-champ"><div><h3>${esc(p.name)} <small>· ${esc(p.role)}${p.teaches ? " · " + esc(p.teaches) : ""} · ${esc(byId(p.school_id).name)} · ${when(p.created_at)}</small></h3>
        <p class="pt-champ-meta">${reach(p.phone)}${p.email ? " · " + reach(p.email) : ""} · ${p.show_name ? "Agreed to show name and role" : "Wants the name kept private"}</p>
        ${["Principal", "Deputy principal"].includes(p.role) ? `<p class="pt-champ-meta"><b>Principal rights:</b> approving gives ${p.email ? esc(p.email) : "their sign-in email"} the school's tools (approve teachers, show posts and entries). Call the school to confirm first.</p>` : p.email ? `<p class="pt-champ-meta">Approving lets ${esc(p.email)} post news on the school page (as drafts).</p>` : ""}</div>
        <div class="pt-actions-row"><button type="button" class="pt-btn" data-sp="${p.id}:approved">${p.show_name ? "Approve: show on page" : "Approve (name stays private)"}</button>
        <button type="button" class="pt-btn ghost" data-sp="${p.id}:private">Approve, keep private</button><button type="button" class="pt-btn ghost danger" data-sp="${p.id}:removed">Not real: remove</button></div></article>`;
    const msgCard = m => `<article class="pt-card pt-champ"><div><h3>${esc(m.about || "Message")} <small>· ${esc(byId(m.school_id).name)} · from ${esc(m.name)} · ${when(m.created_at)}</small></h3>
        <p class="pt-sub" style="white-space:pre-line">${esc(m.message)}</p><p class="pt-champ-meta">Reply to: ${reach(m.reach)}</p></div>
        <form class="pt-actions-row" data-sm="${m.id}"><input class="pt-search" name="reply_note" placeholder="What you replied (team only)" style="max-width:320px">
        <button class="pt-btn" data-st="replied">Mark replied</button><button class="pt-btn ghost" data-st="closed">Close</button></form></article>`;
    const folCard = f => `<article class="pt-card pt-champ"><div><h3>${esc(f.name)} <small>· old student of ${esc(byId(f.school_id).name)}${f.batch ? " · " + esc(f.batch) : ""}${f.country ? " · " + esc(f.country) : ""} · ${when(f.created_at)}</small></h3>
        <p class="pt-champ-meta">${reach(f.reach)} · ${f.show_name ? "Agreed to show name and batch" : "Wants the name kept private (counted only)"}</p></div>
        <div class="pt-actions-row"><button type="button" class="pt-btn" data-sfo="${f.id}:approved">Approve</button><button type="button" class="pt-btn ghost danger" data-sfo="${f.id}:removed">Not real: remove</button></div></article>`;
    // Competition entries (20 Dec 2026): check the photo (no faces, no full names) before it shows on the school pages.
    const postBy = id => SCH.posts.find(p => p.id === id) || {};
    const entryCard = e => `<article class="pt-card pt-champ"><div style="display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap">
        <a href="/api/schools/team/photo/${e.id}" target="_blank" rel="noopener"><img src="/api/schools/team/photo/${e.id}" alt="Entry photo" loading="lazy" style="width:140px;height:140px;object-fit:cover;border-radius:10px"></a>
        <div style="flex:1;min-width:200px"><h3>${esc(e.entrant)} <small>· ${esc(byId(e.school_id).name)} · ${esc(postBy(e.post_id).title || "competition")} · ${when(e.created_at)}</small></h3>
        <p class="pt-champ-meta">Sent by ${esc(e.teacher)} · ${reach(e.phone)}${e.status === "winner" ? ` · ★ ${PLACE_SAY[e.place] || "Winner"} place` : e.status === "shown" ? " · on the pages" : ""}</p>
        ${e.note ? `<p class="pt-sub" style="white-space:pre-line">${esc(e.note)}</p>` : ""}
        <p class="pt-champ-meta">Check: no faces, no child's full name. Then show it.</p>
        <div class="pt-actions-row">${e.status !== "shown" ? `<button type="button" class="pt-btn" data-sen="${e.id}:shown">Show on the pages</button>` : ""}
          ${[1, 2, 3].filter(k => !(e.status === "winner" && e.place === k)).map(k => `<button type="button" class="pt-btn ghost" data-sen="${e.id}:winner:${k}">${PLACE_SAY[k]} place</button>`).join("")}
          <button type="button" class="pt-btn ghost danger" data-sen="${e.id}:hidden">Hide</button></div></div></div></article>`;
    const NEED_SAY = { open: "Open", promised: "Someone is helping", done: "Done" };
    const detail = s => {
      const staff = SCH.people.filter(p => p.school_id === s.id && p.status !== "new"), posts = SCH.posts.filter(p => p.school_id === s.id);
      const log = SCHLOG[s.id];
      return `<div class="pt-sch-detail">
        <p class="pt-champ-meta">${esc([s.place, s.zone && s.zone + " zone", s.division && s.division + " division", s.pupils ? s.pupils + " pupils" : "", s.grades].filter(Boolean).join(" · "))}${s.census_id ? ` · census ${s.census_id}` : ""} · ${s.community === "T" ? (s.confirmed ? "Tamil school (confirmed)" : "Likely Tamil (guess, confirm with the circle)") : "Community not known"}</p>
        ${s.has_page ? `<p><a class="pt-btn sm ghost" href="/schools/${esc(s.key)}" target="_blank" rel="noopener">Open the school's page</a></p>` : `<p class="pt-champ-meta">No page yet. When the school agrees, send its name board, crest and facts to Claude to make the page.</p>`}
        <div class="pt-actions-row">${(SCH_NEXT[s.status] || []).map(n => `<button type="button" class="pt-btn ${n === "paused" ? "ghost" : ""}" data-sst="${s.id}:${n}">Move to ${SCH_SAY[n]}</button>`).join("")}</div>
        <form class="pt-pfs" data-sedit="${s.id}" style="margin-top:12px">
          <label class="pt-field">Looked after by (organiser) <input name="organiser" value="${esc(s.organiser)}" placeholder="Name from the trusted circle"></label>
          <label class="pt-field">Tamil name <input name="name_ta" value="${esc(s.name_ta)}"></label>
          <label class="pt-field" style="flex-direction:row;display:flex;gap:8px;align-items:center"><input type="checkbox" name="confirmed" ${s.confirmed ? "checked" : ""} style="width:auto"> The circle confirmed it is a Tamil school</label>
          <label class="pt-field">Team notes <textarea name="notes" rows="3">${esc(s.notes)}</textarea></label>
          <button class="pt-btn">Save</button></form>
        <h3>Contacts (team only)</h3>
        ${(SCH.contacts || []).filter(c => c.school_id === s.id).map(c => `<p class="pt-sub">${c.status === "old" ? "<s>" : ""}<b>${esc(c.kind)}</b> ${reach(c.value)}${c.status === "old" ? "</s> · old" : ""}${c.person ? " · " + esc(c.person) : ""}${c.role ? " (" + esc(c.role) + ")" : ""}${c.source ? " · from " + esc(c.source) : ""}
          ${c.status === "active" ? `<button type="button" class="pt-btn sm ghost" data-scon="${c.id}:old">No longer works</button>` : `<button type="button" class="pt-btn sm ghost" data-scon="${c.id}:active">Works again</button>`} <button type="button" class="pt-btn sm ghost danger" data-scon="${c.id}:removed">Remove</button></p>`).join("") || `<p class="pt-sub">No contacts saved yet.</p>`}
        <form class="pt-pfs" data-sconadd="${s.id}"><p class="pt-champ-meta">From a letter, a letterhead or a call. Never shown on any page.</p>
          <div class="pt-actions-row"><select name="kind" class="pt-search" style="max-width:130px"><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="phone">Phone</option><option value="address">Address</option><option value="other">Other</option></select>
          <input class="pt-search" name="value" placeholder="Email, number or address" required style="max-width:240px"><input class="pt-search" name="person" placeholder="Whose (e.g. Mrs K. Rajaramany)" style="max-width:220px">
          <input class="pt-search" name="role" placeholder="Role" style="max-width:140px"><input class="pt-search" name="source" placeholder="Where from (e.g. letter 23 Nov 2026)" style="max-width:240px"><button class="pt-btn">Save contact</button></div></form>
        <h3>Staff (${staff.filter(p => p.status === "approved").length})</h3>
        ${staff.length ? `<ul class="pt-sub">${staff.map(p => `<li><b>${esc(p.name)}</b> · ${esc(p.role)}${p.champion ? " · ★ Champion teacher" : ""} · ${p.status === "approved" ? (p.show_name ? "on the page" : "approved, name private") : SCH_SAY[p.status] || p.status} · ${reach(p.phone)}
          <button type="button" class="pt-btn sm ghost" data-sch="${p.id}">${p.champion ? "Not champion" : "Make champion"}</button> <button type="button" class="pt-btn sm ghost danger" data-sp="${p.id}:removed">Remove</button></li>`).join("")}</ul>` : `<p class="pt-sub">Nobody registered yet.</p>`}
        <form class="pt-pfs" data-saddp="${s.id}"><p class="pt-champ-meta">Add a staff member yourself (for example after a call):</p>
          <div class="pt-actions-row"><input class="pt-search" name="name" placeholder="Name" required style="max-width:200px"><select name="role" class="pt-search" style="max-width:170px"><option>Principal</option><option>Deputy principal</option><option selected>Teacher</option><option>Other staff</option></select>
          <input class="pt-search" name="phone" placeholder="WhatsApp" required style="max-width:160px"><button class="pt-btn">Add</button></div></form>
        <h3>News, events and competitions</h3>
        ${posts.length ? `<ul class="pt-sub">${posts.map(p => `<li><b>${esc(p.title)}</b> · ${esc(p.kind)}${p.event_date ? " · " + when(p.event_date) : ""} · ${p.status === "draft" ? "draft, not shown" : "on the page"}
          ${p.kind === "competition" ? ` · ${p.open_network ? "open to every school" : "this school only"} · ${(SCH.entries || []).filter(e => e.post_id === p.id).length} entries` : ""}
          ${p.status === "draft" ? `<button type="button" class="pt-btn sm" data-spost="${p.id}:shown">Show</button>` : ""} <button type="button" class="pt-btn sm ghost" data-spost="${p.id}:hidden">Take off</button></li>`).join("")}</ul>` : ""}
        ${(SCH.entries || []).some(e => postBy(e.post_id).school_id === s.id && e.status !== "new") ? `<h3>Competition entries</h3><section class="pt-champs">${(SCH.entries || []).filter(e => postBy(e.post_id).school_id === s.id && e.status !== "new").map(entryCard).join("")}</section>` : ""}
        <form class="pt-pfs" data-sadd="${s.id}">
          <div class="pt-actions-row"><select name="kind" class="pt-search" style="max-width:170px"><option value="news">News</option><option value="event">Event</option><option value="competition">Competition</option></select>
          <input class="pt-search" type="date" name="event_date" style="max-width:170px" aria-label="Date (for a competition: the closing day)"></div>
          <label class="pt-field" style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="open_network" style="width:auto"> Competition open to every school on the network (shows on every school's page)</label>
          <label class="pt-field">Title <input name="title" required></label>
          <label class="pt-field">Words <textarea name="body" rows="3" placeholder="What happened or what is coming. Never a child's full name."></textarea></label>
          <label class="pt-field">Link (optional) <input name="link" placeholder="/projects/... or https://..."></label>
          <button class="pt-btn">${s.has_page ? "Put it on the school's page" : "Save (shows once the page is made)"}</button></form>
        <h3>Wish list</h3>
        ${SCH.needs.filter(n => n.school_id === s.id).map(n => `<p class="pt-sub"><b>${esc(n.title)}</b>${n.cost_lkr ? " · about Rs " + Number(n.cost_lkr).toLocaleString() : ""} · ${NEED_SAY[n.status]}${n.project_slug ? " · project " + esc(n.project_slug) : ""}
          ${["open", "promised", "done"].filter(k => k !== n.status).map(k => `<button type="button" class="pt-btn sm ghost" data-sneed="${n.id}:${k}">${NEED_SAY[k]}</button>`).join(" ")} <button type="button" class="pt-btn sm ghost danger" data-sneed="${n.id}:hidden">Take off</button></p>`).join("") || `<p class="pt-sub">No needs listed.</p>`}
        <form class="pt-pfs" data-sneedadd="${s.id}"><div class="pt-actions-row"><input class="pt-search" name="title" placeholder="What the school needs, e.g. Tamil library books" required style="max-width:320px">
          <input class="pt-search" name="cost_lkr" placeholder="About Rs" style="max-width:120px"><input class="pt-search" name="project_slug" placeholder="Project address (optional)" style="max-width:200px"><button class="pt-btn">Add to wish list</button></div></form>
        <h3>Old students (${(SCH.followers || []).filter(f => f.school_id === s.id && f.status === "approved").length})</h3>
        ${(SCH.followers || []).filter(f => f.school_id === s.id && f.status === "approved").map(f => `<p class="pt-sub">${esc(f.name)}${f.batch ? " · " + esc(f.batch) : ""}${f.country ? " · " + esc(f.country) : ""} · ${reach(f.reach)}${f.show_name ? "" : " · name private"}</p>`).join("") || `<p class="pt-sub">None yet.</p>`}
        <p><button type="button" class="pt-btn sm ghost" data-slog="${s.id}">${log ? "Hide" : "Show"} the change log</button></p>
        ${log ? `<ul class="pt-sub">${log.map(l => `<li>${when(l.at)} · ${esc(l.actor)} · ${esc(l.action)}</li>`).join("") || "<li>Nothing yet.</li>"}</ul>` : ""}
      </div>`;
    };
    const chip = (k, l, n) => `<button type="button" data-sf="${k}" aria-pressed="${schF === k}">${l}${n !== undefined ? ` <b>${n}</b>` : ""}</button>`;
    return head + `
      ${SCH.error ? `<p class="pt-sub" style="color:var(--flame)"><b>${esc(SCH.error)}</b></p>` : ""}
      <section class="pt-stats">
        <div class="pt-stat st1"><b>${T.live}</b><span>Schools live</span></div>
        <div class="pt-stat st2"><b>${T.contacted + T.agreed}</b><span>Contacted or agreed</span></div>
        <div class="pt-stat st3"><b>${T.staff}</b><span>Staff registered</span></div>
        <div class="pt-stat s1"><b>${nWait}</b><span>Waiting for you</span></div>
        <div class="pt-stat"><b>${T.old_students || 0}</b><span>Old students following</span></div>
        <div class="pt-stat"><b>${T.open_needs || 0}</b><span>Open wish-list needs</span></div>
      </section>
      <div class="pt-chips">${chip("waiting", "Waiting for you", nWait)}${chip("live", "Live", count("live"))}${chip("agreed", "Agreed", count("agreed"))}${chip("contacted", "Contacted", count("contacted"))}${chip("prospect", "Not contacted", count("prospect"))}${chip("paused", "Paused", count("paused"))}${chip("all", "All", SCH.schools.length)}</div>
      ${schF === "waiting" ? `
        <h2>Teachers and principals who registered</h2>${waitP.length ? `<section class="pt-champs">${waitP.map(personCard).join("")}</section>` : `<p class="pt-sub">Nobody is waiting.</p>`}
        <h2>Messages from schools</h2>${waitM.length ? `<section class="pt-champs">${waitM.map(msgCard).join("")}</section>` : `<p class="pt-sub">No new messages.</p>`}
        <h2>Competition entries</h2>${waitE.length ? `<section class="pt-champs">${waitE.map(entryCard).join("")}</section>` : `<p class="pt-sub">No new entries.</p>`}
        <h2>Old students who joined</h2>${waitF.length ? `<section class="pt-champs">${waitF.map(folCard).join("")}</section>` : `<p class="pt-sub">Nobody is waiting.</p>`}` : `
        <div class="pt-actions-row" style="margin:12px 0"><input class="pt-search" type="search" placeholder="Search school, place, organiser" value="${esc(schQ)}" data-sq>
          <select class="pt-search" data-sz style="max-width:200px"><option value="">Every zone</option>${zones.map(z => `<option ${z === schZone ? "selected" : ""}>${esc(z)}</option>`).join("")}</select></div>
        <p class="pt-sub">${list.length} schools · ${list.reduce((a, s) => a + (s.pupils || 0), 0).toLocaleString()} pupils</p>
        <section class="pt-champs">${list.map(s => `<article class="pt-card pt-champ ${s.status === "paused" ? "off" : ""}">
          <div><h3><button type="button" class="pt-sch-open" data-so="${s.id}" aria-expanded="${schOpen === s.id}">${esc(s.name)}</button> <small>· ${SCH_SAY[s.status]}${s.organiser ? " · " + esc(s.organiser) : ""} · ${esc(s.division || s.district)}${s.pupils ? " · " + s.pupils + " pupils" : ""}</small></h3>
          ${schOpen === s.id ? detail(s) : ""}</div></article>`).join("") || `<p class="pt-sub">No schools here.</p>`}</section>`}
      <h2>Add a school</h2>
      ${schAdd ? `<form class="pt-card pt-pfs" data-snew>
        <label class="pt-field">School name <input name="name" required></label>
        <label class="pt-field">Place <input name="place"></label>
        <div class="pt-actions-row"><input class="pt-search" name="district" placeholder="District" style="max-width:180px"><input class="pt-search" name="zone" placeholder="Education zone" style="max-width:180px"><input class="pt-search" name="division" placeholder="Division" style="max-width:180px"><input class="pt-search" name="pupils" type="number" placeholder="Pupils" style="max-width:120px"></div>
        <label class="pt-field" style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" name="community" value="T" style="width:auto"> Tamil school</label>
        <button class="pt-btn">Add to the network</button></form>` : `<button type="button" class="pt-btn ghost" data-snewo>Add a school (for example in the Western Province)</button>`}`;
  }
  const PLACE_SAY = ["", "1st", "2nd", "3rd"];
  function wireSchools() {
    if (!SCH || !SCH.schools) return;
    const save = async (body, msg) => {
      try { SCH = await api("/api/schools/team", { method: "POST", body: JSON.stringify(body) }); render(); toast(msg); }
      catch (e) { if (e.status === 409 || e.status === 400) { await loadSchools(); } toast(e.message || "Could not save."); }
    };
    const ver = (list, id) => (SCH[list].find(x => x.id === id) || {}).version;
    app.querySelectorAll("[data-sf]").forEach(b => b.onclick = () => { schF = b.dataset.sf; render(); });
    const q = app.querySelector("[data-sq]"); if (q) q.oninput = () => { schQ = q.value.trim().toLowerCase(); const pos = q.selectionStart; render(); const n = app.querySelector("[data-sq]"); n.focus(); n.setSelectionRange(pos, pos); };
    const z = app.querySelector("[data-sz]"); if (z) z.onchange = () => { schZone = z.value; render(); };
    app.querySelectorAll("[data-so]").forEach(b => b.onclick = () => { const id = +b.dataset.so; schOpen = schOpen === id ? 0 : id; render(); });
    app.querySelectorAll("[data-sp]").forEach(b => b.onclick = () => { const [id, status] = b.dataset.sp.split(":"); if (status === "removed" && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to remove"; return; }
      save({ action: "person", id: +id, version: ver("people", +id), status }, status === "approved" ? "Approved" : status === "private" ? "Approved, kept private" : "Removed"); });
    app.querySelectorAll("[data-sch]").forEach(b => b.onclick = () => { const p = SCH.people.find(x => x.id === +b.dataset.sch); save({ action: "person", id: p.id, version: p.version, champion: !p.champion }, p.champion ? "No longer champion" : "Champion teacher set"); });
    app.querySelectorAll("[data-sm]").forEach(f => f.querySelectorAll("button").forEach(b => b.onclick = e => { e.preventDefault(); const id = +f.dataset.sm; save({ action: "message", id, version: ver("messages", id), status: b.dataset.st, reply_note: f.reply_note.value }, b.dataset.st === "replied" ? "Marked replied" : "Closed"); }));
    app.querySelectorAll("[data-sst]").forEach(b => b.onclick = () => { const [id, status] = b.dataset.sst.split(":"); save({ action: "school", id: +id, version: ver("schools", +id), status }, "Moved to " + SCH_SAY[status]); });
    app.querySelectorAll("[data-sedit]").forEach(f => f.onsubmit = e => { e.preventDefault(); const id = +f.dataset.sedit; save({ action: "school", id, version: ver("schools", id), organiser: f.organiser.value, name_ta: f.name_ta.value, notes: f.notes.value, confirmed: f.confirmed.checked }, "Saved"); });
    app.querySelectorAll("[data-saddp]").forEach(f => f.onsubmit = e => { e.preventDefault(); save({ action: "person", school_id: +f.dataset.saddp, name: f.name.value, role: f.role.value, phone: f.phone.value, show_name: true }, "Added. Press Approve to show the name."); });
    app.querySelectorAll("[data-sadd]").forEach(f => f.onsubmit = e => { e.preventDefault(); save({ action: "post", school_id: +f.dataset.sadd, kind: f.elements.kind.value, event_date: f.elements.event_date.value, title: f.elements.title.value, body: f.elements.body.value, link: f.elements.link.value, open_network: f.elements.open_network.checked }, "Posted"); });
    app.querySelectorAll("[data-scon]").forEach(b => b.onclick = () => { const [id, status] = b.dataset.scon.split(":"); if (status === "removed" && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to remove"; return; } save({ action: "contact", id: +id, version: ver("contacts", +id), status }, "Saved"); });
    app.querySelectorAll("[data-sconadd]").forEach(f => f.onsubmit = e => { e.preventDefault(); const x = f.elements; save({ action: "contact", school_id: +f.dataset.sconadd, kind: x.kind.value, value: x.value.value, person: x.person.value, role: x.role.value, source: x.source.value }, "Contact saved"); });
    app.querySelectorAll("[data-sen]").forEach(b => b.onclick = () => { const [id, status, place] = b.dataset.sen.split(":"); save({ action: "entry", id: +id, version: ver("entries", +id), status, place: +place || null }, status === "hidden" ? "Hidden" : status === "winner" ? PLACE_SAY[place] + " place set" : "Shown on the pages"); });
    app.querySelectorAll("[data-spost]").forEach(b => b.onclick = () => { const [id, status] = b.dataset.spost.split(":"); save({ action: "post", id: +id, version: ver("posts", +id), status }, status === "hidden" ? "Taken off the page" : "Shown"); });
    app.querySelectorAll("[data-slog]").forEach(b => b.onclick = async () => { const id = +b.dataset.slog; if (SCHLOG[id]) { delete SCHLOG[id]; render(); return; } try { SCHLOG[id] = (await api("/api/schools/team/log?school=" + id)).log; } catch (e) { toast(e.message); } render(); });
    app.querySelectorAll("[data-sfo]").forEach(b => b.onclick = () => { const [id, status] = b.dataset.sfo.split(":"); if (status === "removed" && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to remove"; return; }
      save({ action: "follower", id: +id, version: ver("followers", +id), status }, status === "approved" ? "Approved" : "Removed"); });
    app.querySelectorAll("[data-sneed]").forEach(b => b.onclick = () => { const [id, status] = b.dataset.sneed.split(":"); save({ action: "need", id: +id, version: ver("needs", +id), status }, status === "hidden" ? "Taken off the wish list" : "Saved"); });
    app.querySelectorAll("[data-sneedadd]").forEach(f => f.onsubmit = e => { e.preventDefault(); save({ action: "need", school_id: +f.dataset.sneedadd, title: f.elements.title.value, cost_lkr: f.elements.cost_lkr.value, project_slug: f.elements.project_slug.value }, "Added to the wish list"); });
    const no = app.querySelector("[data-snewo]"); if (no) no.onclick = () => { schAdd = true; render(); };
    const nf = app.querySelector("[data-snew]"); if (nf) nf.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(nf).entries()); schAdd = false; schF = "prospect"; save({ action: "school", ...d }, "School added to the network"); };
  }
  // Members (SURESH, 23 Nov 2026): "a dashboard with all the sign in users we have in our members sign in. Name, email,
  // phone. We have to make as many people as possible to sign in. That is our success." Admins only. Real accounts
  // from the members sign-in (/members), newest first, with how the list is growing. Personal data: never share.
  let MEMS = null, memQ = "", memF = "all", memOpen = "", MEMLOG = {};
  const memAgo = d => { if (!d) return "–"; const m = Math.round((Date.now() - new Date(d)) / 6e4); return m < 2 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : m < 2880 ? "yesterday" : Math.round(m / 1440) + " days ago"; };
  const DID = { requests: ["request", "requests"], pledges: ["pledge", "pledges"], vouches: ["vouch", "vouches"], ratings: ["rating", "ratings"], comments: ["comment", "comments"], volunteer: ["volunteer join", "volunteer joins"], memories: ["memory page", "memory pages"] };
  const didText = o => Object.entries(o || {}).filter(([, n]) => n).map(([k, n]) => `${n} ${(DID[k] || [k, k])[n === 1 ? 0 : 1]}`).join(", ");
  // Pages opened within 30 minutes of each other fold into one visit line.
  function foldLog(ev, m) {
    const all = ev.concat([{ at: m.joined, kind: "joined", text: `Joined Raavanaa (${m.via})`, path: "" }]).filter(e => e.at).sort((a, b) => b.at.localeCompare(a.at));
    const out = [];
    for (const e of all) {
      const last = out[out.length - 1];
      if (e.kind === "view" && last && last.kind === "visit" && new Date(last.from) - new Date(e.at) < 30 * 6e4) { last.from = e.at; if (!last.pages.includes(e.path)) last.pages.push(e.path); last.n++; continue; }
      out.push(e.kind === "view" ? { kind: "visit", at: e.at, from: e.at, pages: [e.path], n: 1 } : e);
    }
    return out;
  }
  function memLog(m) {
    const L = MEMLOG[m.email];
    if (!L) return `<p class="pt-loading">Loading activity…</p>`;
    if (L.error) return `<p class="pt-private">${esc(L.error)}</p>`;
    const items = foldLog(L, m);
    const t = d => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    return `<ol class="pt-memlog">${items.slice(0, 120).map(e => e.kind === "visit"
      ? `<li><time>${t(e.at)}</time><span>Visit: ${e.n} page${e.n === 1 ? "" : "s"} · ${e.pages.slice(0, 6).map(esc).join(", ")}${e.pages.length > 6 ? " …" : ""}</span></li>`
      : `<li class="k-${esc(e.kind)}"><time>${t(e.at)}</time><span>${esc(e.text)}${e.path && e.kind !== "view" ? ` · <a href="${esc(e.path)}" target="_blank" rel="noopener">${esc(e.path)}</a>` : ""}</span></li>`).join("")}</ol>
      <p class="pt-sub">Pages and shares are recorded from 23 Nov 2026, only while they are signed in. Requests, pledges, vouches, comments and memory pages go back to the start.</p>`;
  }
  const memDemo = () => {
    const d = n => new Date(Date.now() - n * 864e5).toISOString();
    return [["Example Member", "member.one@example.com", "+94 77 000 0000", "Pledge form", "Google", 0], ["Sample Person", "sample.person@example.com", "", "", "Email", 2],
      ["Test Giver", "test.giver@example.com", "", "", "Email", 9], ["Demo Volunteer", "demo.vol@example.com", "+1 416 000 0000", "Volunteer form", "Google", 20]]
      .map(([name, email, phone, phoneFrom, via, n], i) => ({ name, email, phone, phoneFrom, via, joined: d(n), confirmed: true, lastSeen: d(n), team: false,
        lastActive: i === 0 ? new Date().toISOString() : d(n), online: i === 0, pages30: [12, 4, 1, 0][i], days30: [3, 2, 1, 0][i], did: i === 0 ? { pledges: 1, vouches: 2 } : i === 3 ? { volunteer: 1 } : {} }));
  };
  function members() {
    if (!LIVE || !ME || !ME.admin) { if (LIVE) return `<header class="pt-head"><div><p class="pt-kicker">Members</p><h1>Everyone who signed in</h1></div></header><p class="pt-private">Only admins can see the members list.</p>`; }
    if (MEMS === null) { loadMembers(); return `<header class="pt-head"><div><p class="pt-kicker">Members</p><h1>Everyone who signed in</h1></div></header><p class="pt-loading">Loading…</p>`; }
    if (MEMS.error) return `<header class="pt-head"><div><p class="pt-kicker">Members</p><h1>Everyone who signed in</h1></div></header><p class="pt-private">${esc(MEMS.error)}</p>`;
    const L = MEMS.members, now = new Date(), day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const t = m => new Date(m.joined).getTime() || 0;
    const since = ms => L.filter(m => t(m) >= ms).length;
    const today = since(day0), week = since(now - 7 * 864e5), month = since(now - 30 * 864e5);
    const withPhone = L.filter(m => m.phone).length, google = L.filter(m => m.via === "Google").length;
    const online = L.filter(m => m.online), active30 = L.filter(m => m.days30 > 0).length;
    // New members in each of the last 8 weeks (oldest on the left) and the running total.
    const weeks = Array.from({ length: 8 }, (_, i) => { const end = now - (7 - i) * 7 * 864e5, start = end - 7 * 864e5;
      return { n: L.filter(m => t(m) > start && t(m) <= end).length, total: L.filter(m => t(m) <= end).length, label: new Date(end).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) }; });
    const top = Math.max(1, ...weeks.map(w => w.n));
    const q = memQ.trim().toLowerCase();
    const list = L.filter(m => (memF === "all" || (memF === "phone" ? m.phone : memF === "nophone" ? !m.phone : memF === "google" ? m.via === "Google" : memF === "unconfirmed" ? !m.confirmed : memF === "online" ? m.online : memF === "active" ? m.days30 > 0 : true))
      && (!q || (m.name + " " + m.email + " " + m.phone).toLowerCase().includes(q)));
    const dt = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–";
    const chip = (k, l) => `<button type="button" aria-pressed="${memF === k}" data-memf="${k}">${l}</button>`;
    return `
      <header class="pt-head"><div><p class="pt-kicker">Members</p><h1>Everyone who signed in</h1>
        <p class="pt-sub">Every account made at <a href="/members" target="_blank" rel="noopener">raavanaa.org/members</a> (email or Google), newest first. More members is our success. Private: admins only, never share this list.</p></div>
        <div class="pt-actions-row"><button type="button" class="pt-btn ghost" data-memcopy>Copy emails</button><button type="button" class="pt-btn" data-memcsv>Download list</button></div></header>
      ${LIVE ? "" : `<p class="pt-private">Demo: made-up example people. Sign in to see the real members.</p>`}
      <section class="pt-stats">
        <div class="pt-stat st1"><b>${L.length}</b><span>Members in all</span></div>
        <div class="pt-stat st2"><b>${today}</b><span>Joined today</span></div>
        <div class="pt-stat s1"><b>${week}</b><span>This week</span></div>
        <div class="pt-stat st3"><b>${month}</b><span>Joined last 30 days</span></div>
      </section>
      <section class="pt-stats pt-stats2">
        <div class="pt-stat st1"><b><i class="pt-dot ${online.length ? "on" : ""}"></i>${online.length}</b><span>Online now</span></div>
        <div class="pt-stat st2"><b>${active30}</b><span>Active in 30 days</span></div>
        <div class="pt-stat s1"><b>${withPhone}</b><span>With a phone</span></div>
        <div class="pt-stat st3"><b>${google}</b><span>Joined with Google</span></div>
      </section>
      ${online.length ? `<p class="pt-sub"><b>Online now:</b> ${online.map(m => esc(m.name || m.email)).join(", ")}</p>` : ""}
      <section class="pt-card pt-memgrow"><h2>New members each week <small class="pt-sub">· running total under each week</small></h2>
        <div class="pt-mbars">${weeks.map(w => `<div class="pt-mbar" title="${w.n} new in the week to ${esc(w.label)}; ${w.total} in all"><b>${w.n || ""}</b><i style="height:${Math.round(w.n / top * 100)}%"></i><span>${esc(w.label)}</span><small>${w.total}</small></div>`).join("")}</div></section>
      <p class="pt-sub">${withPhone} of ${L.length} have a phone number. The sign-in only asks for name and email, so a phone shows only when the same email also filled in a Volunteer, pledge or request form. ${google} joined with Google.</p>
      <div class="pt-memtools"><input class="pt-search" type="search" placeholder="Search name, email or phone" aria-label="Search members" value="${esc(memQ)}" data-memq>
        <div class="pt-chips">${chip("all", "All")}${chip("online", "Online now")}${chip("active", "Active in 30 days")}${chip("phone", "With phone")}${chip("nophone", "No phone")}${chip("google", "Google")}${chip("unconfirmed", "Email not confirmed")}</div></div>
      <div class="pt-card pt-tablewrap"><table class="pt-memtable"><thead><tr><th>#</th><th>Name</th><th>Email</th><th>Phone</th><th>Signed in with</th><th>Joined</th><th>Last active</th><th>Last 30 days</th><th></th></tr></thead>
        <tbody>${list.map((m, i) => `<tr><td>${i + 1}</td><td><b>${esc(m.name || "(no name)")}</b>${m.team ? ' <small class="pt-tag">Team</small>' : ""}</td>
          <td><a href="mailto:${esc(m.email)}">${esc(m.email)}</a>${m.confirmed ? "" : ' <small class="pt-memfrom">email not confirmed yet</small>'}</td>
          <td>${m.phone ? `<a href="https://wa.me/${esc(m.phone.replace(/\D/g, ""))}" target="_blank" rel="noopener">${esc(m.phone)}</a><small class="pt-memfrom">${esc(m.phoneFrom)}</small>` : "–"}</td>
          <td>${esc(m.via)}</td><td>${dt(m.joined)}</td>
          <td>${m.online ? '<i class="pt-dot on"></i>Online now' : memAgo(m.lastActive || m.lastSeen)}</td>
          <td>${m.pages30 ? `${m.pages30} page${m.pages30 === 1 ? "" : "s"} on ${m.days30} day${m.days30 === 1 ? "" : "s"}` : "–"}${didText(m.did) ? `<small class="pt-memfrom">${esc(didText(m.did))}</small>` : ""}</td>
          <td><button type="button" class="pt-link" data-memlog="${esc(m.email)}">${memOpen === m.email ? "Hide" : "Activity"}</button></td></tr>
          ${memOpen === m.email ? `<tr class="pt-memlogrow"><td colspan="10">${memLog(m)}</td></tr>` : ""}`).join("") || `<tr><td colspan="10" class="pt-empty">${L.length ? "Nobody matches." : "Nobody has signed in yet."}</td></tr>`}</tbody></table></div>`;
  }
  async function loadMembers() {
    await null;
    if (!LIVE) { MEMS = { members: memDemo() }; render(); return; }
    try { MEMS = await api("/api/members/team"); } catch (e) { MEMS = { error: e.message || "Could not load the members." }; }
    render();
  }
  function wireMembers() {
    if (!MEMS || MEMS.error || !MEMS.members) return;
    const q = app.querySelector("[data-memq]");
    if (q) q.oninput = () => { memQ = q.value; const pos = q.selectionStart; render(); const q2 = app.querySelector("[data-memq]"); if (q2) { q2.focus(); q2.setSelectionRange(pos, pos); } };
    app.querySelectorAll("[data-memf]").forEach(b => b.onclick = () => { memF = b.dataset.memf; render(); });
    app.querySelectorAll("[data-memlog]").forEach(b => b.onclick = async () => {
      const em = b.dataset.memlog; memOpen = memOpen === em ? "" : em; render();
      if (!memOpen || MEMLOG[em]) return;
      if (!LIVE) { const n = Date.now(); MEMLOG[em] = [{ at: new Date(n - 6e4).toISOString(), kind: "view", path: "/projects", text: "Opened" }, { at: new Date(n - 3e5).toISOString(), kind: "view", path: "/", text: "Opened" }, { at: new Date(n - 864e5).toISOString(), kind: "give", text: "Pledged 5000 to kandy-trip (G-1001, new)", path: "/projects/kandy-trip" }]; render(); return; }
      try { MEMLOG[em] = (await api("/api/members/team?email=" + encodeURIComponent(em))).events || []; } catch (e) { MEMLOG[em] = { error: e.message || "Could not load." }; }
      render();
    });
    app.querySelector("[data-memcopy]").onclick = async () => {
      const em = MEMS.members.map(m => m.email).filter(Boolean).join(", ");
      try { await navigator.clipboard.writeText(em); toast(`Copied ${MEMS.members.length} emails`); } catch (e) { toast("Could not copy"); }
    };
    app.querySelector("[data-memcsv]").onclick = () => {
      const cell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [["Name", "Email", "Phone", "Phone from", "Signed in with", "Joined", "Last sign-in", "Last active", "Pages (30 days)", "Days active (30 days)", "Has done", "Email confirmed", "Team"]]
        .concat(MEMS.members.map(m => [m.name, m.email, m.phone, m.phoneFrom, m.via, (m.joined || "").slice(0, 10), (m.lastSeen || "").slice(0, 10), (m.lastActive || "").slice(0, 16).replace("T", " "), m.pages30 || 0, m.days30 || 0, didText(m.did), m.confirmed ? "yes" : "no", m.team ? "yes" : ""]));
      const blob = new Blob(["﻿" + rows.map(r => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `raavanaa-members-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
  }
  async function chSave(url, method, body, done) {
    if (!LIVE) {
      if (method === "POST") C.list.push({ id: Date.now(), active: true, visits: 0, ...body });
      else { const c = chById(Number(url.split("/").pop())); if (c) Object.assign(c, body); }
      chEdit = null; render(); toast(done + " (demo)"); return;
    }
    try { const r = await api(url, { method, body: JSON.stringify(body) }); C.list = r.champions; chEdit = null; render(); toast(done); }
    catch (e) { toast(e.message || "Could not save."); }
  }
  function wireChampions() {
    app.querySelectorAll("[data-chd]").forEach(b => b.onclick = () => { chDistrict = b.dataset.chd; render(); });
    app.querySelectorAll("[data-chedit]").forEach(b => b.onclick = () => { chEdit = Number(b.dataset.chedit); render(); });
    app.querySelectorAll("[data-chcancel]").forEach(b => b.onclick = () => { chEdit = null; render(); });
    app.querySelectorAll("[data-chact]").forEach(b => b.onclick = () => { const c = chById(Number(b.dataset.chact)); chSave(`/api/portal/champions/${c.id}`, "PATCH", { active: !c.active }, c.active ? "Paused" : "Active again"); });
    app.querySelectorAll("[data-chform]").forEach(f => f.onsubmit = e => {
      e.preventDefault(); const b = Object.fromEntries(new FormData(f)); const id = f.dataset.chform;
      chSave(id ? `/api/portal/champions/${id}` : "/api/portal/champions", id ? "PATCH" : "POST", b, id ? "Saved" : "Champion added");
    });
  }

  const PREVIEW_KEYS = ["details", "called", "takenAt", "verifiedBy", "verifiedAt", "approvedBy", "approvedAt", "approvedOverride", "plan"];
  async function save(s, patch, note, done) {
    if (!LIVE) { if (note) addNote(s, note); Object.assign(s, patch); render(); if (done) toast(done + " (demo)"); return true; }
    try {
      const r = await api(`/api/portal/suggestions/${encodeURIComponent(s.id)}`, { method: "PATCH", body: JSON.stringify({ ...patch, note: note || "" }) });
      const i = D.suggestions.findIndex(x => x.id === s.id);
      if (i >= 0) { const old = D.suggestions[i], nw = r.suggestion; PREVIEW_KEYS.forEach(k => { if (old[k] !== undefined && nw[k] === undefined) nw[k] = old[k]; }); D.suggestions[i] = nw; }
      render(); if (done) toast(done); return true;
    } catch (e) { toast(e.message || "Could not save. Check your connection."); render(); return false; }
  }
  function wireOnboard(s) {
    const o = JSON.parse(JSON.stringify(ob(s)));
    const put = () => save(s, { onboard: o });
    app.querySelectorAll("[data-ob]").forEach(c => c.onchange = () => { o[c.dataset.ob] = c.checked; put(); });

    const t = app.querySelector("[data-ob-test]");
    if (t) t.onclick = () => { o.test = true; save(s, { onboard: o }, "Practice feedback message received. They know how to give feedback and report a concern.", "Practice message received"); };
  }
  function wireDetail(id) {
    const s = D.suggestions.find(x => x.id === id); if (!s) return;
    wireOnboard(s); wireFlow(s); wireReview(s); wireDelete(s);
    const cp = app.querySelector("[data-champ]");
    if (cp) cp.onchange = () => { const c = chById(Number(cp.value)); save(s, { champion: c ? c.id : null }, c ? `${c.name} (${c.district}) will visit.` : "No Champion chosen now.", "Saved"); };
    const sel = app.querySelector("[data-assign]");
    if (sel) sel.onchange = () => { s.takenAt = sel.value ? NOW.toISOString() : ""; save(s, { assigned: sel.value }, sel.value ? `${sel.value} is looking after this.` : "Nobody is looking after this now.", "Saved"); };
    app.querySelectorAll("[data-act]").forEach(btn => btn.onclick = () => {
      const act = btn.dataset.act;
      if (act === "visit") { const v = app.querySelector("[data-visit]").value; return save(s, { status: "visit", visit: v }, `Visit planned for ${fmtDay(v)}.`, "Visit planned"); }
      if (act === "verified") { s.verifiedBy = D.user.name; s.verifiedAt = NOW.toISOString(); }
      if (act === "verified") return save(s, { status: "verified" }, LIVE ? "Visited. The need is real." : "Visited. The need is real. A short \"How did we do?\" form was sent to the requester.", "Verified");
      if (act === "declined") return save(s, { status: "declined" }, "Marked not suitable.", "Not suitable");
      if (act === "new") return save(s, { status: "new" }, "Reopened.", "Reopened");
      if (act === "project") {
        const d0 = det(s), q0 = plan(s);
        if (LIVE) {
          btn.disabled = true;
          api(`/api/portal/suggestions/${encodeURIComponent(s.id)}/project`, { method: "POST", body: "{}" })
            .then(r => { s.status = "project"; s.project = r.slug; addNote(s, "Turned into an Initiated project."); render(); toast("Project created. It is on the website now."); })
            .catch(e => { btn.disabled = false; toast(e.message || "Could not create the project"); });
          return;
        }
        const slug = (d0.title || s.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
        save(s, { status: "project" }, "Turned into an Initiated project.", LIVE ? "Marked as a project. The project editor goes live in the next step." : "").then(ok => {
          if (!ok || LIVE) return;
          if (!P.some(p => p.slug === slug)) P.unshift({ title: d0.title || s.title, slug, theme: s.category === "Other" ? "Trips & Events" : s.category, status: "Planning",
            location: [s.village, s.city].filter(Boolean).join(", ") || s.location.split(",")[0], city: s.city || s.location.split(",")[0], reach: howMany(s.children), organization: d0.org || "Raavanaa",
            started: "October 2026", verified: true, budget: q0.lines.map(x => ({ item: x.item, amount: num(x.amount) })), goal: q0.lines.reduce((a, x) => a + num(x.amount), 0), funders: [], steps: [],
            expectations: q0.expect.filter(Boolean).map(text => ({ text })), updates: [], photos: [], media: [],
            people: { requested_by: [s.contact, d0.org].filter(Boolean).join(", "), requested_on: s.received.slice(0, 10), verified_by: s.verifiedBy || "", verified_on: (s.verifiedAt || "").slice(0, 10), approved_by: s.approvedBy || "", approved_on: (s.approvedAt || "").slice(0, 10) },
            summary: (d0.story || s.description).split("\n")[0], story: `## The need and the plan\n\n${d0.story || s.description}`, cover: "", fromSuggestion: s.id, isNew: true });
          s.project = slug; location.hash = `#/projects/${slug}`; toast("Project created (demo)");
        });
      }
    });
    app.querySelector(".pt-note-form").onsubmit = async e => {
      e.preventDefault(); const t = e.target.querySelector("textarea").value.trim(); if (!t) return;
      if (!LIVE) { addNote(s, t); render(); toast("Note added (demo)"); return; }
      try { const r = await api(`/api/portal/suggestions/${encodeURIComponent(s.id)}/notes`, { method: "POST", body: JSON.stringify({ text: t }) });
        const i = D.suggestions.findIndex(x => x.id === s.id); if (i >= 0) D.suggestions[i] = r.suggestion; render(); toast("Note added");
      } catch (err) { toast(err.message || "Could not save the note."); }
    };
  }
  const addNote = (s, text) => s.notes.push({ by: D.user.name, at: NOW.toISOString(), text });

  // ---------- Sign in (Netlify Identity) ----------
  let LIVE = false, ME = null;
  async function api(url, opts = {}) {
    // A fresh sign-in token on every call (2 Dec 2026): the cookie alone held a one-hour token that nothing refreshed,
    // so the portal asked to sign in again after an hour or after the app was closed. See keep-signed-in.js.
    const tk = window.raavAuth ? await window.raavAuth.token() : "";
    const r = await fetch(url, { credentials: "same-origin", ...opts, headers: { "Content-Type": "application/json", ...(tk ? { Authorization: "Bearer " + tk } : {}), ...(opts.headers || {}) } });
    let j = {}; try { j = await r.json(); } catch (e) { /* not JSON */ }
    if (!r.ok) { const err = new Error(j.error || `Error ${r.status}`); err.status = r.status; throw err; }
    return j;
  }
  const identity = async () => { if (window.raavAuth) await window.raavAuth.ready; return import("https://esm.sh/@netlify/identity@2.0.1"); };
  // Call the first function the Identity library provides from a list of names (guards against small API differences).
  const idCall = (id, names, ...args) => { const n = names.find(k => typeof id[k] === "function"); if (!n) throw new Error("This sign-in step is not available. Ask the admin for help."); return id[n](...args); };
  function signIn(msg = "", mode = "login", token = "") {
    document.body.classList.add("pt-signedout");
    // Supabase Auth (25 Dec 2026): the team signs in on the same standard sign-in page as everyone (emailed code or
    // Google, the service's own features), then comes straight back here. Team access is still decided on the server.
    if (window.raavAuth && window.raavAuth.supabase && mode === "login") {
      app.innerHTML = `<section class="pt-login">
        <img src="/img/logo.webp?v=6" alt="Raavanaa" width="900" height="298">
        <span class="pt-ribbon">Team</span>
        <h1>Team <em>sign in</em></h1>
        <p class="pt-sub">For the Raavanaa team only.</p>
        <div class="pt-card">
          <a class="pt-btn" href="/members?google=1&next=/portal">Continue with Google</a>
          <a class="pt-btn ghost" href="/members?signin&next=/portal">Sign in with an email code</a>
          <p class="pt-login-msg" role="status">${esc(msg)}</p>
        </div>
        <p class="pt-sub"><a href="/">Go to raavanaa.org</a></p>
      </section>`;
      return;
    }
    app.innerHTML = `<section class="pt-login">
      <img src="/img/logo.webp?v=6" alt="Raavanaa" width="900" height="298">
      <span class="pt-ribbon">Team</span>
      <h1 data-rot="title">${mode === "invite" ? "Welcome to the <em>team</em>" : mode === "recovery" ? "Choose a new <em>password</em>" : "Team <em>sign in</em>"}</h1>
      <p class="pt-sub" data-rot="sub">${mode === "invite" ? "Choose a password for your new portal account." : mode === "recovery" ? "Type your new password." : "For the Raavanaa team only."}</p>
      <figure class="pt-login-hero"><picture><source srcset="/img/members-bridge.webp" type="image/webp"><img src="/img/members-bridge.jpg" alt="" width="941" height="395"></picture>
        <figcaption data-rot="cap">A bridge between people who need a hand and people ready to give one.</figcaption></figure>
      ${mode === "login" ? `<div class="pt-tabs2" role="tablist"><button type="button" role="tab" aria-selected="true" data-tab="in">Sign in</button><button type="button" role="tab" aria-selected="false" data-tab="join">Join</button></div>` : ""}
      <form class="pt-card" id="pt-login">
        ${mode === "login" ? `<label class="pt-field">Email<input name="email" type="email" autocomplete="username" required></label>` : ""}
        <label class="pt-field">Password<input name="password" type="password" autocomplete="${mode === "login" ? "current-password" : "new-password"}" minlength="8" required></label>
        <button class="pt-btn" type="submit">${mode === "login" ? "Sign in" : "Save password"}</button>
        ${mode === "login" ? `<button class="pt-btn ghost pt-google" type="button" data-google><svg class="g-logo" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span>Continue with Google</span></button>` : ""}
        <p class="pt-login-msg" role="status">${esc(msg)}</p>
      </form>
      ${mode === "login" ? `<form class="pt-card pt-paste" id="pt-paste" hidden>
        <p class="pt-join-note">An admin adds your email in the portal. Then make your account at <a href="/members">raavanaa.org/members</a> with that same email (or Continue with Google) and come back here. Got an invite email instead? Paste its link here.</p>
        <label class="pt-field">Invite or password email link<input name="link" placeholder="Long-press the button in the email, Copy link, paste" autocomplete="off"></label>
        <button class="pt-btn ghost" type="submit">Continue</button>
      </form>
      <p class="pt-sub"><button type="button" class="pt-link" data-forgot>Forgot your password?</button> · <a href="?demo=1">Look around the demo</a></p>` : ""}
      <p class="pt-sub"><a href="https://raavanaa.org/">← Go to raavanaa.org</a></p>
    </section>`;
    const f = document.getElementById("pt-login"), out = f.querySelector(".pt-login-msg");
    f.onsubmit = async e => {
      e.preventDefault(); const fd = new FormData(f); out.textContent = "One moment...";
      try {
        const id = await identity();
        if (mode === "invite") await idCall(id, ["acceptInvite"], token, fd.get("password"));
        else if (mode === "recovery") {
          if (typeof id.recoverPassword === "function") await id.recoverPassword(token, fd.get("password"));
          else { await idCall(id, ["handleAuthCallback"]); await idCall(id, ["updateUser"], { password: fd.get("password") }); }
        }
        else await idCall(id, ["login"], fd.get("email"), fd.get("password"));
        // Back to the screen the link was for (e.g. #/followers), not always the dashboard (26 Nov 2026).
        location.replace("/portal" + (/^#\/[a-z]/.test(location.hash) ? location.hash : "#/dashboard")); location.reload();
      } catch (err) { out.textContent = err && err.message ? err.message : "That did not work. Check the email and password."; }
    };
    // Three messages take turns at the top and under the picture (SURESH, 10 Nov 2026).
    if (mode === "login" && window.raavRotate) window.raavRotate(app, [
      { title: "Team <em>sign in</em>", sub: "For the Raavanaa team only.", cap: "A bridge between people who need a hand and people ready to give one." },
      { title: "Thank you for <em>showing up</em>", sub: "Every request you check brings a child closer to a day of joy.", cap: "Behind every smile is someone who said yes." },
      { title: "Welcome <em>back</em>", sub: "Calls, visits and approvals for the requests waiting today.", cap: "Small steps, done with care, make big days happen." },
    ]);
    app.querySelectorAll("[data-tab]").forEach(t => t.onclick = () => {
      const join = t.dataset.tab === "join";
      app.querySelectorAll("[data-tab]").forEach(x => x.setAttribute("aria-selected", String(x === t)));
      document.getElementById("pt-login").hidden = join; document.getElementById("pt-paste").hidden = !join;
      const fp = app.querySelector("[data-forgot]"); if (fp) fp.closest("p").hidden = join;
    });
    const pf = document.getElementById("pt-paste");
    if (pf) pf.onsubmit = e => {
      e.preventDefault(); const v = String(new FormData(pf).get("link") || "");
      const inv = v.match(/invite_token=([^&\s]+)/), rec = v.match(/recovery_token=([^&\s]+)/);
      if (inv) signIn("", "invite", decodeURIComponent(inv[1]));
      else if (rec) signIn("", "recovery", decodeURIComponent(rec[1]));
      else out.textContent = "That link has no invite or reset code. Copy the link from the button in the email.";
    };
    // Google sign-in (20 Nov 2026): cousins and friends who joined with Google have no password.
    const gg = app.querySelector("[data-google]");
    if (gg) gg.onclick = async () => { try { const id = await identity(); id.oauthLogin("google"); } catch (err) { if (!/Redirecting/i.test(String(err && err.message))) out.textContent = "Google sign-in is not available right now."; } };
    const fg = app.querySelector("[data-forgot]");
    if (fg) fg.onclick = async () => {
      const email = f.querySelector("[name=email]").value.trim(); if (!email) { out.textContent = "Type your email first, then tap Forgot."; return; }
      try { const id = await identity(); await idCall(id, ["requestPasswordRecovery", "sendPasswordRecovery", "requestRecovery"], email); out.textContent = "If that email is on the team, a reset link is on its way."; }
      catch (err) { out.textContent = "Could not send the reset email. Ask the admin to send you a reset link from Netlify."; }
    };
  }
  async function signOut() {
    try { if (window.raavAuth && window.raavAuth.signOut) await window.raavAuth.signOut(); } catch (e) { /* ignore */ }
    try { const id = await identity(); await idCall(id, ["logout"]); } catch (e) { /* ignore */ }
    location.replace("/portal");
  }
  // Links from Identity emails (invite, password reset, email confirmation) arrive with a token in the address.
  async function handleTokens() {
    const h = location.hash;
    const inv = h.match(/invite_token=([^&]+)/); if (inv) { history.replaceState(null, "", "/portal"); signIn("", "invite", decodeURIComponent(inv[1])); return true; }
    const rec = h.match(/recovery_token=([^&]+)/); if (rec) { history.replaceState(null, "", "/portal"); signIn("", "recovery", decodeURIComponent(rec[1])); return true; }
    if (/access_token=|error=/.test(h)) { // back from "Continue with Google"
      try { const id = await identity(); await id.handleAuthCallback(); } catch (e) { /* the sign-in form shows below */ }
      history.replaceState(null, "", "/portal#/dashboard"); return false;
    }
    if (/(confirmation_token|email_change_token)=/.test(h)) {
      try { const id = await identity(); const res = await id.handleAuthCallback(); history.replaceState(null, "", "/portal");
        void res; }
      catch (e) { history.replaceState(null, "", "/portal"); signIn("That link has expired. Ask for a new one."); return true; }
    }
    return false;
  }

  // ---------- Reports & feedback ----------
  // Who can see: only the admin and the independent reviewer. Anyone named in a report is hidden from it.
  const LEVEL = {
    feedback: { label: "Feedback or idea", c: "l-1" }, unhappy: { label: "Something was not right", c: "l-2" },
    serious: { label: "Serious concern", c: "l-3" }, "child-risk": { label: "Child may be at risk", c: "l-4" }
  };
  const RSTATUS = { open: "Received", looking: "Looking into it", closed: "Closed" };
  const fbWorry = r => r.type === "feedback" && (r.asked === "yes" || r.safe === "no" || r.respectful === "no" || r.overall <= 2);
  const stars = n => `<span class="pt-stars" aria-label="${n} out of 5">${"★".repeat(n)}<i>${"★".repeat(5 - n)}</i></span>`;
  function visitFeedbackHTML(s) {
    const r = D.reports.find(x => x.type === "feedback" && x.ref === s.id);
    if (!r) return s.status === "visit" ? `<section class="pt-card pt-soft"><h2>Visit feedback</h2><p class="pt-sub">After the visit, the requester gets a short "How did we do?" form. Their answers show here, and go to the safeguarding lead, not to the visitor.</p></section>` : "";
    return `<section class="pt-card ${fbWorry(r) ? "pt-warn" : "pt-soft"}"><h2>Visit feedback ${stars(r.overall)}</h2>
      <p class="pt-fb">Respectful: <b>${esc(r.respectful)}</b> · Asked for anything: <b>${esc(r.asked)}</b> · Felt safe: <b>${esc(r.safe)}</b></p>
      ${r.comment ? `<p class="pt-desc">“${esc(r.comment)}”</p>` : ""}<a class="pt-more" href="#/reports/${r.id}">Open feedback →</a></section>`;
  }
  const repRow = r => {
    const title = r.type === "concern" ? r.about : `Visit feedback · ${esc((D.suggestions.find(s => s.id === r.ref) || {}).title || r.ref)}`;
    const tag = r.type === "concern" ? `<span class="pt-pill ${LEVEL[r.level].c}">${LEVEL[r.level].label}</span>` : `<span class="pt-pill ${fbWorry(r) ? "l-3" : "l-ok"}">${stars(r.overall)}</span>`;
    return `<li><a class="pt-row" href="#/reports/${r.id}">
      <span class="pt-row-main"><b>${title}</b><small>${r.type === "concern" ? (r.anonymous ? "Anonymous" : esc(r.name || "Named")) + (r.where ? " · " + esc(r.where) : "") : esc(r.kind === "day" ? "Project day" : "Visit")} · ${RSTATUS[r.status]}</small></span>
      <span class="pt-row-side">${tag}<time>${ago(r.received)}</time></span></a></li>`;
  };
  let rfilter = "open";
  function reports() {
    const list = D.reports.filter(r => rfilter === "all" || (rfilter === "open" ? r.status !== "closed" : rfilter === "concern" ? r.type === "concern" : r.type === "feedback"));
    const fb = D.reports.filter(r => r.type === "feedback"), avg = fb.length ? (fb.reduce((t, r) => t + r.overall, 0) / fb.length).toFixed(1) : "–";
    return `
      <header class="pt-head"><div><p class="pt-kicker">Reports &amp; feedback</p><h1>Safety and trust</h1>
        <p class="pt-sub">Concerns from the website and feedback after every visit and project day.</p></div></header>
      <p class="pt-private">${svg(ICON.team, 16)} Only the admin and the independent reviewer can see this screen. Anyone named in a report never sees it.</p>
      <section class="pt-stats">
        <div class="pt-stat s1"><b>${D.reports.filter(r => r.status !== "closed").length}</b><span>Open</span></div>
        <div class="pt-stat st2"><b>${D.reports.filter(r => r.type === "concern").length}</b><span>Concerns</span></div>
        <div class="pt-stat st1"><b>${avg}</b><span>Average visit rating</span></div>
        <div class="pt-stat st3"><b>${fb.filter(fbWorry).length}</b><span>Worrying answers</span></div>
      </section>
      <div class="pt-tools"><div class="pt-chips" role="group" aria-label="Show">${[["open", "Open"], ["concern", "Concerns"], ["feedback", "Feedback"], ["all", "All"]].map(([k, l]) => `<button type="button" data-rf="${k}" aria-pressed="${rfilter === k}">${l}</button>`).join("")}</div></div>
      <ul class="pt-list big">${list.map(repRow).join("") || `<li class="pt-empty">Nothing open. All reports have been closed.</li>`}</ul>`;
  }
  function reportDetail(id) {
    const r = D.reports.find(x => x.id === id);
    if (!r) return `<p>Not found. <a href="#/reports">Back</a></p>`;
    const steps = ["open", "looking", "closed"].map((k, j, a) => `<li class="${a.indexOf(r.status) > j ? "done" : r.status === k ? "now" : ""}"><i></i><span>${RSTATUS[k]}</span></li>`).join("");
    const what = r.type === "concern" ? `
        <h2>What they told us</h2><p class="pt-desc">${esc(r.what)}</p>
        <dl class="pt-facts"><div><dt>How serious</dt><dd>${LEVEL[r.level].label}</dd></div><div><dt>About</dt><dd>${esc(r.about)}</dd></div>
          ${r.where ? `<div><dt>Where</dt><dd>${esc(r.where)}</dd></div>` : ""}<div><dt>From</dt><dd>${r.anonymous ? "Anonymous" : esc(r.name || "")}${r.reach ? `<br><a href="mailto:${esc(r.reach)}">${esc(r.reach)}</a>` : ""}</dd></div></dl>`
      : `<h2>Their answers ${stars(r.overall)}</h2>
        <dl class="pt-facts"><div><dt>Respectful and kind</dt><dd>${esc(r.respectful)}</dd></div><div><dt>Asked for money, gifts or favours</dt><dd>${esc(r.asked)}</dd></div>
          <div><dt>Felt safe and comfortable</dt><dd>${esc(r.safe)}</dd></div><div><dt>About</dt><dd>${esc((D.suggestions.find(s => s.id === r.ref) || {}).title || r.ref)}</dd></div></dl>
        ${r.comment ? `<p class="pt-desc" style="margin-top:14px">“${esc(r.comment)}”</p>` : ""}`;
    const serious = r.type === "concern" && (r.level === "serious" || r.level === "child-risk");
    return `
      <a class="pt-back" href="#/reports">‹ Reports &amp; feedback</a>
      <header class="pt-head"><div><p class="pt-kicker">${r.type === "concern" ? "Concern" : "Feedback"} ${esc(r.id)} · received ${ago(r.received)}</p>
        <h1>${r.type === "concern" ? esc(r.about) : "Feedback after a visit"}</h1></div></header>
      <ol class="pt-howto">${steps}</ol>
      ${(r.named || []).length ? `<p class="pt-private">${svg(ICON.team, 16)} Hidden from ${esc(r.named.join(", "))}, who ${r.named.length > 1 ? "are" : "is"} named in this.</p>` : ""}
      <div class="pt-detail">
        <section class="pt-card ${fbWorry(r) || serious ? "pt-warn" : ""}">${what}</section>
        <div class="pt-col">
          <section class="pt-card"><h2>Action</h2><div class="pt-actions">
            ${r.status === "open" ? `<button class="pt-btn" data-ra="looking">Pick up and look into it</button>` : ""}
            ${r.status !== "closed" ? `<label class="pt-field">Outcome (shown to the person if they left contact)<textarea data-outcome rows="3" placeholder="What we found and what we did"></textarea></label><button class="pt-btn ghost" data-ra="closed">Close with this outcome</button>` : `<p class="pt-sub"><b>Outcome:</b> ${esc(r.outcome || "Closed. Thank you shared with the team.")}</p><button class="pt-btn ghost" data-ra="open">Reopen</button>`}
            ${r.type === "concern" ? `<button class="pt-btn ghost danger" data-ra="escalate">Escalate to the authorities</button><p class="pt-sub">For a child at risk: call the National Child Protection Authority (1929) or the police (119), then record it here.</p>` : ""}
          </div></section>
          <section class="pt-card"><h2>Private log <span class="pt-count">${r.log.length}</span></h2>
            <ul class="pt-notes">${r.log.map(n => `<li><span class="pt-av">${esc(initials(n.by))}</span><div><b>${esc(n.by)}</b> <time>${ago(n.at)}</time><p>${esc(n.text)}</p></div></li>`).join("") || `<li class="pt-empty">Nothing logged yet.</li>`}</ul>
            <form class="pt-note-form"><textarea rows="2" placeholder="Add to the private log" aria-label="Add to the log"></textarea><button class="pt-btn" type="submit">Add</button></form></section>
        </div>
      </div>`;
  }
  function wireReports() { app.querySelectorAll("[data-rf]").forEach(b => b.onclick = () => { rfilter = b.dataset.rf; render(); }); }
  function wireReport(id) {
    const r = D.reports.find(x => x.id === id); if (!r) return;
    const log = t => r.log.push({ by: D.user.name, at: NOW.toISOString(), text: t });
    app.querySelectorAll("[data-ra]").forEach(b => b.onclick = () => {
      const a = b.dataset.ra;
      if (a === "escalate") { log("Escalated to the authorities."); toast("Escalation logged (demo)"); render(); return; }
      if (a === "closed") { const o = app.querySelector("[data-outcome]").value.trim(); if (!o) { toast("Write the outcome first"); return; } r.outcome = o; log("Closed: " + o); }
      if (a === "looking") log("Picked up and looking into it.");
      if (a === "open") log("Reopened.");
      r.status = a; render(); toast(RSTATUS[a] + " (demo)");
    });
    app.querySelector(".pt-note-form").onsubmit = e => { e.preventDefault(); const t = e.target.querySelector("textarea").value.trim(); if (!t) return; log(t); render(); };
  }

  // ---------- Projects ----------
  // Same rules as the website: the stage and the ring come from the facts on the project.
  const STAGE = { 1: ["Initiated", "st-1"], 2: ["Activated", "st-2"], 3: ["Impact", "st-3"] };
  function ringSteps(p) {
    const b = budget(p), n = stageNum(p);
    if (n === 1) return [["Visited and verified", p.verified ? 1 : 0, "verified"], ["Budgeted", b.goal > 0 ? 1 : 0, null], ["Funded", b.goal ? Math.min(1, b.raised / b.goal) : 0, null]];
    if (n === 2) return [["Date confirmed", p.date_set ? 1 : 0, null], ["Place and transport booked", p.booked ? 1 : 0, null], ["Volunteers ready", p.volunteers ? 1 : 0, null],
      ...(p.steps || []).filter(x => x && x.name).map((x, k) => [x.name, x.done ? 1 : 0, "step:" + k])];
    const ex = (p.expectations || []).filter(x => x && x.text);
    return [["The day happened", 1, null], ["Story shared", (p.updates || []).length || p.story ? 1 : 0, null], ["Money reported", (p.budget || []).some(x => x && x.item) ? 1 : 0, null],
      ["Expectations reviewed", ex.length ? ex.filter(x => x.result).length / ex.length : 0, null]];
  }
  const ringPct = p => { const st = ringSteps(p); return Math.round(st.reduce((t, x) => t + x[1], 0) / st.length * 100); };
  const ringLabel = p => ({ 1: "Activating", 2: "Preparing the day", 3: "Delivered" })[stageNum(p)];
  const ringSVG = (pct, size = 44) => `<svg class="pt-ring" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><circle cx="20" cy="20" r="16" pathLength="100" class="tr"/><circle cx="20" cy="20" r="16" pathLength="100" class="fl" stroke-dasharray="${pct} 100" transform="rotate(-90 20 20)"/></svg>`;
  const cover = p => p.cover ? `<img src="${esc(p.cover)}" alt="" loading="lazy">` : `<span class="pt-nocover">No picture yet</span>`;
  const nextStep = p => { const st = ringSteps(p).find(x => x[1] < 1); return st ? st[0] : stageNum(p) === 2 ? "Ready for the day" : "All done"; };
  let pfilter = "all";
  function projects() {
    const list = P.filter(p => pfilter === "all" || String(stageNum(p)) === pfilter);
    const c = n => P.filter(p => stageNum(p) === n).length;
    return `
      <header class="pt-head"><div><p class="pt-kicker">Projects</p><h1>All projects</h1>
        <p class="pt-sub">A project's stage moves by itself: verified and fully funded makes it Activated.</p></div>
        <button type="button" class="pt-btn" data-newp>+ New project</button></header>
      <div class="pt-tools"><div class="pt-chips" role="group" aria-label="Show">${[["all", "All", P.length], ["1", "Initiated", c(1)], ["2", "Activated", c(2)], ["3", "Impact", c(3)]].map(([k, l, n]) => `<button type="button" data-pf="${k}" aria-pressed="${pfilter === k}">${l} <b>${n}</b></button>`).join("")}</div></div>
      <ul class="pt-list big">${list.map(p => `<li><a class="pt-row pt-prow" href="#/projects/${esc(p.slug)}">
        <span class="pt-thumb">${cover(p)}</span>
        <span class="pt-row-main"><b>${esc(p.title)}</b><small>${esc(p.theme || "")}${p.city ? " · " + esc(p.city) : ""} · Next: ${esc(nextStep(p))}</small></span>
        <span class="pt-row-side"><span class="pt-pill ${STAGE[stageNum(p)][1]}">${STAGE[stageNum(p)][0]}</span><span class="pt-pct">${ringSVG(ringPct(p), 30)}<b>${ringPct(p)}%</b></span></span></a></li>`).join("") || `<li class="pt-empty">No projects here yet.</li>`}</ul>`;
  }
  function wireProjects() {
    app.querySelectorAll("[data-pf]").forEach(b => b.onclick = () => { pfilter = b.dataset.pf; render(); });
    app.querySelector("[data-newp]").onclick = () => toast("New projects start from a verified suggestion (Suggestions → Turn into a project).");
  }

  let etab = "details";
  const CATS = ["Trips & Events", "Livelihood", "Education"], CITIES = ["Kilinochchi", "Batticaloa", "Jaffna", "Kandy"];
  function editor(slug) {
    const p = P.find(x => x.slug === slug);
    if (!p) return `<p>Not found. <a href="#/projects">Back to projects</a></p>`;
    const n = stageNum(p), b = budget(p), pct = ringPct(p), lines = (p.budget || []);
    const sum = lines.reduce((t, x) => t + num(x.amount), 0);
    const field = (label, inner, hint = "") => `<label class="pt-field">${label}${inner}${hint ? `<small>${hint}</small>` : ""}</label>`;
    const tabs = [["details", "Details"], ["story", "Story"], ["budget", "Budget"], ["checklist", "Checklist"], ["sponsors", "Sponsors"], ["impact", "Expected impact"]];
    const panes = {
      details: `
        <div class="pt-cover">${cover(p)}<button type="button" class="pt-btn ghost" data-demo="Choose a picture from your phone (demo)">Change picture</button></div>
        ${field("Title", `<input data-f="title" value="${esc(p.title)}" maxlength="90">`)}
        <div class="pt-2">${field("Category", `<select data-f="theme">${CATS.map(c => `<option ${p.theme === c ? "selected" : ""}>${c}</option>`).join("")}</select>`)}
          ${field("City", `<select data-f="city"><option value="">Choose</option>${CITIES.map(c => `<option ${p.city === c ? "selected" : ""}>${c}</option>`).join("")}</select>`)}</div>
        <div class="pt-2">${field("Place", `<input data-f="location" value="${esc(p.location || "")}" placeholder="e.g. Casuarina Beach, Karainagar">`)}
          ${field("Who it reaches", `<input data-f="reach" value="${esc(p.reach || "")}" placeholder="e.g. About 25 children">`)}</div>
        ${field("Short summary", `<textarea data-f="summary" rows="3" maxlength="240">${esc(p.summary || "")}</textarea>`, "Shown on the project card. One or two sentences.")}`,
      story: `
        ${field("The story", `<textarea data-f="story" rows="14">${esc(p.story || "")}</textarea>`, "Use ## for a heading and **bold** for bold. Shown on the Story tab of the project page.")}`,
      budget: `
        <p class="pt-sub" style="margin:0 0 10px">${n === 1 ? "Estimated costs. Shown as the breakdown on the project's Budget tab." : n === 2 ? "The plan for the money. Visitors only see the total and Fully funded." : "Real costs after the day. Shown as Where the money went."}</p>
        <ul class="pt-lines">${lines.map((x, k) => `<li><input data-bl="${k}" data-k="item" value="${esc(x.item)}" aria-label="What"><span class="pt-money"><i>$</i><input data-bl="${k}" data-k="amount" value="${esc(x.amount)}" inputmode="decimal" aria-label="Amount"></span><button type="button" class="pt-x" data-delbl="${k}" aria-label="Remove line">✕</button></li>`).join("")}</ul>
        <button type="button" class="pt-btn ghost" data-addbl>+ Add a line</button>
        <p class="pt-total"><span>${n === 3 ? "Total spent" : "Total"}</span><b>${money(sum)}</b></p>
        ${field("Budget goal", `<span class="pt-money"><i>$</i><input data-f="goal" value="${esc(p.goal || sum || "")}" inputmode="decimal"></span>`, sum && num(p.goal) && num(p.goal) !== sum ? `The lines add up to ${money(sum)}. <button type="button" class="pt-link" data-goalsum>Use ${money(sum)}</button>` : "Usually the same as the total of the lines.")}`,
      checklist: `
        <p class="pt-sub" style="margin:0 0 10px">${n === 1 ? "Before a project can be Activated it must be visited and verified, and fully funded." : n === 2 ? 'What has to be ready before the day. These also tick themselves from <a href="#/day/' + esc(p.slug) + '">Day preparation</a>.' : "After the day: these fill in from the story, costs and expectations."}</p>
        <ul class="pt-checks">${ringSteps(p).map(([name, done, key]) => `<li class="${done >= 1 ? "done" : done > 0 ? "part" : ""}">
          ${key ? `<label><input type="checkbox" data-ck="${key}" ${done >= 1 ? "checked" : ""}> <span>${esc(name)}</span></label>` : `<span class="pt-auto"><i>${done >= 1 ? "✓" : done > 0 ? Math.round(done * 100) + "%" : "–"}</i>${esc(name)}</span><small>${name === "Funded" ? "From received pledges" : name === "Budgeted" ? "From the Budget tab" : n === 2 ? '<a href="#/day/' + esc(p.slug) + '">From Day preparation</a>' : "Automatic"}</small>`}</li>`).join("")}</ul>
        ${n === 2 ? `<form class="pt-addstep"><input placeholder="Add a step, e.g. Permission letter from the home" aria-label="New step"><button class="pt-btn ghost" type="submit">Add</button></form>` : ""}`,
      sponsors: `
        <ul class="pt-spons">${(p.funders || []).map(f => `<li><span class="pt-av">${esc(initials(f.name))}</span><b>${esc(f.name)}</b><em>${money(num(f.amount))}</em></li>`).join("") || `<li class="pt-empty">No pledges yet.</li>`}</ul>
        <p class="pt-total"><span>Pledged</span><b>${money(b.raised)} of ${money(b.goal)}</b></p>
        <p class="pt-sub">Received pledges only. <a href="#/sponsors">Record or confirm pledges →</a></p>`,
      impact: `
        <p class="pt-sub" style="margin:0 0 10px">${n === 3 ? "Mark each one after the day. Visitors see the result." : "What the organizers expect the day to achieve. Closed with a tick after the day."}</p>
        <ul class="pt-exp">${(p.expectations || []).map((x, k) => `<li><input data-ex="${k}" value="${esc(x.text)}" aria-label="Expectation">${n === 3 ? `<select data-exr="${k}" aria-label="Result"><option value="">Not reviewed</option>${[["met", "Met"], ["partly", "Partly met"], ["not", "Not met"]].map(([v, l]) => `<option value="${v}" ${x.result === v ? "selected" : ""}>${l}</option>`).join("")}</select>` : ""}<button type="button" class="pt-x" data-delex="${k}" aria-label="Remove">✕</button></li>`).join("")}</ul>
        <button type="button" class="pt-btn ghost" data-addex>+ Add an expectation</button>`
    };
    return `
      <a class="pt-back" href="#/projects">‹ All projects</a>
      <header class="pt-head"><div><p class="pt-kicker">${p.isNew ? "New project · from suggestion " + esc(p.fromSuggestion) : "Project editor"}</p><h1>${esc(p.title)}</h1>
        <p><span class="pt-pill ${STAGE[n][1]}">${STAGE[n][0]}</span> <span class="pt-sub">${p.published === false || p.isNew ? "Draft · not on the website yet" : "On the website"}</span></p></div>
        <div class="pt-actions-row"><a class="pt-btn ghost" href="/projects/${esc(p.slug)}" target="_blank" rel="noopener">View ↗</a><button type="button" class="pt-btn" data-publish>${p.isNew ? "Publish" : "Save changes"}</button></div></header>
      <ol class="pt-howto">${[1, 2, 3].map(k => `<li class="${k < n ? "done" : k === n ? "now" : ""}"><i></i><span>${STAGE[k][0]}</span></li>`).join("")}</ol>
      <div class="pt-edit">
        <div>
          <div class="pt-etabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${etab === k}" data-et="${k}">${l}</button>`).join("")}</div>
          <section class="pt-card pt-epane">${panes[etab]}</section>
        </div>
        <aside class="pt-preview">
          <p class="pt-kicker">Live preview</p>
          <div class="pt-pcard"><span class="pt-pcover">${cover(p)}</span><div><small>${esc((p.theme || "").toUpperCase())}</small><b>${esc(p.title)}</b><p>${esc(p.summary || "")}</p></div></div>
          <div class="pt-card pt-ringcard"><h2>${ringLabel(p)}</h2><div class="pt-ringrow">${ringSVG(pct, 92)}<b class="pt-ringn">${pct}%</b></div>
            <ul>${ringSteps(p).map(([name, d]) => `<li class="${d >= 1 ? "done" : ""}"><span>${esc(name)}</span><b>${d >= 1 ? "✓" : d > 0 ? Math.round(d * 100) + "%" : "–"}</b></li>`).join("")}</ul></div>
          <div class="pt-card"><h2>Budget</h2><p class="pt-big"><b>${money(b.goal)}</b> <span>${n === 1 ? `· ${b.goal ? Math.round(b.raised / b.goal * 100) : 0}% funded` : "✓ Fully funded"}</span></p></div>
        </aside>
      </div>`;
  }
  function wireEditor(slug) {
    const p = P.find(x => x.slug === slug); if (!p) return;
    const before = stageNum(p);
    const after = () => { const n = stageNum(p); if (n !== before) toast(`Stage changed: now ${STAGE[n][0]}`); render(); };
    const keep = el => { const sel = el.dataset.f ? `[data-f="${el.dataset.f}"]` : null; return sel; };
    app.querySelectorAll("[data-et]").forEach(b => b.onclick = () => { etab = b.dataset.et; render(); });
    app.querySelectorAll("[data-f]").forEach(el => el.onchange = () => { p[el.dataset.f] = el.dataset.f === "goal" ? num(el.value) : el.value; after(); });
    app.querySelectorAll("[data-bl]").forEach(el => el.onchange = () => { const x = p.budget[+el.dataset.bl]; x[el.dataset.k] = el.dataset.k === "amount" ? num(el.value) : el.value; render(); });
    app.querySelectorAll("[data-delbl]").forEach(b => b.onclick = () => { p.budget.splice(+b.dataset.delbl, 1); render(); });
    const ab = app.querySelector("[data-addbl]"); if (ab) ab.onclick = () => { (p.budget = p.budget || []).push({ item: "", amount: 0 }); render(); const l = app.querySelectorAll('[data-k="item"]'); if (l.length) l[l.length - 1].focus(); };
    const gs = app.querySelector("[data-goalsum]"); if (gs) gs.onclick = () => { p.goal = p.budget.reduce((t, x) => t + num(x.amount), 0); after(); };
    app.querySelectorAll("[data-ck]").forEach(c => c.onchange = () => { const k = c.dataset.ck; if (k.startsWith("step:")) p.steps[+k.slice(5)].done = c.checked; else p[k] = c.checked; after(); });
    const as = app.querySelector(".pt-addstep"); if (as) as.onsubmit = e => { e.preventDefault(); const v = e.target.querySelector("input").value.trim(); if (!v) return; (p.steps = p.steps || []).push({ name: v, done: false }); render(); };
    app.querySelectorAll("[data-ex]").forEach(el => el.onchange = () => { p.expectations[+el.dataset.ex].text = el.value; render(); });
    app.querySelectorAll("[data-exr]").forEach(el => el.onchange = () => { p.expectations[+el.dataset.exr].result = el.value; render(); });
    app.querySelectorAll("[data-delex]").forEach(b => b.onclick = () => { p.expectations.splice(+b.dataset.delex, 1); render(); });
    const ae = app.querySelector("[data-addex]"); if (ae) ae.onclick = () => { (p.expectations = p.expectations || []).push({ text: "" }); render(); const l = app.querySelectorAll("[data-ex]"); if (l.length) l[l.length - 1].focus(); };
    app.querySelectorAll("[data-demo]").forEach(b => b.onclick = () => toast(b.dataset.demo));
    app.querySelector("[data-publish]").onclick = () => { if (p.isNew) { p.isNew = false; p.published = true; render(); toast("Published to the website (demo)"); } else toast("Saved (demo)"); };
    void keep;
  }

  // ---------- Sponsors & pledges ----------
  // A pledge counts toward a project's funding only once the money is marked received.
  const fmtD = iso => iso ? new Date(iso + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
  const projOf = slug => P.find(p => p.slug === slug) || { title: slug, slug };
  function syncFunders(slug) { // the project's funders = its received pledges
    const p = P.find(x => x.slug === slug); if (!p) return;
    p.funders = D.pledges.filter(x => x.project === slug && x.status === "received").map(x => ({ name: x.public ? x.name : "Anonymous", amount: x.amount }));
  }
  // "I'd like to give" (SURESH, 12 Nov 2026): no money is taken on the website. Each person here asked to give;
  // a volunteer replies to them personally (bank details only in that reply) and marks what happened.
  // Open Books (25 Nov 2026): the same country list as the Be the smile form.
  const ASK_COUNTRIES = ["Sri Lanka", "Canada", "United Kingdom", "Australia", "New Zealand", "United States", "Switzerland", "Norway", "Sweden", "Denmark", "Germany", "France",
    "Netherlands", "Italy", "India", "Singapore", "Malaysia", "United Arab Emirates", "Qatar", "Saudi Arabia", "Kuwait", "Japan", "Somewhere else"];
  const ASK_ST = { new: ["New", "amber"], replied: ["Replied", "blue"], received: ["Gift received", "green"], closed: ["Closed", "gray"] };
  function asksHTML() {
    if (!ASKS) return "";
    const open = ASKS.filter(x => x.status === "new" || x.status === "replied"), done = ASKS.filter(x => x.status === "received" || x.status === "closed");
    const what = x => x.kind === "member" ? "a gift every month" : x.project ? projOf(x.project).title : "the Raavanaa Fund";
    const reach = c => /@/.test(c) ? `<a href="mailto:${esc(c)}">${esc(c)}</a>` : `<a href="tel:${esc(c.replace(/[^\d+]/g, ""))}">${esc(c)}</a>`;
    const row = x => { const st = ASK_ST[x.status] || ASK_ST.new, t = x.tribute; return `<li class="pt-pl pt-ask ${esc(x.status)}">
        <span class="pt-av">${esc(initials(x.name))}</span>
        <span class="pt-row-main"><b>${esc(x.name)} <span class="pt-pill ${st[1]}">${st[0]}</span></b>
          <small>${esc(x.id)} · ${fmtDay(String(x.at))} · ${reach(String(x.contact || ""))}${x.lang === "ta" ? " · wrote in Tamil" : ""}</small>
          <small><b>${esc(x.amount || "Amount not said")}</b> for ${esc(what(x))}${t ? ` · ${esc(t.words)} ${esc(t.name)}${t.note ? ` (“${esc(t.note)}”)` : ""}${t.day ? ` · remind every year before ${esc(t.day)}` : ""}` : ""}${x.moment ? ` · family page /m/${esc(x.moment)}` : ""}</small>
          <small class="pt-ask-from">Giving from <select data-acountry="${esc(x.id)}" aria-label="Country">${["", ...ASK_COUNTRIES, ...(x.country && !ASK_COUNTRIES.includes(x.country) ? [x.country] : [])].map(c => `<option value="${esc(c)}"${c === (x.country || "") ? " selected" : ""}>${c ? esc(c) : "Not said"}</option>`).join("")}</select>${x.status === "received" && x.receivedOn ? ` · received ${fmtDay(x.receivedOn)}` : ""}</small>
          <small>List the gift as: <b>${x.listing === "own" && x.listAs ? "“" + esc(x.listAs) + "”" : x.listing === "anonymous" ? "Anonymous" : x.listing === "name" ? esc(x.name) + ", without the amount" : esc(x.name) + ", with the amount"}</b></small>
          ${x.message ? `<small class="pt-ask-msg">“${esc(x.message)}”</small>` : ""}
          ${x.by && x.status !== "new" ? `<small>${st[0]} · ${esc(x.by)}${x.handledAt ? " · " + fmtDay(String(x.handledAt)) : ""}</small>` : ""}</span>
        <span class="pt-row-side">${x.status === "new" ? `<button type="button" class="pt-btn sm" data-ask="${esc(x.id)}" data-to="replied">I have replied</button>` : ""}${x.status === "replied" ? `<button type="button" class="pt-btn sm" data-ask="${esc(x.id)}" data-to="received">Gift received</button>` : ""}${x.status === "new" || x.status === "replied" ? `<button type="button" class="pt-btn ghost sm" data-ask="${esc(x.id)}" data-to="closed">Close</button>` : `${x.status === "received" ? `<button type="button" class="pt-btn ghost sm" data-ask="${esc(x.id)}" data-to="closed">Close</button>` : ""}<button type="button" class="pt-btn ghost sm" data-ask="${esc(x.id)}" data-to="new">Reopen</button>`}</span></li>`; };
    return `<section class="pt-card pt-asks"><h2>People who want to give <span class="pt-count">${open.length}</span></h2>
      <p class="pt-sub">From the “I'd like to give” form on the website. Reply to each person yourself, from the official email or by WhatsApp, and send bank details only in that reply. When the gift arrives, mark it here and add it to the project's sponsors, listed the way the giver asked.</p>
      ${open.length ? `<ul class="pt-list big">${open.map(row).join("")}</ul>` : `<p class="pt-sub"><b>Nobody is waiting for a reply.</b></p>`}
      ${done.length ? `<details class="pt-asks-done"><summary>Finished (${done.length})</summary><ul class="pt-list big">${done.map(row).join("")}</ul></details>` : ""}</section>`;
  }
  function handHTML() {
    if (FOFF === null) return "";
    const list = P.filter(p => (HAND[p.slug] || []).length);
    const offOf = (slug, f) => FOFF.find(x => x.slug === slug && x.name === f.name && +x.amount === f.amount);
    return `<section class="pt-card pt-asks pt-hand"><h2>Sponsors added by hand</h2>
      <p class="pt-sub">These are written into the project by the team. <b>Remove</b> takes one off the website at once: the % bar, “Still needed” and the money page all follow. <b>Put back</b> brings it back. Gifts from the Be the smile form are in the list above (use <b>Close</b> there).</p>
      ${list.length ? list.map(p => { const b = budget(p), q = b.goal ? Math.min(100, Math.round(b.raised / b.goal * 100)) : 0; return `<h3 class="pt-h2" style="margin:14px 0 6px">${esc(p.title)} <small class="pt-sub" style="margin:0">· now ${q}% funded</small></h3>
        <ul class="pt-list big">${HAND[p.slug].map(f => { const o = offOf(p.slug, f); return `<li class="pt-pl${o ? " closed" : ""}">
          <span class="pt-av">${esc(initials(f.name))}</span>
          <span class="pt-row-main"><b>${esc(f.name)}${o ? ' <span class="pt-pill gray">Removed</span>' : ""}</b>${o ? `<small>Taken off by ${esc(o.by)} · ${fmtDay(String(o.at))}</small>` : ""}</span>
          <span class="pt-row-side"><b class="pt-amt">${esc(p.currency || "$")}${Math.round(f.amount).toLocaleString("en-US")}</b>${ME && ME.admin ? (o ? `<button type="button" class="pt-btn ghost sm" data-fback="${o.id}">Put back</button>` : `<button type="button" class="pt-btn ghost sm" data-foff="${esc(p.slug)}" data-fname="${esc(f.name)}" data-famt="${f.amount}">Remove</button>`) : ""}</span></li>`; }).join("")}</ul>`; }).join("")
      : `<p class="pt-sub"><b>No sponsors added by hand right now.</b></p>`}</section>`;
  }
  let sview = "pledges";
  function sponsors() {
    const recv = D.pledges.filter(x => x.status === "received"), wait = D.pledges.filter(x => x.status === "pledged");
    const tot = a => a.reduce((t, x) => t + num(x.amount), 0);
    const people = {}; D.pledges.forEach(x => { const k = x.name; (people[k] = people[k] || { name: k, total: 0, n: 0, projects: new Set(), contact: x.contact }); people[k].total += x.status === "received" ? num(x.amount) : 0; people[k].n++; people[k].projects.add(projOf(x.project).title); });
    const open = P.filter(p => stageNum(p) === 1 && budget(p).goal > 0);
    const row = x => { const p = projOf(x.project); return `<li class="pt-pl ${x.status}">
        <span class="pt-av">${esc(initials(x.name))}</span>
        <span class="pt-row-main"><b>${esc(x.name)}${x.public ? "" : ' <small class="pt-tag">Anonymous on site</small>'}</b><small>${esc(p.title)} · pledged ${fmtD(x.pledged)}${x.status === "received" ? ` · received ${fmtD(x.received)} by ${esc(x.method)}` : ""}</small></span>
        <span class="pt-row-side"><b class="pt-amt">${money(x.amount)}</b>${x.status === "pledged"
          ? `<button type="button" class="pt-btn sm" data-recv="${x.id}">Mark received</button>`
          : x.thanked ? `<span class="pt-pill st-1">✓ Thanked</span>` : `<button type="button" class="pt-btn ghost sm" data-thank="${x.id}">Send thank-you</button>`}</span></li>`; };
    return `
      <header class="pt-head"><div><p class="pt-kicker">Sponsors &amp; pledges</p><h1>Sponsors &amp; pledges</h1>
        <p class="pt-sub">A pledge counts toward a project only when the money is marked received.</p></div>
        <button type="button" class="pt-btn" data-newpl>+ Record a pledge</button></header>
      ${asksHTML()}
      ${handHTML()}
      <section class="pt-stats">
        <div class="pt-stat st1"><b>${money(tot(recv))}</b><span>Received</span></div>
        <div class="pt-stat st2"><b>${money(tot(wait))}</b><span>Waiting to receive</span></div>
        <div class="pt-stat s1"><b>${Object.keys(people).length}</b><span>Sponsors</span></div>
        <div class="pt-stat st3"><b>${money(open.reduce((t, p) => t + Math.max(0, budget(p).goal - budget(p).raised), 0))}</b><span>Still needed</span></div>
      </section>
      <form class="pt-card pt-plform" id="pt-plform" hidden>
        <h2>Record a pledge</h2>
        ${open.length ? "" : `<p class="pt-sub" style="margin:0 0 10px">No Initiated project is waiting for money right now. Pledges can be recorded once a project has a budget.</p>`}
        <div class="pt-2">
          <label class="pt-field">Project<select name="project" required>${open.map(p => `<option value="${esc(p.slug)}">${esc(p.title)} · ${money(Math.max(0, budget(p).goal - budget(p).raised))} needed</option>`).join("")}</select></label>
          <label class="pt-field">Sponsor<input name="name" list="pt-sponsor-names" required placeholder="Family, person or group"><datalist id="pt-sponsor-names">${Object.keys(people).map(n => `<option value="${esc(n)}">`).join("")}</datalist></label>
          <label class="pt-field">Amount<span class="pt-money"><i>$</i><input name="amount" inputmode="decimal" required></span></label>
          <label class="pt-field">Email or phone<input name="contact" placeholder="For the thank-you and receipt"></label>
        </div>
        <label class="pt-check"><input type="checkbox" name="public" checked><span>Show their name on the website (otherwise "Anonymous")</span></label>
        <label class="pt-check"><input type="checkbox" name="received"><span>Money already received</span></label>
        <div class="pt-actions-row" style="margin-top:12px"><button class="pt-btn" type="submit" ${open.length ? "" : "disabled"}>Save pledge</button><button class="pt-btn ghost" type="button" data-cancelpl>Cancel</button></div>
      </form>
      <div class="pt-tools"><div class="pt-chips" role="group" aria-label="Show">${[["pledges", "Pledges"], ["sponsors", "Sponsors"], ["projects", "By project"]].map(([k, l]) => `<button type="button" data-sv="${k}" aria-pressed="${sview === k}">${l}</button>`).join("")}</div></div>
      ${sview === "pledges" ? `
        ${wait.length ? `<h2 class="pt-h2">Waiting to receive <span class="pt-count">${wait.length}</span></h2><ul class="pt-list big">${wait.map(row).join("")}</ul>` : ""}
        <h2 class="pt-h2">Received <span class="pt-count">${recv.length}</span></h2><ul class="pt-list big">${recv.map(row).join("")}</ul>`
      : sview === "sponsors" ? `<ul class="pt-list big">${Object.values(people).sort((a, b) => b.total - a.total).map(x => `<li class="pt-pl"><span class="pt-av">${esc(initials(x.name))}</span>
          <span class="pt-row-main"><b>${esc(x.name)}</b><small>${[...x.projects].map(esc).join(" · ")}${x.contact ? " · " + esc(x.contact) : ""}</small></span>
          <span class="pt-row-side"><b class="pt-amt">${money(x.total)}</b><small class="pt-sub" style="margin:0">${x.n} pledge${x.n > 1 ? "s" : ""}</small></span></li>`).join("")}</ul>`
      : `<div class="pt-grid">${P.filter(p => budget(p).goal > 0).map(p => { const b = budget(p), q = Math.min(100, Math.round(b.raised / b.goal * 100)), pend = tot(wait.filter(x => x.project === p.slug)); return `<section class="pt-card">
          <h2><a href="#/projects/${esc(p.slug)}">${esc(p.title)}</a> <span class="pt-pill ${STAGE[stageNum(p)][1]}">${STAGE[stageNum(p)][0]}</span></h2>
          <p class="pt-big"><b>${money(b.raised)}</b> <span>of ${money(b.goal)}</span></p>
          <div class="pt-bar pt-bar2"><i style="width:${q}%"></i>${pend ? `<i class="pend" style="width:${Math.min(100 - q, Math.round(pend / b.goal * 100))}%"></i>` : ""}</div>
          <p class="pt-sub">${q}% received${pend ? ` · ${money(pend)} waiting` : ""}${b.raised >= b.goal * 0.995 ? " · fully funded" : ""}</p></section>`; }).join("")}</div>`}`;
  }
  function wireSponsors() {
    app.querySelectorAll("[data-foff],[data-fback]").forEach(b => b.onclick = async () => {
      if (b.dataset.foff && !confirm(`Take ${b.dataset.fname} off the website? The % goes down at once. You can put them back later.`)) return;
      b.disabled = true;
      try {
        const r = b.dataset.foff ? await api("/api/portal/funders", { method: "POST", body: JSON.stringify({ slug: b.dataset.foff, name: b.dataset.fname, amount: +b.dataset.famt }) })
          : await api(`/api/portal/funders/${b.dataset.fback}`, { method: "DELETE" });
        FOFF = r.removed || []; applyOff(); render(); toast(b.dataset.foff ? "Removed from the website" : "Put back on the website");
      } catch (e) { toast(e.message || "Could not save"); b.disabled = false; }
    });
    app.querySelectorAll("[data-ask]").forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { const r = await api(`/api/portal/pledges/${encodeURIComponent(b.dataset.ask)}`, { method: "PATCH", body: JSON.stringify({ status: b.dataset.to }) }); ASKS = r.pledges; render(); toast("Saved"); }
      catch (e) { toast(e.message || "Could not save"); b.disabled = false; }
    });
    app.querySelectorAll("[data-acountry]").forEach(sel => sel.onchange = async () => {
      sel.disabled = true;
      try { const r = await api(`/api/portal/pledges/${encodeURIComponent(sel.dataset.acountry)}`, { method: "PATCH", body: JSON.stringify({ country: sel.value }) }); ASKS = r.pledges; render(); toast("Country saved"); }
      catch (e) { toast(e.message || "Could not save"); sel.disabled = false; }
    });
    app.querySelectorAll("[data-sv]").forEach(b => b.onclick = () => { sview = b.dataset.sv; render(); });
    const form = app.querySelector("#pt-plform");
    app.querySelector("[data-newpl]").onclick = () => { form.hidden = false; form.querySelector("[name=name]").focus(); };
    app.querySelector("[data-cancelpl]").onclick = () => { form.hidden = true; };
    form.onsubmit = e => {
      e.preventDefault(); const f = new FormData(form), amt = num(f.get("amount")); if (!amt) { toast("Enter an amount"); return; }
      const today = NOW.toISOString().slice(0, 10), rec = !!f.get("received");
      const p = projOf(f.get("project")), before = stageNum(p);
      D.pledges.unshift({ id: "pl-" + Date.now(), project: f.get("project"), name: String(f.get("name")).trim(), amount: amt, status: rec ? "received" : "pledged", pledged: today, received: rec ? today : "", method: rec ? "e-Transfer" : "", contact: String(f.get("contact") || ""), public: !!f.get("public"), thanked: false });
      if (rec) syncFunders(p.slug);
      render(); toast(stageNum(p) !== before ? `${p.title} is now Activated` : rec ? "Pledge saved as received (demo)" : "Pledge saved (demo)");
    };
    app.querySelectorAll("[data-recv]").forEach(b => b.onclick = () => {
      const x = D.pledges.find(y => y.id === b.dataset.recv), p = projOf(x.project), before = stageNum(p);
      x.status = "received"; x.received = NOW.toISOString().slice(0, 10); x.method = "e-Transfer"; syncFunders(x.project);
      const bb = budget(p); render();
      toast(stageNum(p) !== before ? `${p.title} is now Activated` : bb.raised >= bb.goal * 0.995 && !p.verified ? "Fully funded. It becomes Activated once the visit is verified." : "Marked received (demo)");
    });
    app.querySelectorAll("[data-thank]").forEach(b => b.onclick = () => { D.pledges.find(y => y.id === b.dataset.thank).thanked = true; render(); toast("Thank-you sent (demo)"); });
  }

  // ---------- Day preparation ----------
  // Everything for an Activated project's day. Date, transport and volunteers tick the project's checklist by themselves.
  const dayOf = slug => D.days[slug] || (D.days[slug] = { date: "", meet: "", place: "", back: "", transport: { what: "", who: "", phone: "", booked: false }, needed: 4, volunteers: [], consent: { children: 0, forms: 0 }, packing: [], plan: [] });
  function syncDay(p) {
    const d = dayOf(p.slug);
    p.date_set = !!d.date; p.booked = !!d.transport.booked;
    p.volunteers = d.volunteers.filter(v => v.ok).length >= d.needed;
  }
  const daysTo = iso => Math.round((new Date(iso + "T12:00") - NOW) / 864e5);
  let dsel = null;
  function dayPrep(slug) {
    const list = P.filter(p => stageNum(p) === 2);
    if (!list.length) return `<header class="pt-head"><div><p class="pt-kicker">Day preparation</p><h1>Day preparation</h1></div></header><p class="pt-empty">No Activated projects right now. A project appears here once it is verified and fully funded.</p>`;
    const p = list.find(x => x.slug === (slug || dsel)) || list[0]; dsel = p.slug;
    const d = dayOf(p.slug); syncDay(p);
    const okV = d.volunteers.filter(v => v.ok).length, packed = d.packing.filter(x => x.done).length;
    const ready = [["Date and times set", !!d.date], ["Transport booked", !!d.transport.booked], [`Volunteers confirmed (${okV}/${d.needed})`, okV >= d.needed],
      [`Consent forms (${d.consent.forms}/${d.consent.children})`, d.consent.children > 0 && d.consent.forms >= d.consent.children], [`Packing (${packed}/${d.packing.length})`, d.packing.length > 0 && packed === d.packing.length]];
    const allReady = ready.every(x => x[1]), left = d.date ? daysTo(d.date) : null;
    return `
      <header class="pt-head"><div><p class="pt-kicker">Day preparation</p><h1>${esc(p.title)}</h1>
        <p>${d.date ? `<span class="pt-pill ${allReady ? "st-1" : "st-2"}">${allReady ? "Ready for the day" : left >= 0 ? `In ${left} day${left === 1 ? "" : "s"}` : "Date passed"}</span> <span class="pt-sub">${new Date(d.date + "T12:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</span>` : `<span class="pt-pill st-2">No date yet</span>`}</p></div>
        ${list.length > 1 ? `<select class="pt-sel" data-dsel aria-label="Project">${list.map(x => `<option value="${esc(x.slug)}" ${x === p ? "selected" : ""}>${esc(x.title)}</option>`).join("")}</select>` : ""}</header>
      <div class="pt-readybar">${ready.map(([l, ok]) => `<span class="${ok ? "ok" : ""}"><i>${ok ? "✓" : "•"}</i>${l}</span>`).join("")}</div>
      <div class="pt-grid">
        <section class="pt-card"><h2>When and where</h2>
          <div class="pt-2"><label class="pt-field">Date<input type="date" data-d="date" value="${esc(d.date)}"></label>
          <label class="pt-field">Meeting place<input data-d="place" value="${esc(d.place)}"></label>
          <label class="pt-field">Meet at<input type="time" data-d="meet" value="${esc(d.meet)}"></label>
          <label class="pt-field">Back by<input type="time" data-d="back" value="${esc(d.back)}"></label></div></section>
        <section class="pt-card"><h2>Transport</h2>
          <div class="pt-2"><label class="pt-field">Vehicle<input data-t="what" value="${esc(d.transport.what)}" placeholder="e.g. Van, 30 seats"></label>
          <label class="pt-field">Driver<input data-t="who" value="${esc(d.transport.who)}"></label>
          <label class="pt-field">Driver's phone<input data-t="phone" value="${esc(d.transport.phone)}" inputmode="tel"></label></div>
          <label class="pt-check"><input type="checkbox" data-tbook ${d.transport.booked ? "checked" : ""}><span>Booked and paid</span></label></section>
        <section class="pt-card"><h2>Volunteers <span class="pt-count">${okV}/${d.needed} confirmed</span></h2>
          <ul class="pt-vols">${d.volunteers.map((v, k) => `<li><span class="pt-av">${esc(initials(v.name))}</span><span class="pt-row-main"><b>${esc(v.name)}</b><small>${esc(v.role)}</small></span>
            <button type="button" class="pt-pill ${v.ok ? "st-1" : "st-2"} pt-pillbtn" data-vok="${k}">${v.ok ? "✓ Confirmed" : "Waiting"}</button><button type="button" class="pt-x" data-vdel="${k}" aria-label="Remove">✕</button></li>`).join("")}</ul>
          <form class="pt-addvol"><select name="who" aria-label="Team member">${D.team.map(t => `<option>${esc(t)}</option>`).join("")}</select><input name="role" placeholder="Role, e.g. Water safety" aria-label="Role"><button class="pt-btn ghost" type="submit">Add</button></form>
          <label class="pt-field" style="margin:10px 0 0">Volunteers needed<input type="number" min="1" max="30" data-need value="${d.needed}" style="max-width:90px"></label></section>
        <section class="pt-card"><h2>Children and consent</h2>
          <p class="pt-sub" style="margin:0 0 10px">Only numbers here. Names and forms stay with the home or school.</p>
          <div class="pt-2"><label class="pt-field">Children coming<input type="number" min="0" data-c="children" value="${d.consent.children}"></label>
          <label class="pt-field">Consent forms received<input type="number" min="0" data-c="forms" value="${d.consent.forms}"></label></div>
          <div class="pt-bar"><i style="width:${d.consent.children ? Math.min(100, Math.round(d.consent.forms / d.consent.children * 100)) : 0}%;background:#1f7a47"></i></div></section>
        <section class="pt-card"><h2>Packing list <span class="pt-count">${packed}/${d.packing.length}</span></h2>
          <ul class="pt-pack">${d.packing.map((x, k) => `<li><label class="pt-check"><input type="checkbox" data-pk="${k}" ${x.done ? "checked" : ""}><span>${esc(x.t)}</span></label></li>`).join("")}</ul>
          <form class="pt-addline"><input placeholder="Add an item" aria-label="New item"><button class="pt-btn ghost" type="submit">Add</button></form></section>
        <section class="pt-card"><h2>Plan for the day</h2>
          <ol class="pt-plan">${d.plan.map((x, k) => `<li><time>${esc(x.at)}</time><span>${esc(x.t)}</span><button type="button" class="pt-x" data-pdel="${k}" aria-label="Remove">✕</button></li>`).join("")}</ol>
          <form class="pt-addplan"><input type="time" name="at" aria-label="Time"><input name="t" placeholder="What happens" aria-label="What happens"><button class="pt-btn ghost" type="submit">Add</button></form>
          <button type="button" class="pt-btn ghost" data-share style="margin-top:10px">Share the plan with the team</button></section>
      </div>`;
  }
  function wireDay() {
    const sel = app.querySelector("[data-dsel]"); if (sel) sel.onchange = () => { dsel = sel.value; render(); };
    if (!dsel) return; const p = P.find(x => x.slug === dsel); if (!p) return; const d = dayOf(p.slug);
    const after = msg => { syncDay(p); render(); if (msg) toast(msg); };
    app.querySelectorAll("[data-d]").forEach(el => el.onchange = () => { d[el.dataset.d] = el.value; after(); });
    app.querySelectorAll("[data-t]").forEach(el => el.onchange = () => { d.transport[el.dataset.t] = el.value; after(); });
    app.querySelector("[data-tbook]").onchange = e => { d.transport.booked = e.target.checked; after(e.target.checked ? "Transport booked (demo)" : ""); };
    app.querySelectorAll("[data-vok]").forEach(b => b.onclick = () => { const v = d.volunteers[+b.dataset.vok]; v.ok = !v.ok; after(); });
    app.querySelectorAll("[data-vdel]").forEach(b => b.onclick = () => { d.volunteers.splice(+b.dataset.vdel, 1); after(); });
    app.querySelector(".pt-addvol").onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); d.volunteers.push({ name: f.get("who"), role: String(f.get("role") || "Helper").trim() || "Helper", ok: false }); after("Asked to volunteer (demo)"); };
    app.querySelector("[data-need]").onchange = e => { d.needed = Math.max(1, num(e.target.value)); after(); };
    app.querySelectorAll("[data-c]").forEach(el => el.onchange = () => { d.consent[el.dataset.c] = num(el.value); after(); });
    app.querySelectorAll("[data-pk]").forEach(c => c.onchange = () => { d.packing[+c.dataset.pk].done = c.checked; after(); });
    app.querySelector(".pt-addline").onsubmit = e => { e.preventDefault(); const v = e.target.querySelector("input").value.trim(); if (v) { d.packing.push({ t: v, done: false }); after(); } };
    app.querySelectorAll("[data-pdel]").forEach(b => b.onclick = () => { d.plan.splice(+b.dataset.pdel, 1); after(); });
    app.querySelector(".pt-addplan").onsubmit = e => { e.preventDefault(); const f = new FormData(e.target), t = String(f.get("t") || "").trim(); if (!t) return; d.plan.push({ at: f.get("at") || "", t }); d.plan.sort((a, b) => String(a.at).localeCompare(String(b.at))); after(); };
    app.querySelector("[data-share]").onclick = () => toast("Plan sent to the volunteers by email (demo)");
  }

  // ---------- Close the day ----------
  // After the day: what happened, real costs, expectations, the story and pictures. Publishing moves the project to Impact.
  const CL = {};
  const clOf = p => CL[p.slug] || (CL[p.slug] = {
    step: 0, happened: true, children: (dayOf(p.slug).consent || {}).children || "", volunteers: (dayOf(p.slug).volunteers || []).filter(v => v.ok).length || "", families: "", incident: false, notes: "",
    costs: (p.budget || []).map(x => ({ item: x.item, plan: num(x.amount), real: num(x.amount), receipt: false })), leftover: "next",
    exp: (p.expectations || []).map(x => ({ text: x.text, result: x.result || "", note: x.note || "" })),
    title: "", story: "", photos: 0, consent: false, video: "", feedback: true, thank: true
  });
  const CSTEPS = ["The day", "Real costs", "Expectations", "Story & pictures", "Publish"];
  let csel = null;
  function closeDay(slug) {
    const list = P.filter(p => stageNum(p) === 2);
    if (!list.length) return `<header class="pt-head"><div><p class="pt-kicker">Close the day</p><h1>Close the day</h1></div></header><p class="pt-empty">No Activated projects to close. Closed projects are under Impact.</p>`;
    const p = list.find(x => x.slug === (slug || csel)) || list[0]; csel = p.slug;
    const c = clOf(p), d = dayOf(p.slug), future = d.date && daysTo(d.date) > 0;
    const spent = c.costs.reduce((t, x) => t + num(x.real), 0), planned = budget(p).goal || c.costs.reduce((t, x) => t + num(x.plan), 0), diff = planned - spent;
    const done = [c.happened && num(c.children) > 0, c.costs.length > 0 && c.costs.every(x => x.receipt), c.exp.every(x => x.result), c.story.trim().length > 40 && (!c.photos || c.consent), true];
    const pane = [
      `<h2>How did the day go?</h2>
       <label class="pt-check"><input type="checkbox" data-c="happened" ${c.happened ? "checked" : ""}><span>The day happened as planned</span></label>
       <div class="pt-2" style="margin-top:10px">
         <label class="pt-field">Children who came<input type="number" min="0" data-c="children" value="${esc(c.children)}"></label>
         <label class="pt-field">Volunteers who came<input type="number" min="0" data-c="volunteers" value="${esc(c.volunteers)}"></label>
         <label class="pt-field">Families or carers<input type="number" min="0" data-c="families" value="${esc(c.families)}"></label></div>
       <label class="pt-field">Anything the team should know<textarea rows="3" data-c="notes" placeholder="Short notes for the team (not shown on the website)">${esc(c.notes)}</textarea></label>
       <label class="pt-check"><input type="checkbox" data-c="incident" ${c.incident ? "checked" : ""}><span>Something went wrong or someone was hurt</span></label>
       ${c.incident ? `<p class="pt-private">This must be written up as a report so the safeguarding lead can follow it up. <a href="#/reports">Open Reports &amp; feedback →</a></p>` : ""}`,
      `<h2>What was really spent</h2>
       <p class="pt-sub" style="margin:0 0 10px">Planned against real. Tick when the receipt is kept. Visitors see the real costs as "Where the money went".</p>
       <div class="pt-costs"><div class="pt-costs-h"><span>Item</span><span>Planned</span><span>Real</span><span>Receipt</span></div>
       ${c.costs.map((x, k) => `<div class="pt-costs-r"><input data-ci="${k}" data-k="item" value="${esc(x.item)}" aria-label="Item"><span class="pt-planned">${money(x.plan)}</span><span class="pt-money"><i>$</i><input data-ci="${k}" data-k="real" value="${esc(x.real)}" inputmode="decimal" aria-label="Real cost"></span><label class="pt-rc"><input type="checkbox" data-rc="${k}" ${x.receipt ? "checked" : ""} aria-label="Receipt kept"></label></div>`).join("")}</div>
       <button type="button" class="pt-btn ghost" data-addcost>+ Add a cost</button>
       <p class="pt-total"><span>Total spent</span><b>${money(spent)} <small class="pt-sub">of ${money(planned)} raised</small></b></p>
       ${diff > 0 ? `<div class="pt-left"><b>${money(diff)} left over.</b> Where does it go?
         <label class="pt-check"><input type="radio" name="lo" value="next" ${c.leftover === "next" ? "checked" : ""}><span>To the next project (shown on the website)</span></label>
         <label class="pt-check"><input type="radio" name="lo" value="return" ${c.leftover === "return" ? "checked" : ""}><span>Returned to the sponsors</span></label></div>`
       : diff < 0 ? `<p class="pt-private">Spent ${money(-diff)} more than raised. Say who covered it in the team notes.</p>` : ""}`,
      `<h2>Did the day deliver?</h2>
       <p class="pt-sub" style="margin:0 0 10px">The organizers' expectations. Visitors see each result with a short note.</p>
       ${c.exp.length ? c.exp.map((x, k) => `<div class="pt-expc"><p>${esc(x.text)}</p>
         <div class="pt-seg" role="radiogroup">${[["met", "Met"], ["partly", "Partly"], ["not", "Not met"]].map(([v, l]) => `<button type="button" role="radio" aria-checked="${x.result === v}" class="r-${v}" data-er="${k}" data-v="${v}">${l}</button>`).join("")}</div>
         <input data-en="${k}" value="${esc(x.note)}" placeholder="Short note, e.g. what happened" aria-label="Note"></div>`).join("") : `<p class="pt-empty">No expectations were set for this project.</p>`}
       ${c.feedback ? `<p class="pt-sub">The organizers also get the "How did we do?" form today.</p>` : ""}`,
      `<h2>Tell the story</h2>
       <label class="pt-field">Headline<input data-c="title" value="${esc(c.title)}" placeholder="e.g. Twenty-five children saw the sea"></label>
       <label class="pt-field">What happened<textarea rows="7" data-c="story" placeholder="Who came, what they did, the moments to remember.">${esc(c.story)}</textarea><small>${c.story.trim().length < 40 ? "A few sentences at least." : "Looks good."}</small></label>
       <div class="pt-upload"><button type="button" class="pt-btn ghost" data-addph>+ Add pictures</button><span>${c.photos ? `${c.photos} picture${c.photos > 1 ? "s" : ""} added` : "No pictures yet"}</span></div>
       ${c.photos ? `<div class="pt-thumbs">${Array.from({ length: c.photos }, (_, k) => `<span style="background-image:url(${esc(p.cover || "")})"><i>${k + 1}</i></span>`).join("")}</div>
       <label class="pt-check"><input type="checkbox" data-c="consent" ${c.consent ? "checked" : ""}><span>Every child who can be recognised has photo consent</span></label>` : ""}
       <label class="pt-field" style="margin-top:10px">Video link (YouTube)<input data-c="video" value="${esc(c.video)}" placeholder="https://youtu.be/..."></label>`,
      `<h2>Ready to publish</h2>
       <ul class="pt-sum">
         <li class="${done[0] ? "ok" : ""}"><b>${num(c.children) || "?"} children</b>, ${num(c.volunteers) || "?"} volunteers${num(c.families) ? `, ${num(c.families)} families` : ""}</li>
         <li class="${done[1] ? "ok" : ""}"><b>${money(spent)} spent</b> of ${money(planned)}${diff > 0 ? ` · ${money(diff)} ${c.leftover === "next" ? "to the next project" : "returned"}` : ""}${done[1] ? "" : " · receipts missing"}</li>
         <li class="${done[2] ? "ok" : ""}"><b>${c.exp.filter(x => x.result === "met").length} of ${c.exp.length}</b> expectations met</li>
         <li class="${done[3] ? "ok" : ""}"><b>Story</b> ${c.title ? "“" + esc(c.title) + "”" : "not written yet"}${c.photos ? ` · ${c.photos} pictures` : ""}</li></ul>
       <label class="pt-check"><input type="checkbox" data-c="thank" ${c.thank ? "checked" : ""}><span>Email the story to the sponsors with a thank-you</span></label>
       <label class="pt-check"><input type="checkbox" data-c="feedback" ${c.feedback ? "checked" : ""}><span>Send the organizers the "How did we do?" form</span></label>
       <button type="button" class="pt-btn" data-publishday ${done.slice(0, 4).every(Boolean) ? "" : "disabled"} style="margin-top:12px">Publish and move to Impact</button>
       ${done.slice(0, 4).every(Boolean) ? "" : `<p class="pt-sub">Finish the steps marked above first.</p>`}`
    ];
    return `
      <header class="pt-head"><div><p class="pt-kicker">Close the day</p><h1>${esc(p.title)}</h1>
        <p class="pt-sub">${d.date ? new Date(d.date + "T12:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) : ""}</p></div>
        ${list.length > 1 ? `<select class="pt-sel" data-csel aria-label="Project">${list.map(x => `<option value="${esc(x.slug)}" ${x === p ? "selected" : ""}>${esc(x.title)}</option>`).join("")}</select>` : ""}</header>
      ${future ? `<p class="pt-private">The day is in ${daysTo(d.date)} days. You can close it once it has happened (in this preview you can try it now).</p>` : ""}
      <ol class="pt-wiz">${CSTEPS.map((l, k) => `<li><button type="button" data-cs="${k}" class="${k === c.step ? "now" : done[k] && k < 4 ? "done" : ""}"><i>${done[k] && k < 4 ? "✓" : k + 1}</i><span>${l}</span></button></li>`).join("")}</ol>
      <section class="pt-card pt-wpane">${pane[c.step]}
        <div class="pt-wnav">${c.step ? `<button type="button" class="pt-btn ghost" data-cprev>‹ Back</button>` : "<span></span>"}${c.step < 4 ? `<button type="button" class="pt-btn" data-cnext>Next ›</button>` : ""}</div></section>`;
  }
  function wireClose() {
    const sel = app.querySelector("[data-csel]"); if (sel) sel.onchange = () => { csel = sel.value; render(); };
    const p = P.find(x => x.slug === csel); if (!p || stageNum(p) !== 2) return; const c = clOf(p);
    const nums = ["children", "volunteers", "families"];
    app.querySelectorAll("[data-c]").forEach(el => el.onchange = () => { const k = el.dataset.c; c[k] = el.type === "checkbox" ? el.checked : nums.includes(k) ? num(el.value) : el.value; render(); });
    app.querySelectorAll("[data-cs]").forEach(b => b.onclick = () => { c.step = +b.dataset.cs; render(); });
    const nx = app.querySelector("[data-cnext]"); if (nx) nx.onclick = () => { c.step++; render(); window.scrollTo(0, 0); };
    const pv = app.querySelector("[data-cprev]"); if (pv) pv.onclick = () => { c.step--; render(); window.scrollTo(0, 0); };
    app.querySelectorAll("[data-ci]").forEach(el => el.onchange = () => { const x = c.costs[+el.dataset.ci]; x[el.dataset.k] = el.dataset.k === "real" ? num(el.value) : el.value; render(); });
    app.querySelectorAll("[data-rc]").forEach(el => el.onchange = () => { c.costs[+el.dataset.rc].receipt = el.checked; render(); });
    const ac = app.querySelector("[data-addcost]"); if (ac) ac.onclick = () => { c.costs.push({ item: "", plan: 0, real: 0, receipt: false }); render(); };
    app.querySelectorAll('input[name="lo"]').forEach(r => r.onchange = () => { c.leftover = r.value; render(); });
    app.querySelectorAll("[data-er]").forEach(b => b.onclick = () => { c.exp[+b.dataset.er].result = b.dataset.v; render(); });
    app.querySelectorAll("[data-en]").forEach(el => el.onchange = () => { c.exp[+el.dataset.en].note = el.value; });
    const ph = app.querySelector("[data-addph]"); if (ph) ph.onclick = () => { c.photos = Math.min(12, c.photos + 3); render(); toast("Pictures added (demo)"); };
    const pub = app.querySelector("[data-publishday]"); if (pub) pub.onclick = () => {
      const d = dayOf(p.slug);
      p.status = "Complete";
      p.budget = c.costs.filter(x => x.item).map(x => ({ item: x.item, amount: num(x.real) }));
      p.expectations = c.exp.map(x => ({ text: x.text, result: x.result, note: x.note }));
      p.impact = [{ value: String(num(c.children)), label: "children" }, ...(num(c.families) ? [{ value: String(num(c.families)), label: "families" }] : []), { value: String(num(c.volunteers)), label: "volunteers" }];
      p.updates = [{ date: d.date || NOW.toISOString().slice(0, 10), title: c.title || "The day", body: c.story }, ...(p.updates || [])];
      D.activity.unshift({ at: NOW.toISOString(), text: `${p.title} closed and moved to Impact` });
      location.hash = `#/projects/${p.slug}`; toast(`Published: ${p.title} is now under Impact (demo)`);
    };
  }

  // ---------- People (community database) ----------
  // Adults only, and only with their consent. Children are never stored here.
  const ROLES = ["Sponsor", "Volunteer", "Organizer", "Trusted contact", "Subscriber", "Team"];
  const RCLS = { Sponsor: "r-sp", Volunteer: "r-vo", Organizer: "r-or", "Trusted contact": "r-tc", Subscriber: "r-su", Team: "r-te" };
  let pefilter = "All", pequery = "", peopen = null;
  function historyOf(x) { // what this person has done, from the other screens
    const h = [];
    D.pledges.filter(y => y.name === x.name).forEach(y => h.push([y.pledged, `Pledged ${money(y.amount)} to ${projOf(y.project).title}${y.status === "received" ? " · received" : " · waiting"}`]));
    Object.entries(D.days).forEach(([slug, d]) => d.volunteers.filter(v => v.name === x.name || x.name.startsWith(v.name + " ")).forEach(v => h.push([d.date, `Volunteer (${v.role}) · ${projOf(slug).title}`])));
    D.suggestions.filter(s2 => s2.contact === x.name).forEach(s2 => h.push([s2.received.slice(0, 10), `Suggested: ${s2.title}`]));
    h.push([x.joined, `Joined · ${x.how}`]);
    return h.sort((a, b) => String(b[0]).localeCompare(String(a[0])));
  }
  function people() {
    const q = pequery.toLowerCase();
    const list = D.people.filter(x => (pefilter === "All" || x.roles.includes(pefilter)) && (!q || (x.name + " " + x.city + " " + x.how).toLowerCase().includes(q)));
    const cnt = r => D.people.filter(x => x.roles.includes(r)).length, post = D.people.filter(x => x.consent.post).length;
    return `
      <header class="pt-head"><div><p class="pt-kicker">People</p><h1>Our community</h1>
        <p class="pt-sub">Everyone who has given, volunteered, suggested a project or signed up. Adults only, and only with their consent.</p></div>
        <div class="pt-actions-row"><button type="button" class="pt-btn ghost" data-export>Download list</button><button type="button" class="pt-btn" data-addpe>+ Add a person</button></div></header>
      <section class="pt-stats">
        <div class="pt-stat st1"><b>${D.people.length}</b><span>People</span></div>
        <div class="pt-stat st2"><b>${cnt("Sponsor")}</b><span>Sponsors</span></div>
        <div class="pt-stat s1"><b>${cnt("Volunteer")}</b><span>Volunteers</span></div>
        <div class="pt-stat st3"><b>${post}</b><span>Get the Raavanaa Post</span></div>
      </section>
      <form class="pt-card pt-plform" id="pt-peform" hidden>
        <h2>Add a person</h2>
        <div class="pt-2">
          <label class="pt-field">Name<input name="name" required></label>
          <label class="pt-field">Email or phone<input name="contact"></label>
          <label class="pt-field">City<input name="city" placeholder="e.g. Toronto, Jaffna"></label>
          <label class="pt-field">How they found us<select name="how"><option>Bowling night</option><option>Friend of a member</option><option>Website</option><option>Visit</option><option>Event</option></select></label>
          <label class="pt-field">Language<select name="lang"><option>English</option><option>Tamil</option></select></label>
        </div>
        <div class="pt-rolepick">${ROLES.filter(r => r !== "Team").map(r => `<label><input type="checkbox" name="roles" value="${r}"><span class="pt-role ${RCLS[r]}">${r}</span></label>`).join("")}</div>
        <label class="pt-check"><input type="checkbox" name="ok" required><span>They agreed that we keep their details to contact them about Raavanaa</span></label>
        <label class="pt-check"><input type="checkbox" name="post"><span>They want the monthly Raavanaa Post</span></label>
        <div class="pt-actions-row" style="margin-top:12px"><button class="pt-btn" type="submit">Save</button><button class="pt-btn ghost" type="button" data-cancelpe>Cancel</button></div>
      </form>
      <div class="pt-tools">
        <div class="pt-chips" role="group" aria-label="Show">${["All", ...ROLES].map(r => `<button type="button" data-pe="${r}" aria-pressed="${pefilter === r}">${r}${r !== "All" ? ` <b>${cnt(r)}</b>` : ""}</button>`).join("")}</div>
        <input class="pt-search" type="search" placeholder="Search name, city or how they found us" value="${esc(pequery)}" aria-label="Search people">
      </div>
      <ul class="pt-list big">${list.map(x => `<li class="pt-person ${peopen === x.id ? "open" : ""}">
        <button type="button" class="pt-row" data-peo="${x.id}" aria-expanded="${peopen === x.id}">
          <span class="pt-av">${esc(initials(x.name))}</span>
          <span class="pt-row-main"><b>${esc(x.name)}</b><small>${esc(x.city)} · ${esc(x.how)}${x.lang === "Tamil" ? " · தமிழ்" : ""}</small></span>
          <span class="pt-roles">${x.roles.map(r => `<span class="pt-role ${RCLS[r]}">${r}</span>`).join("")}</span></button>
        ${peopen === x.id ? `<div class="pt-pdetail">
          <dl class="pt-facts"><div><dt>Contact</dt><dd>${x.contact ? esc(x.contact) : "Not given"}</dd></div><div><dt>Joined</dt><dd>${fmtD(x.joined)}</dd></div>
            <div><dt>May we contact them</dt><dd>${x.consent.contact ? "Yes" : "No"}</dd></div><div><dt>Raavanaa Post</dt><dd><label class="pt-check"><input type="checkbox" data-post="${x.id}" ${x.consent.post ? "checked" : ""}><span>${x.consent.post ? "Subscribed" : "Not subscribed"}</span></label></dd></div></dl>
          <h3 class="pt-h2">History</h3><ul class="pt-feed">${historyOf(x).map(([d2, t]) => `<li><time>${fmtD(d2)}</time><span>${esc(t)}</span></li>`).join("")}</ul>
          <div class="pt-actions-row" style="margin-top:10px">${x.contact && x.consent.contact ? `<a class="pt-btn ghost sm" href="${/@/.test(x.contact) ? "mailto:" : "tel:"}${esc(x.contact.replace(/\s/g, ""))}">Contact</a>` : ""}<button type="button" class="pt-btn ghost danger sm" data-forget="${x.id}">Delete their details</button></div>
        </div>` : ""}</li>`).join("") || `<li class="pt-empty">Nobody matches.</li>`}</ul>`;
  }
  function wirePeople() {
    app.querySelectorAll("[data-pe]").forEach(b => b.onclick = () => { pefilter = b.dataset.pe; render(); });
    const q = app.querySelector(".pt-search");
    q.oninput = () => { pequery = q.value.trim(); const pos = q.selectionStart; render(); const n = app.querySelector(".pt-search"); n.focus(); n.setSelectionRange(pos, pos); };
    app.querySelectorAll("[data-peo]").forEach(b => b.onclick = () => { peopen = peopen === b.dataset.peo ? null : b.dataset.peo; render(); });
    app.querySelectorAll("[data-post]").forEach(c => c.onchange = () => { D.people.find(x => x.id === c.dataset.post).consent.post = c.checked; render(); });
    app.querySelectorAll("[data-forget]").forEach(b => b.onclick = () => { if (!confirm("Delete this person's details? Their pledges stay in the accounts under their name.")) return; D.people = D.people.filter(x => x.id !== b.dataset.forget); peopen = null; render(); toast("Details deleted (demo)"); });
    const form = app.querySelector("#pt-peform");
    app.querySelector("[data-addpe]").onclick = () => { form.hidden = false; form.querySelector("[name=name]").focus(); };
    app.querySelector("[data-cancelpe]").onclick = () => { form.hidden = true; };
    form.onsubmit = e => { e.preventDefault(); const f = new FormData(form); const roles = f.getAll("roles"); if (!roles.length) { toast("Pick at least one role"); return; }
      D.people.unshift({ id: "pe-" + Date.now(), name: String(f.get("name")).trim(), roles, city: String(f.get("city") || ""), contact: String(f.get("contact") || ""), joined: NOW.toISOString().slice(0, 10), how: f.get("how"), lang: f.get("lang"), consent: { contact: true, post: !!f.get("post") } });
      render(); toast("Person added (demo)"); };
    app.querySelector("[data-export]").onclick = () => toast("Downloads a spreadsheet of everyone who agreed to be contacted (demo)");
  }

  // ---------- Who sent what (SURESH 17 Dec 2026) ----------
  // Every request and project under the person who sent it: name, phone, email, how many, links to each.
  // Grouped by itself (same phone, email or name; a project made from a request goes with it). An admin can fix the
  // name, add a phone or email, or put a request or project with someone by hand (private table requester_people).
  // Admins only: contact details never leave the portal.
  let RQP = null, rqQ = "", rqOpen = null, rqF = "all", rqLastId = "";
  const rqName = v => String(v || "").toLowerCase().replace(/^(the|mr|mrs|ms|miss|dr|rev)\.?\s+/, "").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  const rqFirst = s => String(s.contact || "").split(/[,(]/)[0].trim();
  const rqPhones = t => (String(t || "").match(/\+?\d[\d\s-]{7,}\d/g) || []).map(p => p.trim());
  const rqEmails = t => (String(t || "").match(/[^\s@,;()<>]+@[^\s@,;()<>]+\.[a-z]{2,}/gi) || []).map(e => e.toLowerCase());
  const rqTel = p => String(p).replace(/\D/g, "").slice(-9);
  function rqGroups() {
    const S = D.suggestions || [], rows = (RQP && RQP.people) || [];
    const sBy = new Map(S.map(s => ["s:" + s.id, s])), pBy = new Map(P.map(p => ["p:" + p.slug, p]));
    const parent = {};
    const find = x => { if (parent[x] === undefined) parent[x] = x; while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
    const seen = {}; const link = (tok, key) => { if (!key || /^[ten]:$/.test(key)) return; if (seen[key]) join(seen[key], tok); else seen[key] = tok; };
    const nameKey = v => { const n = rqName(v); return n.length >= 4 ? "n:" + n : ""; };
    S.forEach(s => { const t = "s:" + s.id; find(t);
      const txt = [s.contact, s.reach, s.memberEmail].join(" ");
      rqEmails(txt).forEach(e => link(t, "e:" + e)); rqPhones(txt).forEach(p => { const k = rqTel(p); if (k.length === 9) link(t, "t:" + k); });
      link(t, nameKey(rqFirst(s)));
      if (s.project && pBy.has("p:" + s.project)) join(t, "p:" + s.project); });
    P.forEach(p => { const t = "p:" + p.slug; find(t);
      if (p.from_request && sBy.has("s:" + p.from_request)) join("s:" + p.from_request, t);
      const who = (p.people && p.people.requested_by) || p.submitted_by || "";
      if (who) link(t, nameKey(who)); else if (!p.from_request) link(t, "x:none"); });
    rows.forEach(r => { const m = (r.members || []).filter(x => sBy.has(x) || pBy.has(x)); m.slice(1).forEach(x => join(m[0], x)); });
    const groups = new Map();
    [...sBy.keys(), ...pBy.keys()].forEach(t => { const r = find(t); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(t); });
    return [...groups.values()].map(toks => {
      const reqs = toks.filter(t => sBy.has(t)).map(t => sBy.get(t)).sort((a, b) => String(b.received).localeCompare(String(a.received)));
      const projs = toks.filter(t => pBy.has(t)).map(t => pBy.get(t));
      const row = rows.find(r => (r.members || []).some(m => toks.includes(m))) || null;
      const projWho = projs.map(p => (p.people && p.people.requested_by) || p.submitted_by || "").find(Boolean) || "";
      const name = (row && row.name) || (reqs.map(rqFirst).find(Boolean)) || projWho.replace(/^The /, "") || "";
      const txt = reqs.map(s => [s.contact, s.reach].join(" ")).join(" ");
      const phones = [...new Map([...(row && row.phone ? [row.phone] : []), ...rqPhones(txt)].map(p => [rqTel(p), p])).values()];
      const emails = [...new Set([...(row && row.email ? [row.email.toLowerCase()] : []), ...rqEmails(txt), ...reqs.map(s => String(s.memberEmail || "").toLowerCase()).filter(Boolean)])];
      const dates = [...reqs.map(s => String(s.received || "").slice(0, 10)), ...projs.map(p => (p.people && p.people.requested_on) || "")].filter(Boolean).sort();
      return { key: toks.slice().sort()[0], toks, reqs, projs, row, name: name || (reqs.length ? "Not recorded" : "No sender recorded (older projects)"), phones, emails, first: dates[0] || "", last: dates[dates.length - 1] || "",
        unknown: !name && !phones.length && !emails.length };
    }).sort((a, b) => (a.unknown - b.unknown) || (b.reqs.length + b.projs.length) - (a.reqs.length + a.projs.length) || b.last.localeCompare(a.last));
  }
  // Reply to a sender (SURESH 18 Dec 2026): ready messages in English or Tamil, sent by WhatsApp or from request@raavanaa.org.
  let rqMsg = {};
  const rqTamil = g => g.reqs.some(s => /[\u0B80-\u0BFF]/.test(String(det(s).title || s.title) + " " + (s.description || "")));
  const RQ_TPL = {
    more: ["Ask for more details", (n, list, ta) => ta
      ? `வணக்கம் ${n},\n\nRaavanaa-விற்கு நீங்கள் அனுப்பிய கோரிக்கைக்கு நன்றி:\n${list}\n\nஇதை முன்னெடுத்துச் செல்ல இன்னும் சில விவரங்கள் தேவை:\n• என்ன தேவை, யாருக்காக (எத்தனை பிள்ளைகள், எந்த வகுப்புகள்)\n• பாடசாலை அல்லது இடம், அங்கு பொறுப்பானவர் (பெயர், தொலைபேசி)\n• ஏறக்குறைய எவ்வளவு செலவாகும், எப்போது தேவை\n• முடிந்தால் படங்கள் அல்லது ஒரு குரல் பதிவு\n\nஇந்தச் செய்திக்கே பதில் அனுப்பலாம்.\n\nநன்றி,\nRaavanaa குழு`
      : `Hello ${n},\n\nThank you for your request to Raavanaa:\n${list}\n\nTo take it forward, please send us a few more details:\n• What is needed, and for whom (how many children, which grades)\n• The school or place, and who is in charge there (name and phone)\n• Roughly how much it costs, and when it is needed\n• Photos or a voice note if you can\n\nYou can reply to this message.\n\nThank you,\nRaavanaa team`],
    call: ["Ask for a good time to call", (n, list, ta) => ta
      ? `வணக்கம் ${n},\n\nRaavanaa-விற்கு நீங்கள் அனுப்பிய கோரிக்கைக்கு நன்றி:\n${list}\n\nஇதைப் பற்றி உங்களுடன் கொஞ்சம் பேச விரும்புகிறோம். உங்களை அழைக்க வசதியான நாளும் நேரமும் எது?\n\nநன்றி,\nRaavanaa குழு`
      : `Hello ${n},\n\nThank you for your request to Raavanaa:\n${list}\n\nWe would like to talk with you about it. What is a good day and time to call you?\n\nThank you,\nRaavanaa team`],
    own: ["Write my own", (n, list, ta) => ta ? `வணக்கம் ${n},\n\n\n\nநன்றி,\nRaavanaa குழு` : `Hello ${n},\n\n\n\nThank you,\nRaavanaa team`],
  };
  function rqReplyState(g) {
    if (!rqMsg[g.key]) { const ta = rqTamil(g); rqMsg[g.key] = { ta, tpl: "more", refs: g.reqs.filter(s => stageOf(s) === "requested").map(s => s.id), text: "" }; if (!rqMsg[g.key].refs.length) rqMsg[g.key].refs = g.reqs.slice(0, 1).map(s => s.id); }
    const m = rqMsg[g.key];
    if (!m.text) { const first = String(g.name || "").replace(/\d+$/, "").split(/\s+/)[0] || "";
      const list = g.reqs.filter(s => m.refs.includes(s.id)).map(s => `• ${s.id}: ${det(s).title || s.title}`).join("\n") || g.projs.map(p => `• ${p.title}`).join("\n");
      m.text = RQ_TPL[m.tpl][1](first, list, m.ta); }
    return m;
  }
  function rqReplyHTML(g) {
    if (!g.phones.length && !g.emails.length) return `<section class="pt-card pt-rqreply"><h3 class="pt-h2">Reply</h3><p class="pt-sub">No phone or email on file. Add one in the form below first.</p></section>`;
    const m = rqReplyState(g);
    const past = g.reqs.flatMap(s => (s.notes || []).filter(n => /^Reply sent by /.test(n.text)).map(n => ({ ...n, ref: s.id })))
      .filter((n, i, a) => a.findIndex(x => x.at === n.at && x.text === n.text) === i).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const wa = p => `https://wa.me/${String(p).replace(/\D/g, "").replace(/^0/, "94")}?text=${encodeURIComponent(m.text)}`;
    return `<section class="pt-card pt-rqreply" data-rqreply="${esc(g.key)}"><h3 class="pt-h2">Reply to ${esc(g.name)}</h3>
      ${past.length ? `<p class="pt-sub"><b>Already sent:</b> ${past.slice(0, 3).map(n => `${esc(ago(n.at))} by ${esc(n.by)} (${/by email/.test(n.text) ? "email" : "WhatsApp"})`).join(" · ")}</p>` : ""}
      <div class="pt-chips">${Object.entries(RQ_TPL).map(([k, [l]]) => `<button type="button" aria-pressed="${m.tpl === k}" data-rqtpl="${k}">${l}</button>`).join("")}
        <button type="button" aria-pressed="${!m.ta}" data-rqlang="en">English</button><button type="button" aria-pressed="${m.ta}" data-rqlang="ta">தமிழ்</button></div>
      ${g.reqs.length > 1 ? `<div class="pt-rqrefs">${g.reqs.map(s => `<label class="pt-check"><input type="checkbox" data-rqref="${esc(s.id)}" ${m.refs.includes(s.id) ? "checked" : ""}><span>${esc(s.id)} · ${esc(det(s).title || s.title)}</span></label>`).join("")}</div>` : ""}
      <textarea class="pt-rqtext" rows="12" data-rqtext aria-label="Message">${esc(m.text)}</textarea>
      <div class="pt-actions-row" style="margin-top:10px">
        ${g.phones.map(p => `<a class="pt-btn" href="${esc(wa(p))}" target="_blank" rel="noopener" data-rqwa="${esc(p)}">Send on WhatsApp${g.phones.length > 1 ? " " + esc(p) : ""}</a>`).join("")}
        ${g.emails.map(e => `<button type="button" class="pt-btn ${g.phones.length ? "ghost" : ""}" data-rqmail="${esc(e)}">Email ${esc(e)}</button>`).join("")}
      </div>
      <p class="pt-sub">Email goes from request@raavanaa.org and their answer comes back there. WhatsApp opens on your phone with the message ready. Either way it is noted on ${m.refs.length === 1 ? "the request" : "each ticked request"}.</p></section>`;
  }
  function wireRqReply() {
    app.querySelectorAll("[data-rqreply]").forEach(box => {
      const key = box.dataset.rqreply, m = rqMsg[key]; if (!m) return;
      const g = () => rqGroups().find(x => x.key === key);
      const ta = box.querySelector("[data-rqtext]");
      ta.oninput = () => { m.text = ta.value; box.querySelectorAll("[data-rqwa]").forEach(a => a.href = `https://wa.me/${a.dataset.rqwa.replace(/\D/g, "").replace(/^0/, "94")}?text=${encodeURIComponent(m.text)}`); };
      box.querySelectorAll("[data-rqtpl]").forEach(b => b.onclick = () => { m.tpl = b.dataset.rqtpl; m.text = ""; render(); });
      box.querySelectorAll("[data-rqlang]").forEach(b => b.onclick = () => { m.ta = b.dataset.rqlang === "ta"; m.text = ""; render(); });
      box.querySelectorAll("[data-rqref]").forEach(c => c.onchange = () => { m.refs = [...box.querySelectorAll("[data-rqref]:checked")].map(x => x.dataset.rqref); m.text = ""; render(); });
      const log = async (channel, to) => { const r = await api("/api/portal/requesters/reply", { method: "POST", body: JSON.stringify({ channel, to, subject: m.ta ? "உங்கள் கோரிக்கை · Raavanaa" : "Your request to Raavanaa", text: m.text, refs: m.refs }) });
        const at = new Date().toISOString(), body = `Reply sent by ${channel === "email" ? "email to " + to : "WhatsApp to " + to}:\n${m.text}`;
        (D.suggestions || []).filter(s => m.refs.includes(s.id)).forEach(s => { (s.notes = s.notes || []).push({ by: ME ? ME.name : "You", at, text: body }); }); return r; };
      box.querySelectorAll("[data-rqwa]").forEach(a => a.onclick = () => { if (!LIVE) { toast("Demo: WhatsApp opens; nothing is noted"); return; } log("whatsapp", a.dataset.rqwa).then(() => { toast("Noted on the request"); render(); }).catch(e => toast(e.message || "Could not note it")); });
      box.querySelectorAll("[data-rqmail]").forEach(b => b.onclick = async () => {
        if (!LIVE) { toast("Demo: sign in as an admin to send"); return; }
        if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to send"; return; }
        b.disabled = true; b.textContent = "Sending…";
        try { await log("email", b.dataset.rqmail); toast("Email sent from request@raavanaa.org"); render(); } catch (e) { toast(e.message || "Could not send"); b.disabled = false; b.textContent = "Email " + b.dataset.rqmail; delete b.dataset.sure; } });
    });
  }
  function requesters(id) {
    const head = `<header class="pt-head"><div><p class="pt-kicker">Who sent what</p><h1>Requests by person</h1>
        <p class="pt-sub">Every request and project under the person who sent it, with how many they sent. Grouped by the same phone, email or name; fix a name or put a request with the right person below. Private: admins only.</p></div>`;
    if (LIVE && (!ME || !ME.admin)) return head + `</header><p class="pt-private">Only admins can see who sent what.</p>`;
    if (RQP === null) { loadRq(); return head + `</header><p class="pt-loading">Loading…</p>`; }
    if (MEMS === null) loadMembers();
    const G = rqGroups();
    // Everyone who signed in at /members (same accounts on the draft and on raavanaa.org): match them to senders by email.
    const MEM = (MEMS && MEMS.members) || [], memBy = new Map(MEM.map(m => [String(m.email || "").toLowerCase(), m]));
    G.forEach(g => { g.member = g.emails.map(e => memBy.get(e)).find(Boolean) || null;
      if (g.member && g.member.phone && !g.phones.length) g.phones = [g.member.phone];
      if (g.member && /^No.? (recorded|sender)/.test(g.name) && g.member.name) g.name = g.member.name; });
    const inG = new Set(G.filter(g => g.member).map(g => String(g.member.email).toLowerCase()));
    const quiet = MEM.filter(m => !inG.has(String(m.email || "").toLowerCase()) && (!rqQ.trim() || (m.name + " " + m.email + " " + (m.phone || "")).toLowerCase().includes(rqQ.trim().toLowerCase())));
    if (id && rqLastId !== id) { rqLastId = id; const g = G.find(x => x.toks.includes("s:" + id) || x.toks.includes("p:" + id)); if (g) rqOpen = g.key; }
    const q = rqQ.trim().toLowerCase();
    const list = G.filter(g => (rqF === "all" || (rqF === "many" ? g.reqs.length + g.projs.length > 1 : rqF === "nocontact" ? !g.phones.length && !g.emails.length : true))
      && (!q || [g.name, ...g.phones, ...g.emails, ...g.reqs.map(s => s.id + " " + (det(s).title || s.title) + " " + placeOf(s)), ...g.projs.map(p => p.title + " " + p.slug)].join(" ").toLowerCase().includes(q)));
    const nReq = (D.suggestions || []).length, many = G.filter(g => g.reqs.length + g.projs.length > 1).length;
    const chip = (k, l) => `<button type="button" aria-pressed="${rqF === k}" data-rqf="${k}">${l}</button>`;
    const dt = d => d ? new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
    const count = g => [g.reqs.length ? `${g.reqs.length} request${g.reqs.length === 1 ? "" : "s"}` : "", g.projs.length ? `${g.projs.length} project${g.projs.length === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ");
    const manual = g => new Set((g.row && g.row.members) || []);
    const others = g => [...(D.suggestions || []).filter(s => !g.toks.includes("s:" + s.id)).map(s => [`s:${s.id}`, `${s.id} · ${det(s).title || s.title}`]),
      ...P.filter(p => !g.toks.includes("p:" + p.slug)).map(p => [`p:${p.slug}`, `Project · ${p.title}`])];
    return head + `<div class="pt-actions-row"><button type="button" class="pt-btn ghost" data-rqcsv>Download list</button></div></header>
      ${LIVE ? "" : `<p class="pt-private">Demo: made-up example requests. Sign in as an admin to see the real people.</p>`}
      <section class="pt-stats">
        <div class="pt-stat st1"><b>${G.filter(g => !g.unknown).length}</b><span>People who sent</span></div>
        <div class="pt-stat st2"><b>${nReq}</b><span>Requests</span></div>
        <div class="pt-stat s1"><b>${P.length}</b><span>Projects</span></div>
        <div class="pt-stat st3"><b>${many}</b><span>Sent more than one</span></div>
      </section>
      <p class="pt-sub"><b>${MEM.length}</b> people have signed in at raavanaa.org/members${MEMS === null ? " (loading…)" : MEMS && MEMS.error ? ` (${esc(MEMS.error)})` : ""}: senders who signed in carry a <span class="pt-tag">Signed in</span> tag, and everyone who signed in but sent nothing yet is listed at the bottom.</p>
      <div class="pt-memtools"><input class="pt-search" type="search" placeholder="Search name, phone, email, S-number, place or project" aria-label="Search people" value="${esc(rqQ)}" data-rqq>
        <div class="pt-chips">${chip("all", "All")}${chip("many", "More than one")}${chip("nocontact", "No phone or email")}</div></div>
      <ul class="pt-list big pt-rqlist">${list.map(g => { const open = rqOpen === g.key, man = manual(g);
        return `<li class="pt-person ${open ? "open" : ""}">
        <button type="button" class="pt-row" data-rqo="${esc(g.key)}" aria-expanded="${open}">
          <span class="pt-av">${esc(initials(g.name) || "?")}</span>
          <span class="pt-row-main"><b>${esc(g.name)}</b>${g.member ? ' <small class="pt-tag">Signed in</small>' : ""}<small>${esc([...g.phones, ...g.emails].join(" · ") || "No phone or email on file")}</small></span>
          <span class="pt-row-side"><b class="pt-rqn">${g.reqs.length + g.projs.length}</b><small>${esc(count(g))}</small></span></button>
        ${open ? `<div class="pt-pdetail">
          <dl class="pt-facts">
            <div><dt>Phone</dt><dd>${g.phones.length ? g.phones.map(p => `<a href="tel:${esc(p.replace(/[^\d+]/g, ""))}">${esc(p)}</a> · <a href="https://wa.me/${esc(p.replace(/\D/g, "").replace(/^0/, "94"))}" target="_blank" rel="noopener">WhatsApp</a>`).join("<br>") : "Not given"}</dd></div>
            <div><dt>Email</dt><dd>${g.emails.length ? g.emails.map(e => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join("<br>") : "Not given"}</dd></div>
            <div><dt>First sent</dt><dd>${dt(g.first) || "–"}</dd></div><div><dt>Last sent</dt><dd>${dt(g.last) || "–"}</dd></div>
            ${g.row && g.row.note ? `<div><dt>Note</dt><dd>${esc(g.row.note)}</dd></div>` : ""}
          </dl>
          ${rqReplyHTML(g)}
          <h3 class="pt-h2">Requests (${g.reqs.length})</h3>
          ${g.reqs.length ? `<ul class="pt-feed pt-rqitems">${g.reqs.map(s => `<li><time>${dt(String(s.received).slice(0, 10))}</time><span><a href="#/suggestions/${esc(s.id)}"><b>${esc(s.id)}</b> · ${esc(det(s).title || s.title)}</a>
            <small>${esc(placeOf(s) || s.location || "")}${s.requestType === "referred" && s.incharge && s.incharge.name ? ` · person in charge: ${esc(s.incharge.name)}${s.incharge.phone ? " " + esc(s.incharge.phone) : ""}${s.incharge.email ? " " + esc(s.incharge.email) : ""}` : ""}</small>
            ${stagePill(s)}
            ${man.has("s:" + s.id) ? `<button type="button" class="pt-link" data-rqoff="s:${esc(s.id)}">Not theirs</button>` : ""}</span></li>`).join("")}</ul>` : `<p class="pt-sub">No request through the website or added by hand.</p>`}
          <h3 class="pt-h2">Projects (${g.projs.length})</h3>
          ${g.projs.length ? `<ul class="pt-feed pt-rqitems">${g.projs.map(p => `<li><time>${dt((p.people && p.people.requested_on) || "")}</time><span><a href="/projects/${esc(p.slug)}" target="_blank" rel="noopener"><b>${esc(p.title)}</b></a>
            <small>${p.review ? "Draft review page only, not on raavanaa.org yet" : "On raavanaa.org"}${p.from_request ? ` · from ${esc(p.from_request)}` : ""} · <a href="#/projects/${esc(p.slug)}">Open in portal</a></small>
            <span class="pt-pill ${STAGE[stageNum(p)][1]}">${STAGE[stageNum(p)][0]}</span>
            ${man.has("p:" + p.slug) ? `<button type="button" class="pt-link" data-rqoff="p:${esc(p.slug)}">Not theirs</button>` : ""}</span></li>`).join("")}</ul>` : `<p class="pt-sub">No project page yet.</p>`}
          <form class="pt-card pt-plform" data-rqsave="${esc(g.key)}">
            <h3 class="pt-h2">Name and contact</h3>
            <div class="pt-2">
              <label class="pt-field">Name<input name="name" maxlength="120" value="${esc((g.row && g.row.name) || (/^No.? (recorded|sender)/.test(g.name) ? "" : g.name))}"></label>
              <label class="pt-field">Phone<input name="phone" maxlength="60" inputmode="tel" value="${esc((g.row && g.row.phone) || "")}" placeholder="${esc(g.phones[0] || "e.g. 077 123 4567")}"></label>
              <label class="pt-field">Email<input name="email" type="email" maxlength="160" value="${esc((g.row && g.row.email) || "")}" placeholder="${esc(g.emails[0] || "name@example.com")}"></label>
              <label class="pt-field">Note<input name="note" maxlength="1000" value="${esc((g.row && g.row.note) || "")}" placeholder="e.g. Assistant Principal; sent a letter"></label>
            </div>
            <label class="pt-field">Also from this person<select name="add"><option value="">Pick a request or project to put with them</option>${others(g).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select></label>
            <div class="pt-actions-row" style="margin-top:10px"><button class="pt-btn" type="submit">Save</button>${LIVE ? "" : `<small class="pt-sub">Demo: saving works only when signed in.</small>`}</div>
          </form>
        </div>` : ""}</li>`; }).join("") || `<li class="pt-empty">${G.length ? "Nobody matches." : "No requests yet."}</li>`}</ul>
      ${rqF === "all" && quiet.length ? `<h2 class="pt-h2" style="margin-top:22px">Signed in, nothing sent yet (${quiet.length})</h2>
      <div class="pt-card pt-tablewrap"><table class="pt-memtable"><thead><tr><th>#</th><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th></tr></thead>
        <tbody>${quiet.map((m, i) => `<tr><td>${i + 1}</td><td><b>${esc(m.name || "(no name)")}</b>${m.team ? ' <small class="pt-tag">Team</small>' : ""}</td><td><a href="mailto:${esc(m.email)}">${esc(m.email)}</a></td>
          <td>${m.phone ? `<a href="https://wa.me/${esc(String(m.phone).replace(/\D/g, ""))}" target="_blank" rel="noopener">${esc(m.phone)}</a>` : "–"}</td><td>${dt(String(m.joined || "").slice(0, 10))}</td></tr>`).join("")}</tbody></table></div>` : ""}`;
  }
  async function loadRq() {
    await null;
    if (!LIVE) { RQP = { people: [] }; render(); return; }
    try { RQP = await api("/api/portal/requesters"); } catch (e) { RQP = { people: [], error: e.message }; toast(e.message || "Could not load the names added by hand"); }
    render();
  }
  function wireRequesters() {
    wireRqReply();
    const q = app.querySelector("[data-rqq]");
    if (q) q.oninput = () => { rqQ = q.value; const pos = q.selectionStart; render(); const n = app.querySelector("[data-rqq]"); n.focus(); n.setSelectionRange(pos, pos); };
    app.querySelectorAll("[data-rqf]").forEach(b => b.onclick = () => { rqF = b.dataset.rqf; render(); });
    app.querySelectorAll("[data-rqo]").forEach(b => b.onclick = () => { rqOpen = rqOpen === b.dataset.rqo ? "" : b.dataset.rqo; render(); });
    app.querySelectorAll("[data-rqsave]").forEach(f => f.onsubmit = async e => { e.preventDefault();
      if (!LIVE) { toast("Demo: sign in as an admin to save"); return; }
      const g = rqGroups().find(x => x.key === f.dataset.rqsave); if (!g) return;
      const add = f.elements.add.value;
      try { await api("/api/portal/requesters", { method: "PUT", body: JSON.stringify({ name: f.elements.name.value, phone: f.elements.phone.value, email: f.elements.email.value, note: f.elements.note.value, members: [...g.toks, ...(add ? [add] : [])] }) });
        RQP = null; toast(add ? "Saved and put together" : "Saved"); render(); } catch (err) { toast(err.message || "Could not save"); } });
    app.querySelectorAll("[data-rqoff]").forEach(b => b.onclick = async () => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to take it off"; return; }
      try { await api("/api/portal/requesters/" + encodeURIComponent(b.dataset.rqoff), { method: "DELETE" }); RQP = null; rqOpen = null; toast("Taken off"); render(); } catch (err) { toast(err.message || "Could not change"); } });
    const csv = app.querySelector("[data-rqcsv]");
    if (csv) csv.onclick = () => {
      const cell = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
      const lines = [["Name", "Phone", "Email", "Requests", "Projects", "Request numbers", "Project pages", "First sent", "Last sent", "Note"].map(cell).join(",")]
        .concat(rqGroups().map(g => [g.name, g.phones.join("; "), g.emails.join("; "), g.reqs.length, g.projs.length, g.reqs.map(s => s.id).join(" "), g.projs.map(p => "https://raavanaa.org/projects/" + p.slug).join(" "), g.first, g.last, (g.row && g.row.note) || ""].map(cell).join(",")));
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv" })); a.download = "raavanaa-who-sent-what.csv"; a.click(); };
  }

  // ---------- Team & logins ----------
  const PERMS = [
    ["See the dashboard, suggestions and projects", 1, 1, 0],
    ["Plan visits, edit projects, prepare and close days", 1, 1, 0],
    ["Record pledges and mark money received", 1, 1, 0],
    ["Publish to the website", 1, 0, 0],
    ["See People (contact details)", 1, 1, 0],
    ["See Reports & feedback", 1, 0, 1],
    ["Add or remove team members", 1, 0, 0]
  ];
  function team() {
    const lead = D.safeguard || "", rev = D.reviewer || "";
    return `
      <header class="pt-head"><div><p class="pt-kicker">Team &amp; logins</p><h1>Who can do what</h1>
        <p class="pt-sub">Everyone signs in with their own email. Only the Admin publishes to the website.</p></div></header>
      <div class="pt-grid">
        <section class="pt-card"><h2>Team members <span class="pt-count">${D.members.length}</span></h2>
          <ul class="pt-list">${D.members.map((m, k) => `<li class="pt-pl"><span class="pt-av">${esc(initials(m.name))}</span>
            <span class="pt-row-main"><b>${esc(m.name)}</b><small>${esc(m.email)} · ${m.pending ? "Invite sent" : "Active " + esc(m.active)}${m.twofa ? " · 2-step sign-in on" : ""}</small></span>
            <span class="pt-row-side"><select class="pt-sel sm" data-mrole="${k}" ${m.role === "Admin" ? "disabled" : ""} aria-label="Role">${["Admin", "Team", "Independent reviewer"].map(r => `<option ${m.role === r ? "selected" : ""}>${r}</option>`).join("")}</select>
            ${m.role === "Admin" ? "" : `<button type="button" class="pt-link" data-mdel="${k}">Remove</button>`}</span></li>`).join("")}</ul>
          <form class="pt-invite"><input name="name" placeholder="Name" required aria-label="Name"><input name="email" type="email" placeholder="Email" required aria-label="Email">
            <select name="role" aria-label="Role"><option>Team</option><option>Independent reviewer</option></select><button class="pt-btn" type="submit">Send invite</button></form>
        </section>
        <section class="pt-card"><h2>Safety roles</h2>
          <p class="pt-sub" style="margin:0 0 12px">Named publicly on the Report a concern page. Reports go to these two people.</p>
          <label class="pt-field">Safeguarding lead (from the team)<select data-safe><option value="">Not chosen yet</option>${D.members.filter(m => m.role !== "Independent reviewer").map(m => `<option ${lead === m.name ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select></label>
          <label class="pt-field">Independent reviewer (outside the project team)<select data-rev><option value="">Not chosen yet</option>${D.members.filter(m => m.role === "Independent reviewer").map(m => `<option ${rev === m.name ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select>
            <small>${D.members.some(m => m.role === "Independent reviewer") ? "" : "Invite them first with the role Independent reviewer."}</small></label>
          ${lead && rev ? `<p class="pt-private" style="background:#e2efe6;color:#1f5f3a">Both roles are filled. The website will show their names.</p>` : `<p class="pt-private">Both roles must be filled before the site goes live.</p>`}
        </section>
      </div>
      <section class="pt-card" style="margin-top:14px"><h2>What each role can do</h2>
        <div class="pt-tablewrap"><table class="pt-perms"><thead><tr><th></th><th>Admin</th><th>Team</th><th>Independent reviewer</th></tr></thead>
        <tbody>${PERMS.map(([l, a, t, r]) => `<tr><td>${l}</td>${[a, t, r].map(v => `<td class="${v ? "y" : "n"}">${v ? "✓" : "–"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
        <p class="pt-sub">Anyone named in a report can never open it, whatever their role. Every change in the portal is logged with who made it.</p></section>`;
  }
  // Live Team & logins (SURESH, 20 Nov 2026): add cousins and friends by email so they can see the dashboard.
  let ACCESS = null;
  const ROLE_NAME = { admin: "Admin", team: "Team" };
  function liveTeam() {
    if (!ACCESS) { api("/api/portal/access").then(a => { ACCESS = a; render(); }).catch(e => { ACCESS = { people: [], canEdit: false, error: e.message }; render(); }); return `<p class="pt-loading">Loading…</p>`; }
    const A = ACCESS, invite = "I've added you to the Raavanaa team dashboard. Open https://raavanaa.org/members, tap Join and use this email (or Continue with Google). Once you're signed in, it opens the dashboard.";
    return `
      <header class="pt-head"><div><p class="pt-kicker">Team &amp; logins</p><h1>Who can open the dashboard</h1>
        <p class="pt-sub">Add someone's email here. When they sign in on raavanaa.org with that email, they see this dashboard.</p></div></header>
      ${A.error ? `<p class="pt-private">${esc(A.error)}</p>` : ""}
      <div class="pt-grid">
        <section class="pt-card"><h2>People with access <span class="pt-count">${A.people.length}</span></h2>
          <ul class="pt-list">${A.people.map(m => `<li class="pt-pl"><span class="pt-av">${esc(initials(m.name || m.email))}</span>
            <span class="pt-row-main"><b>${m.email === A.me ? "You" : esc(m.name || m.email.split("@")[0])}</b><small>${esc(m.email)} · ${m.owner ? "Owner" : ROLE_NAME[m.role] || "Team"}${m.addedBy ? " · added by " + esc(m.addedBy.split("@")[0]) : ""}</small></span>
            <span class="pt-row-side">${A.canEdit && !m.owner && m.email !== A.me ? `<select class="pt-sel sm" data-arole="${esc(m.email)}" aria-label="Role"><option value="admin" ${m.role === "admin" ? "selected" : ""}>Admin</option><option value="team" ${m.role === "team" ? "selected" : ""}>Team</option></select>
              <button type="button" class="pt-link" data-adel="${esc(m.email)}">Remove</button>` : ""}</span></li>`).join("") || `<li class="pt-empty">Only people given a role in Netlify so far.</li>`}</ul>
          ${A.canEdit ? `<form class="pt-invite" data-addaccess><input name="name" placeholder="Name" aria-label="Name"><input name="email" type="email" placeholder="Their email" required aria-label="Email">
            <select name="role" aria-label="Role"><option value="admin">Admin</option><option value="team">Team</option></select><button class="pt-btn" type="submit">Add</button></form>` : `<p class="pt-sub">Only an admin can add people.</p>`}
        </section>
        <section class="pt-card"><h2>How they get in</h2>
          <ol class="pt-howto"><li>Add their email here.</li><li>They open <b>raavanaa.org/members</b>, tap <b>Join</b> with that email, or <b>Continue with Google</b>.</li><li>Once signed in, they land on this dashboard. Next time they can also use <b>raavanaa.org/portal</b>.</li></ol>
          <p class="pt-sub">Send them this message:</p>
          <p class="pt-private" style="background:#f4efe2;color:#3b3226">${esc(invite)}</p>
          <p><button type="button" class="pt-btn ghost" data-copyinvite>Copy message</button> <a class="pt-btn ghost" href="https://wa.me/?text=${encodeURIComponent(invite)}" target="_blank" rel="noopener">Send on WhatsApp</a></p>
        </section>
      </div>
      <section class="pt-card" style="margin-top:14px"><h2>What each role can do</h2>
        <div class="pt-tablewrap"><table class="pt-perms"><thead><tr><th></th><th>Admin</th><th>Team</th></tr></thead>
        <tbody>${[["See the dashboard, suggestions, projects and traffic", 1, 1], ["Plan visits, add notes, mark pledges", 1, 1], ["Approve a verified request", 1, 0], ["Add or remove people here", 1, 0]].map(([l, a, t]) => `<tr><td>${l}</td>${[a, t].map(v => `<td class="${v ? "y" : "n"}">${v ? "✓" : "–"}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
  }
  function wireLiveTeam() {
    const send = async (method, url, body, done) => { try { await api(url, { method, body: body ? JSON.stringify(body) : undefined }); ACCESS = null; render(); toast(done); } catch (e) { toast(e.message); } };
    const f = app.querySelector("[data-addaccess]");
    if (f) f.onsubmit = e => { e.preventDefault(); const d = new FormData(f); send("POST", "/api/portal/access", { name: d.get("name"), email: d.get("email"), role: d.get("role") }, "Added. Send them the message."); };
    app.querySelectorAll("[data-arole]").forEach(s2 => s2.onchange = () => { const m = ACCESS.people.find(x => x.email === s2.dataset.arole); send("POST", "/api/portal/access", { email: m.email, name: m.name, role: s2.value }, "Role changed"); });
    app.querySelectorAll("[data-adel]").forEach(b => b.onclick = () => { const em = b.dataset.adel; if (!confirm(`Take dashboard access away from ${em}?`)) return; send("DELETE", "/api/portal/access/" + encodeURIComponent(em), null, "Access removed"); });
    const c = app.querySelector("[data-copyinvite]");
    if (c) c.onclick = () => { const t = c.closest("section").querySelector(".pt-private").textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast("Message copied"), () => toast(t)); };
  }
  function wireTeam() {
    app.querySelectorAll("[data-mrole]").forEach(s2 => s2.onchange = () => { D.members[+s2.dataset.mrole].role = s2.value; render(); toast("Role changed (demo)"); });
    app.querySelectorAll("[data-mdel]").forEach(b => b.onclick = () => { const m = D.members[+b.dataset.mdel]; if (!confirm(`Remove ${m.name}'s access?`)) return; D.members.splice(+b.dataset.mdel, 1); render(); toast("Access removed (demo)"); });
    app.querySelector(".pt-invite").onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); D.members.push({ name: String(f.get("name")).trim(), email: String(f.get("email")).trim(), role: f.get("role"), active: "", pending: true, twofa: false }); render(); toast("Invite sent (demo)"); };
    app.querySelector("[data-safe]").onchange = e => { D.safeguard = e.target.value; render(); };
    app.querySelector("[data-rev]").onchange = e => { D.reviewer = e.target.value; render(); };
  }

  // ---------- Traffic (SURESH, 16 Nov 2026) ----------
  // The site's own visit record (track.js -> /api/hit -> site_hits). Free, no cookies, nothing personal.
  // Netlify keeps only 7 days; this keeps everything, and a nightly GitHub job saves a daily copy (branch traffic-record).
  let TR = null, trBusy = false;
  const trDay = d => d.toISOString().slice(0, 10);
  let trRange = (() => { const to = new Date(); return { key: "7", from: trDay(new Date(to.getTime() - 6 * 864e5)), to: trDay(to) }; })();
  const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } })();
  const SOURCES = {
    whatsapp: ["WhatsApp", "From a WhatsApp campaign link or WhatsApp's own browser"], facebook: ["Facebook", ""], instagram: ["Instagram", ""],
    google: ["Google", "Google search or the Google app"], search: ["Other search engines", "Bing, DuckDuckGo, Yahoo…"], x: ["X (Twitter)", ""],
    youtube: ["YouTube", ""], tiktok: ["TikTok", ""], linkedin: ["LinkedIn", ""], raavanaapost: ["RaavanaaPost", "Links on our news site"],
    email: ["Email", ""], sms: ["Text message", ""], print: ["Poster or QR code", ""], other: ["Other websites", ""],
    direct: ["Direct or WhatsApp (unknown)", "Typed in, a saved link, or an app that hides itself (WhatsApp does). Use campaign links to see these."]
  };
  const SHARE_NAMES = { wa: "WhatsApp", fb: "Facebook", x: "X", link: "Copy link", ig: "Instagram story", more: "Phone share menu", phone: "Phone share (memory pages)" };
  const DAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const pageName = path => {
    const p = String(path || "").replace(/^\/ta(?=\/|$)/, ""), ta = /^\/ta(\/|$)/.test(path) ? " (Tamil)" : "";
    const fixed = { "": "Home", "/": "Home", "/overview": "Home", "/moment": "Gift a Moment", "/projects": "All projects", "/initiate": "Start a project (request)", "/create": "Create a Moment",
      "/members": "Sign in / Join", "/about": "About", "/contact": "Contact", "/give": "Give form", "/fund": "Raavanaa Fund", "/smile-map": "Smile Map", "/how-it-works": "How it works",
      "/initiated": "Initiated projects", "/activated": "Activated projects", "/impact": "Impact projects", "/privacy": "Privacy", "/thank-you": "Thank you" };
    if (p in fixed) return fixed[p] + ta;
    let m = p.match(/^\/projects\/([^/]+)(\/money)?$/);
    if (m) { const pr = P.find(x => x.slug === m[1]); return (pr ? pr.title : m[1]) + (m[2] ? " · money page" : "") + ta; }
    if (/^\/m\//.test(p)) return "Memory page " + p.slice(3) + ta;
    if (/^\/e\//.test(p)) return "Vouching page" + ta;
    return p + ta;
  };
  const country = c => { if (c === "??") return "Unknown"; try { return new Intl.DisplayNames(["en"], { type: "region" }).of(c) || c; } catch (e) { return c; } };
  const flag = c => /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map(ch => 127397 + ch.charCodeAt(0))) : "🌐";
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const change = (a, b) => {
    if (!b && !a) return `<small class="tr-ch">no change</small>`;
    if (!b) return `<small class="tr-ch up">new</small>`;
    const c = Math.round((a - b) / b * 100);
    return `<small class="tr-ch ${c > 0 ? "up" : c < 0 ? "down" : ""}">${c > 0 ? "▲" : c < 0 ? "▼" : ""} ${Math.abs(c)}% <span>vs before</span></small>`;
  };
  const acted = t => (t.give || 0) + (t.memory || 0) + (t.request || 0) + (t.vouch || 0);

  // Invented numbers for the design preview (no sign-in). The live portal never shows these.
  function trDemo() {
    const from = new Date(trRange.from + "T00:00:00Z"), to = new Date(trRange.to + "T00:00:00Z"), days = Math.round((to - from) / 864e5) + 1;
    let seed = 7; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const daily = [...Array(days)].map((_, i) => { const v = Math.round(18 + i * 0.6 + r() * 22 + (i % 7 === 5 ? 25 : 0)); return { day: trDay(new Date(from.getTime() + i * 864e5)), visits: v, views: Math.round(v * 2.6), actions: Math.round(v * 0.05 + r()), shares: Math.round(v * 0.12) }; });
    const visits = daily.reduce((a, d) => a + d.visits, 0), views = daily.reduce((a, d) => a + d.views, 0);
    const split = (list) => list.map(([key, share, act, sh, pg]) => ({ key, visits: Math.round(visits * share), acted: Math.round(visits * share * act), shares: Math.round(visits * share * sh), pages: pg }));
    return {
      demo: true, tz: TZ,
      now: { views, visits, shares: Math.round(visits * 0.12), give: Math.round(visits * 0.02), memory: Math.round(visits * 0.015), request: Math.round(visits * 0.01), vouch: Math.round(visits * 0.008), install: Math.round(visits * 0.006), app_visits: Math.round(visits * 0.04) },
      before: { views: Math.round(views * 0.8), visits: Math.round(visits * 0.78), shares: Math.round(visits * 0.09), give: Math.round(visits * 0.015), memory: Math.round(visits * 0.01), request: Math.round(visits * 0.01), vouch: 2, install: 1 },
      daily,
      sources: split([["direct", .44, .03, .1, 2.1], ["whatsapp", .22, .08, .2, 3.2], ["facebook", .16, .05, .12, 2.6], ["google", .08, .04, .02, 2.4], ["instagram", .05, .06, .1, 2.2], ["raavanaapost", .03, .1, .05, 3.8], ["other", .02, 0, 0, 1.4]]),
      campaigns: split([["wa-kandy-trip", .14, .1, .22, 3.4], ["fb-memory-launch", .09, .06, .14, 2.8], ["ig-bio", .03, .05, .1, 2.0], ["qr-temple-poster", .01, .2, 0, 4.1]]),
      pages: [["/overview", .3], ["/moment", .17], ["/projects/pussellawa-kandy-trip", .14], ["/projects", .09], ["/initiate", .06], ["/projects/pussellawa-kandy-trip/money", .05], ["/m/demo4x8k", .04], ["/about", .03]].map(([key, s]) => ({ key, views: Math.round(views * s), visits: Math.round(visits * s * 1.3) })),
      countries: [["CA", .46], ["GB", .14], ["LK", .12], ["US", .08], ["CH", .06], ["DE", .05], ["AU", .04], ["FR", .03], ["??", .02]].map(([key, s]) => ({ key, visits: Math.round(visits * s) })),
      devices: [["phone", .71], ["computer", .22], ["app", .05], ["tablet", .02]].map(([key, s]) => ({ key, visits: Math.round(visits * s) })),
      hours: [...Array(24)].map((_, h) => ({ key: h, views: Math.round(views / 40 * (0.3 + Math.max(0, Math.sin((h - 6) / 24 * Math.PI * 2)) + (h >= 19 && h <= 22 ? 0.9 : 0))) })),
      weekdays: [1, 2, 3, 4, 5, 6, 7].map(d => ({ key: d, views: Math.round(views / 9 * (d >= 6 ? 1.5 : 1)) })),
      shares: [["wa", .55], ["link", .2], ["fb", .12], ["phone", .08], ["ig", .05]].map(([key, s]) => ({ key, shares: Math.round(visits * 0.12 * s) })),
      refs: [{ key: "l.facebook.com", visits: 40 }, { key: "www.google.com", visits: 22 }, { key: "raavanaapost.raavanaa.org", visits: 9 }]
    };
  }
  async function loadTraffic() {
    await null;
    if (trBusy) return; trBusy = true;
    if (!LIVE) { TR = trDemo(); trBusy = false; render(); return; }
    try { TR = await api(`/api/portal/traffic?from=${trRange.from}&to=${trRange.to}&tz=${encodeURIComponent(TZ)}`); }
    catch (e) { TR = { error: e.message || "Could not load the traffic record." }; }
    trBusy = false; render();
  }
  const bars = (rows, val, label, title, cls = "") => {
    const max = Math.max(1, ...rows.map(val));
    return `<div class="tr-bars ${cls}" role="img" aria-label="${esc(label)}">${rows.map(r => `<span class="tr-b" title="${esc(title(r))}"><i style="height:${Math.max(val(r) ? 3 : 0, Math.round(val(r) / max * 100))}%"></i></span>`).join("")}</div>`;
  };
  const rank = (rows, name, val, extra = () => "", note = () => "") => {
    const max = Math.max(1, ...rows.map(val));
    return rows.length ? `<ol class="tr-rank">${rows.map(r => `<li><div class="tr-rk"><span class="tr-nm">${name(r)}${note(r) ? `<small>${note(r)}</small>` : ""}</span><b>${val(r).toLocaleString("en-US")}</b>${extra(r)}</div><span class="tr-bar"><i style="width:${Math.max(2, Math.round(val(r) / max * 100))}%"></i></span></li>`).join("")}</ol>`
      : `<p class="pt-sub">Nothing counted in this period yet.</p>`;
  };
  // ---------- Draft pages ----------
  // SURESH 15 Dec 2026: "under the admin page, next to traffic, put draft pages ... a bookmark kind of thing".
  // Shows the links page /lab of the DRAFT preview (every page not live or not in the menu, built by itself),
  // so it is the same list whether the portal is opened on raavanaa.org or on the draft.
  const LAB = "https://draft--charity-projects-draft.netlify.app/lab";
  function drafts() {
    return `
      <header class="pt-head"><div><p class="pt-kicker">Draft pages</p><h1>Pages not live or not in the menu</h1>
        <p class="pt-sub">Every draft page, hidden page and mock-up, grouped by feature, with a Draft and a Live button. The list builds itself from the site each time it opens.</p></div>
        <a class="pt-btn" href="${LAB}" target="_blank" rel="noopener">Open in a new tab</a></header>
      <iframe class="pt-lab" src="${LAB}?in=portal" title="Draft pages" loading="lazy" style="width:100%;height:calc(100vh - 210px);min-height:520px;border:0;border-radius:16px;background:#fbf6ea;box-shadow:0 4px 16px #5a3a1018"></iframe>`;
  }

  function traffic() {
    let off = false; try { off = localStorage.getItem("raav-notrack") === "1"; } catch (e) { /* storage blocked */ }
    const chips = [["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["365", "1 year"]];
    const head = `
      <header class="pt-head"><div><p class="pt-kicker">Traffic</p><h1>Who is visiting Raavanaa</h1>
        <p class="pt-sub">raavanaa.org's own record of visits: where people came from, what they looked at, and what it led to. Free, no cookies, nothing personal. Kept for good, with a daily copy saved in GitHub.</p></div></header>
      <div class="tr-period">
        <div class="pt-chips">${chips.map(([k, l]) => `<button type="button" data-trp="${k}" aria-pressed="${trRange.key === k}">${l}</button>`).join("")}</div>
        <form class="tr-dates" data-trdates><label>From <input type="date" name="from" value="${trRange.from}" required></label><label>To <input type="date" name="to" value="${trRange.to}" required></label><button class="pt-btn ghost" type="submit">Show</button></form>
      </div>`;
    if (!TR) { loadTraffic(); return head + `<p class="pt-sub">Loading…</p>`; }
    if (TR.error) return head + `<p class="pt-sub">${esc(TR.error)}</p>`;
    const n = TR.now, b = TR.before || {}, days = TR.daily || [];
    const visitsTotal = (TR.sources || []).reduce((a, s) => a + s.visits, 0) || 1;
    const srcName = k => (SOURCES[k] || [k])[0];
    const srcNote = k => (SOURCES[k] || [, ""])[1];
    const actedCol = r => `<span class="tr-x">${[r.acted ? `${r.acted} led to something (${pct(r.acted, r.visits)}%)` : "", r.shares ? `${r.shares} share${r.shares === 1 ? "" : "s"}` : "", r.pages ? `${r.pages} pages each` : ""].filter(Boolean).join(" · ")}</span>`;
    const allDays = (() => { const out = [], from = new Date(trRange.from + "T00:00:00Z"), to = new Date(trRange.to + "T00:00:00Z"); const by = new Map(days.map(d => [d.day, d])); for (let t = from.getTime(); t <= to.getTime(); t += 864e5) { const k = trDay(new Date(t)); out.push(by.get(k) || { day: k, visits: 0, views: 0, actions: 0, shares: 0 }); } return out; })();
    const hours = [...Array(24)].map((_, h) => (TR.hours || []).find(x => x.key === h) || { key: h, views: 0 });
    const wk = [1, 2, 3, 4, 5, 6, 7].map(d => (TR.weekdays || []).find(x => x.key === d) || { key: d, views: 0 });
    const topHour = hours.reduce((a, h) => h.views > a.views ? h : a, hours[0]), topDay = wk.reduce((a, d) => d.views > a.views ? d : a, wk[0]);
    const hh = h => `${String(h).padStart(2, "0")}:00`;
    return head + `
      ${TR.demo ? `<p class="tr-demo">Design preview with invented numbers. Signed in on raavanaa.org, this screen shows the real record.</p>` : ""}
      <section class="pt-stats tr-stats">
        <div class="pt-stat st1"><b>${n.visits.toLocaleString("en-US")}</b><span>Visits</span>${change(n.visits, b.visits)}</div>
        <div class="pt-stat st1"><b>${n.views.toLocaleString("en-US")}</b><span>Pages seen</span>${change(n.views, b.views)}</div>
        <div class="pt-stat st3"><b>${acted(n)}</b><span>Led to something</span>${change(acted(n), acted(b))}</div>
        <div class="pt-stat st2"><b>${n.shares}</b><span>Shares</span>${change(n.shares, b.shares)}</div>
      </section>
      <section class="pt-card tr-card"><h2>Visits each day</h2>
        ${bars(allDays, d => d.visits, "Visits each day", d => `${fmtDay(d.day)}: ${d.visits} visits, ${d.views} pages, ${d.actions} led to something, ${d.shares} shares`, allDays.length > 60 ? "dense" : "")}
        <div class="tr-axis"><span>${fmtDay(allDays[0].day)}</span><span>${fmtDay(allDays[allDays.length - 1].day)}</span></div>
        <p class="pt-sub">“Before” means the same number of days just before this period, so a campaign can be compared with the weeks before it: pick its dates above.</p></section>
      <div class="pt-grid">
        <section class="pt-card tr-card"><h2>Where visitors came from</h2>
          ${rank(TR.sources || [], r => esc(srcName(r.key)), r => r.visits, r => `<span class="tr-x">${pct(r.visits, visitsTotal)}% of visits</span>` + actedCol(r), r => esc(srcNote(r.key)))}
          ${(TR.refs || []).length ? `<details class="tr-more"><summary>Exact websites</summary>${rank(TR.refs, r => esc(r.key), r => r.visits)}</details>` : ""}</section>
        <section class="pt-card tr-card"><h2>Campaigns</h2>
          ${(TR.campaigns || []).length ? rank(TR.campaigns, r => esc(r.key), r => r.visits, actedCol) : `<p class="pt-sub">No campaign links used yet. Make one below and use it in a WhatsApp group, post or poster.</p>`}
          <form class="tr-maker" data-trmaker>
            <h3>Make a campaign link</h3>
            <label>Where it will be posted <select name="where" class="pt-sel">
              <option value="wa">WhatsApp group or chat</option><option value="fb">Facebook</option><option value="ig">Instagram</option><option value="email">Email</option>
              <option value="qr">Poster or QR code</option><option value="sms">Text message</option><option value="rp">RaavanaaPost</option><option value="other">Somewhere else</option></select></label>
            <label>Name of the campaign or group <input name="name" placeholder="kandy trip, toronto temple group" maxlength="40" required></label>
            <label>Page it opens <select name="page" class="pt-sel"><option value="/">Home</option><option value="/moment">Gift a Moment</option><option value="/projects">All projects</option>
              ${P.map(p => `<option value="/projects/${esc(p.slug)}">${esc(p.title)}</option>`).join("")}<option value="/initiate">Start a project</option></select></label>
            <button class="pt-btn" type="submit">Make the link</button>
            <p class="tr-link" data-trlink hidden></p>
          </form></section>
      </div>
      <div class="pt-grid">
        <section class="pt-card tr-card"><h2>What visits led to</h2>
          ${rank([["give", "“I'd like to give” sent"], ["memory", "Pages made in someone's memory"], ["request", "Project requests sent"], ["vouch", "Vouches for a request"], ["install", "App installed"]].map(([k, l]) => ({ key: k, l, v: n[k] || 0, was: b[k] || 0 })), r => esc(r.l), r => r.v, r => `<span class="tr-x">${r.was} the period before</span>`)}
        </section>
        <section class="pt-card tr-card"><h2>Share buttons pressed</h2>
          ${rank(TR.shares || [], r => esc(SHARE_NAMES[r.key] || r.key), r => r.shares)}
          <p class="pt-sub">People who press Share are spreading the word for us.</p></section>
      </div>
      <div class="pt-grid">
        <section class="pt-card tr-card"><h2>Pages people looked at</h2>
          ${rank(TR.pages || [], r => { const p = String(r.key); const link = /^\/e\//.test(p) ? "" : p; return link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(pageName(p))}</a>` : esc(pageName(p)); }, r => r.views, r => `<span class="tr-x">${r.visits} visits</span>`)}</section>
        <section class="pt-card tr-card"><h2>Countries</h2>
          ${rank(TR.countries || [], r => `${flag(r.key)} ${esc(country(r.key))}`, r => r.visits, r => `<span class="tr-x">${pct(r.visits, n.visits)}%</span>`)}</section>
      </div>
      <div class="pt-grid">
        <section class="pt-card tr-card"><h2>Phone, computer or the app</h2>
          ${rank(TR.devices || [], r => esc({ phone: "Phone", computer: "Computer", tablet: "Tablet", app: "The Raavanaa app" }[r.key] || r.key), r => r.visits, r => `<span class="tr-x">${pct(r.visits, n.visits)}%</span>`)}</section>
        <section class="pt-card tr-card"><h2>Busiest times</h2>
          <p class="pt-sub">In your time (${esc(TR.tz || TZ)}). ${topHour.views ? `Busiest around <b>${hh(topHour.key)}</b> and on <b>${DAYS[topDay.key]}</b>: a good time to post in the groups.` : ""}</p>
          ${bars(hours, h => h.views, "Pages seen by hour", h => `${hh(h.key)}: ${h.views} pages`, "hours")}
          <div class="tr-axis"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>
          ${bars(wk, d => d.views, "Pages seen by weekday", d => `${DAYS[d.key]}: ${d.views} pages`, "week")}
          <div class="tr-axis week">${wk.map(d => `<span>${DAYS[d.key]}</span>`).join("")}</div></section>
      </div>
      <section class="pt-card tr-card tr-foot">
        <label class="tr-opt"><input type="checkbox" data-notrack ${off ? "checked" : ""}> Don't count visits from this device (tick it on your own phone and computer so the team's visits don't fill the record)</label>
        <p class="pt-sub">The record started when this was published. Older visits are only in Netlify's own 7-day view. A visit is one browser tab; no IP address, cookie, name or exact place is kept. A copy of each day's totals is saved every night in GitHub (Charity-site, branch <code>traffic-record</code>).</p>
      </section>`;
  }
  function wireTraffic() {
    app.querySelectorAll("[data-trp]").forEach(btn => btn.onclick = () => {
      const k = btn.dataset.trp, to = new Date();
      trRange = { key: k, from: trDay(new Date(to.getTime() - (Number(k) - 1) * 864e5)), to: trDay(to) }; TR = null; render();
    });
    const df = app.querySelector("[data-trdates]");
    if (df) df.onsubmit = e => { e.preventDefault(); const f = new FormData(df); const a = String(f.get("from")), z = String(f.get("to")); if (a > z) { toast("“From” must be before “To”."); return; } trRange = { key: "", from: a, to: z }; TR = null; render(); };
    const mk = app.querySelector("[data-trmaker]");
    if (mk) mk.onsubmit = e => {
      e.preventDefault();
      const f = new FormData(mk), name = String(f.get("name")).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
      if (!name) { toast("Give the campaign a name."); return; }
      const page = String(f.get("page")), link = `https://raavanaa.org${page === "/" ? "/" : page}?from=${f.get("where")}-${name}`;
      const out = mk.querySelector("[data-trlink]");
      out.hidden = false; out.innerHTML = `<code>${esc(link)}</code> <button type="button" class="pt-btn ghost" data-trcopy>Copy</button><br><small>Every visit through this link shows under Campaigns as “${esc(f.get("where") + "-" + name)}”.</small>`;
      out.querySelector("[data-trcopy]").onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast("Link copied"), () => toast(link)); };
    };
    const nt = app.querySelector("[data-notrack]");
    if (nt) nt.onchange = () => { try { if (nt.checked) localStorage.setItem("raav-notrack", "1"); else localStorage.removeItem("raav-notrack"); toast(nt.checked ? "This device is no longer counted" : "This device is counted again"); } catch (e) { toast("This browser blocks saving the choice."); } };
  }

  // ---------- Vouches & ratings (SURESH 22 Nov 2026) ----------
  // Anyone can vouch or rate on a project page. Stars count at once; written words wait here until someone presses
  // Show on the page. Hide takes a false or unkind vouch or rating off the page (it stays here).
  const REL_V = { role: "Holds a role", know: "Knows them", seen: "Seen the need" };
  const starLine = n => "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);
  function voices() {
    if (!LIVE) return `<header class="pt-head"><div><h1>Vouches &amp; ratings</h1><p class="pt-sub">This screen works on the real portal once you are signed in.</p></div></header>`;
    const ALL = VOICES_P || [], slugs = [...new Set(ALL.map(v => v.slug))].sort();
    // One project at a time, by kind (SURESH 25 Dec 2026: see by name who vouched, rated, commented and follows).
    const L = ALL.filter(v => (!VF.slug || v.slug === VF.slug) && (!VF.kind || v.kind === VF.kind));
    const cnt = k => ALL.filter(v => (!VF.slug || v.slug === VF.slug) && v.kind === k).length;
    const what = v => v.kind === "vouch" ? "vouched" : v.kind === "comment" ? "commented" : `rated <span style="color:#c9901a">${starLine(v.stars)}</span>`;
    const row = v => `<li class="${v.hidden ? "pt-hid" : ""}"><span class="pt-av">${esc(initials(v.name))}</span><div>
        <b>${esc(v.name)}</b> <small>${what(v)}</small> <time>${ago(v.at)}</time>
        <p><a href="/projects/${esc(v.slug)}" target="_blank" rel="noopener">${esc(v.slug)}</a>${v.role || v.relation ? ` · ${esc(v.role || REL_V[v.relation] || "")}` : ""}${v.email ? ` · <a href="mailto:${esc(v.email)}">${esc(v.email)}</a> <small>(private)</small>` : v.phone ? ` · <a href="tel:${esc(String(v.phone).replace(/\s/g, ""))}">${esc(v.phone)}</a> <small>(private)</small>` : ""}</p>
        ${v.comment ? `<p class="pt-desc" style="margin:6px 0">“${esc(v.comment)}”</p>` : ""}
        <p class="pt-golive-btns"><button type="button" class="pt-btn ghost sm" data-vhide="${v.id}" data-on="${v.hidden ? "no" : "yes"}">${v.hidden ? "Show again" : "Hide"}</button>
          ${v.hidden ? `<small>Hidden${v.checkedBy ? ` by ${esc(v.checkedBy)}` : ""}</small>` : ""}</p></div></li>`;
    return `<header class="pt-head"><div><h1>Vouches &amp; ratings</h1>
      <p class="pt-sub">From project pages, newest first. People sign in to vouch, comment, or (after the day) give 1 to 5 stars; no phone is asked. Everything shows at once. Press Hide on anything false or unkind, or that names a child.</p></div></header>
      <section class="pt-card"><p class="pt-golive-btns"><select data-vf-slug><option value="">All projects</option>${slugs.map(x => `<option value="${esc(x)}"${x === VF.slug ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>
        ${[["", "All"], ["vouch", `Vouched ${cnt("vouch")}`], ["rating", `Rated ${cnt("rating")}`], ["comment", `Commented ${cnt("comment")}`]].map(([k, l]) => `<button type="button" class="pt-btn ${VF.kind === k ? "" : "ghost"} sm" data-vf-kind="${k}">${l}</button>`).join("")}
        ${VF.slug ? `<a class="pt-btn ghost sm" href="#/followers/${esc(VF.slug)}">Who follows ›</a>` : ""}</p>
        <h2>${VF.slug ? esc(VF.slug) : "Everything"} <span class="pt-count">${L.length}</span></h2>
        <ul class="pt-notes">${L.map(row).join("") || `<li class="pt-empty">No vouches, ratings or comments yet.</li>`}</ul></section>`;
  }
  function wireVoices() {
    const send = async (b, body) => {
      b.disabled = true;
      try { const r = await api(`/api/portal/voices/${b.dataset.vok || b.dataset.vhide}`, { method: "PATCH", body: JSON.stringify(body) }); VOICES_P = r.voices || []; render(); toast("Saved"); }
      catch (e) { b.disabled = false; toast(e.message || "Could not save"); }
    };
    app.querySelectorAll("[data-vok]").forEach(b => b.onclick = () => send(b, { commentOk: b.dataset.on === "yes" }));
    app.querySelectorAll("[data-vhide]").forEach(b => b.onclick = () => send(b, { hidden: b.dataset.on === "yes" }));
    const sel = app.querySelector("[data-vf-slug]"); if (sel) sel.onchange = () => { VF.slug = sel.value; render(); };
    app.querySelectorAll("[data-vf-kind]").forEach(b => b.onclick = () => { VF.kind = b.dataset.vfKind; render(); });
  }
  const VF = { slug: "", kind: "" };

  // ---------- Followers & updates (SURESH 25 Nov 2026, option A: free, WhatsApp by tap) ----------
  // People follow a project from its page (WhatsApp or email, no sign-in) or with the Follow tick when they give.
  // The team posts the news here: it shows on the project page at once. Then each follower gets it with one tap
  // (WhatsApp opens with the message filled in, or an email), and is ticked off so nobody is sent it twice.
  let FOL = null, folLoading = false, folUpd = {};
  const SITE_URL = "https://raavanaa.org";
  const waNum = v => String(v || "").replace(/\D/g, "").replace(/^00/, "").replace(/^0(?=7\d{8}$)/, "94");
  // The project day (26 Nov 2026): photos are made small in the browser (about 1600 px, JPEG) before they are sent.
  const smallPhoto = file => new Promise((ok, no) => {
    if (!file) return ok("");
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.82)); };
    img.onerror = () => no(new Error("That photo could not be opened"));
    img.src = url;
  });
  const HERE = location.origin; // links made on the draft open the draft
  // The name people call them: "K. Piratheep" / "Kanagasuntharam Piratheep" -> "Piratheep" (Tamil names put the father's name first).
  const callName = n => { const w = String(n || "").trim().split(/\s+/).filter(x => x && !/^[A-Za-z]\.?$/.test(x)); return w.length ? w[w.length - 1] : ""; };
  // Short and friendly, like a WhatsApp from SURESH (26 Dec 2026). Promise only what the page takes.
  const dayMsg = (p, l) => [`Hi${callName(l.label) ? " " + callName(l.label) : ""}, this is your private link for the trip. Add your photos, videos and documents here, as many as you like, any time:`, "", `${HERE}/day/${l.token}`, "",
    "You can forward it to anyone who wants to share their photos or videos."].join("\n");
  const thanksMsg = (p, t) => { const first = String(t.to || "").trim().split(/\s+/)[0];
    return [`Dear ${first || "friend"},`, "", `The children and teachers have a thank-you for you, from "${p.title}". It was made just for you:`, "", `${HERE}/thanks/${t.token}`, "", "With love,", "Raavanaa"].join("\n"); };
  const SRC = { give: "Gave", page: "Project page", team: "Added by team" };
  const QUICK = ["Fully funded: thank you!", "The date is set", "Getting ready for the day", "The day happened", "The money report is up"];
  function folMsg(f, u, p) {
    const first = String(f.name || "").trim().split(/\s+/)[0];
    return [`${first ? `Hi ${first},` : "Hello,"} here is news from "${p ? p.title : u.slug}" on Raavanaa.`, "", `*${u.title}*`, u.body || "", "",
      `See the project: ${SITE_URL}/projects/${u.slug}`, "", "Thank you for following it.", "The Raavanaa team", "", `(To stop these updates: ${SITE_URL}/stop/${f.token})`]
      .filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
  }
  // Send thank you (SURESH 23 Dec 2026: "beside Remove ... send in thank you"; "I want to talk to him"): a short,
  // personal thank-you from the team member who taps it, inviting a reply. Givers are thanked for the gift too, and
  // get their own thank-you page link when the children made one.
  const keyOf = v => /@/.test(String(v || "")) ? String(v).trim().toLowerCase() : waNum(v);
  function folThanksMsg(f, p) {
    const first = String(f.name || "").trim().split(/\s+/)[0], me = String((ME && ME.name) || "").trim().split(/\s+/)[0];
    const gave = (FOL.givers || []).find(g => g.slug === f.slug && keyOf(g.contact) === keyOf(f.contact)) || (f.source === "give" ? {} : null);
    const page = gave && gave.ref ? (FOL.thanks || []).find(t => t.ref === gave.ref && !t.hidden) : null;
    return [`${first ? `Hi ${first},` : "Hello,"}`, "",
      `${me ? `This is ${me} from Raavanaa. ` : ""}Thank you so much for ${gave ? "your gift to" : "following"} "${p.title}"${gave ? " and for following it" : ""}. It means a lot to the children and to all of us.`, "",
      page ? `The children made a thank-you just for you:\n${HERE}/thanks/${page.token}\n` : "",
      `You can see the project here: ${SITE_URL}/projects/${p.slug}`, "",
      "I would love to hear from you. How did you come to know about Raavanaa? Just reply here any time.", "",
      "With thanks,", me || "The Raavanaa team", me ? "Raavanaa" : ""]
      .filter((l, i, a) => !(l === "" && (a[i - 1] === "" || i === a.length - 1))).join("\n").trim();
  }
  // Phone links for the organiser and a private thank-you page for each sponsor (Kandy trip, 26 Nov 2026).
  // Who can hold the phone link (SURESH 26 Dec 2026: "Why do you make me type the name? Shouldn't there be a drop down?"):
  // the organiser first (signed as organiser or requester, or named on the project), then the people in charge and the crew,
  // each once, with the phone the site already has. Loaded from People in charge; team sign-in only.
  function dayPeople(p, slug) {
    const d = AG[slug];
    if (!d) { if (!agLoading[slug]) { agLoading[slug] = true; api(`/api/agreements/${encodeURIComponent(slug)}`).then(x => { AG[slug] = x; agLoading[slug] = false; render(); }).catch(() => { agLoading[slug] = false; }); } return null; }
    const out = [], seen = new Set();
    const key = n => String(n || "").toLowerCase().replace(/[^a-z\u0B80-\u0BFF ]/g, "").trim();
    const last = n => key(n).split(/\s+/).pop();
    const add = (name, role, phone) => { name = String(name || "").trim(); if (!name) return;
      const ph = waNum(phone), k = key(name);
      const dup = out.find(o => o.k === k || (ph && o.ph === ph) || (o.org && /organi|request/i.test(role) && last(o.name) === last(name)));
      if (dup) { if (!dup.ph && ph) dup.ph = ph; return; }
      out.push({ name, role, ph, k, org: /organi|request/i.test(role) }); };
    const c = (p && p.consent) || {};
    (d.signatures || []).filter(s => !s.hidden && /organi|request/i.test(s.role || "")).forEach(s => add(s.name, "Organiser", s.phone));
    if (c.organised_by) add(c.organised_by, "Organiser", "");
    if (c.requested_by) add(c.requested_by, "Organiser", "");
    const ic = d.request && d.request.in_charge; if (ic) add(ic.name, "Person in charge", ic.phone);
    (d.people || []).forEach(x => add(x.name, x.role || "Person in charge", /@/.test(x.contact || "") ? "" : x.contact));
    (d.signatures || []).filter(s => !s.hidden && !/organi|request/i.test(s.role || "")).forEach(s => add(s.name, s.role, s.phone));
    (d.crew || []).filter(x => !x.hidden).forEach(x => add(x.name, x.role, x.phone));
    return out;
  }
  const dayPh = (p, slug, label) => { const k = String(label || "").toLowerCase().trim(); const ppl = dayPeople(p, slug) || [], w = k.split(/\s+/).pop(); const x = k && (ppl.find(o => o.name.toLowerCase() === k) || ppl.find(o => o.name.toLowerCase().split(/\s+/).includes(w))); return x ? x.ph : ""; };
  // Full-size photo viewer: swipe or arrows for next / previous, Save to keep it on the phone, and (in the waiting card)
  // the same tick as the grid, so a photo can be checked big before it is shown to anyone.
  function photoViewer(srcs, start, tickOf, changed) {
    let i = start; const d = document.createElement("div"); d.className = "pt-viewer"; d.setAttribute("role", "dialog");
    const draw = () => { const t = tickOf && tickOf(i);
      d.innerHTML = `<img src="${esc(srcs[i])}" alt=""><div class="pt-vbar"><button type="button" data-v="prev" aria-label="Previous">‹</button><span>${i + 1} of ${srcs.length}</span>
        ${t ? `<label class="pt-vtick"><input type="checkbox" ${t.checked ? "checked" : ""}> Ticked</label>` : ""}<a href="${esc(srcs[i])}" download="raavanaa-photo-${i + 1}.jpg">Save</a>
        <button type="button" data-v="next" aria-label="Next">›</button><button type="button" data-v="close" aria-label="Close">✕</button></div>`;
      const c = d.querySelector(".pt-vtick input"); if (c) c.onchange = () => { t.checked = c.checked; changed && changed(); }; };
    const go = n => { i = (i + n + srcs.length) % srcs.length; draw(); };
    const close = () => { d.remove(); document.removeEventListener("keydown", key); };
    const key = e => { if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); else if (e.key === "Escape") close(); };
    d.onclick = e => { const v = e.target.closest("[data-v]"); if (v) { v.dataset.v === "close" ? close() : go(v.dataset.v === "next" ? 1 : -1); } else if (e.target === d) close(); };
    let x0 = null; d.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
    d.addEventListener("touchend", e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); x0 = null; });
    document.addEventListener("keydown", key); draw(); document.body.appendChild(d);
  }
  function dayCards(p, slug) {
    const links = (FOL.links || []).filter(l => l.slug === slug), thanks = (FOL.thanks || []).filter(t => t.slug === slug), givers = (FOL.givers || []).filter(g => g.slug === slug);
    const giverOf = ref => givers.find(g => g.ref === ref);
    const thankForm = (g, t) => `<form class="pt-note-form" data-thform data-ref="${esc(g ? g.ref : "")}" data-token="${esc(t ? t.token : "")}"${t ? " hidden" : ""}>
        <label class="pt-field">Dear …<input name="to" maxlength="80" required value="${esc(t ? t.to : g ? g.name : "")}" placeholder="How the children address them"></label>
        <label class="pt-field">The children's words<textarea name="message" rows="5" placeholder="In the children's and teachers' own words (translated). Addressed to this sponsor, not to Raavanaa.">${esc(t ? t.message : "")}</textarea></label>
        <label class="pt-field">From<input name="from" maxlength="200" value="${esc(t ? t.from : `The children and teachers of ${p.organization && p.organization !== "Raavanaa" ? p.organization : "the school"}`)}"></label>
        <label class="pt-field">Video link (YouTube or Google Drive, optional)<input name="video" maxlength="300" value="${esc(t ? t.video : "")}" placeholder="https://"></label>
        <label class="pt-field">Photo (a drawing, a group photo with permission)${t && t.image ? " · one is there; add one to replace it" : ""}<input type="file" name="image" accept="image/*"></label>
        <label class="pt-field">Photo of the letter${t && t.letter ? " · one is there; add one to replace it" : ""}<input type="file" name="letter" accept="image/*"></label>
        <button class="pt-btn" type="submit">${t ? "Save the page" : "Make the thank-you page"}</button></form>`;
    const giverRow = g => { const t = thanks.find(x => x.ref === g.ref && !x.hidden);
      const share = p && p.goal ? Math.round(g.amount / num(p.goal) * 100) : 0;
      return `<li><div><b>${esc(g.name)}</b> <small>${esc(g.ref)} · Rs ${Math.round(g.amount).toLocaleString("en-US")}${share ? ` · ${share}% of the day` : ""}${g.listing === "anonymous" ? " · shown as Anonymous" : ""}</small>
        ${g.tribute && g.tribute.name ? `<p class="pt-private" style="margin:6px 0">${esc(g.tribute.words || "In memory of")} ${esc(g.tribute.name)}${g.tribute.day ? ` · ${esc(g.tribute.day)}` : ""}</p>` : ""}
        ${t ? `<p class="pt-golive-btns"><a class="pt-btn sm" target="_blank" rel="noopener" href="/thanks/${esc(t.token)}">Open their page</a>
          ${/@/.test(g.contact) ? `<a class="pt-btn sm" href="mailto:${esc(g.contact)}?subject=${encodeURIComponent("A thank-you for you")}&body=${encodeURIComponent(thanksMsg(p, t))}">Send by email</a>`
            : `<a class="pt-btn sm" target="_blank" rel="noopener" href="https://wa.me/${waNum(g.contact)}?text=${encodeURIComponent(thanksMsg(p, t))}">Send on WhatsApp</a>`}
          <button type="button" class="pt-btn ghost sm" data-thedit>Change</button> <small>${t.opened ? `Opened ${ago(t.opened)}` : "Not opened yet"}</small></p>` : ""}
        ${thankForm(g, t)}</div></li>`; };
    const extra = thanks.filter(t => !giverOf(t.ref) && !t.hidden);
    return `<section class="pt-card"><h2>Phone link for the day</h2>
        <p class="pt-sub">Give the organiser on the bus their own link. At each stop they tap what is happening, add a photo and post it. A line with no photo shows on the project page at once; each photo waits below until you check it and show it (children's photos need your OK). Receipts go to Money books, where a second team member checks them before they show on the money page. No sign-in. Stop the link after the day.</p>
        ${(() => { const ppl = dayPeople(p, slug); return ppl && ppl.length ? `<form class="pt-addline" data-dlform><select name="who" aria-label="Who has it">${ppl.map((x, i) => `<option value="${i}" data-name="${esc(x.name)}">${esc(x.name)} · ${esc(x.role)}</option>`).join("")}<option value="other">Someone else…</option></select><input name="label" maxlength="80" placeholder="Their name" hidden><button class="pt-btn" type="submit">Make a link</button></form>`
          : `<form class="pt-addline" data-dlform><input name="label" maxlength="80" placeholder="${ppl ? "Who has it, e.g. the principal" : "Loading the organiser…"}"><button class="pt-btn" type="submit">Make a link</button></form>`; })()}
        <ul class="pt-notes">${links.map(l => `<li class="${l.stopped ? "pt-hid" : ""}"><div><b>${esc(l.label || "Phone link")}</b> <time>${ago(l.at)}</time>${l.stopped ? " <small>stopped</small>" : ""}
          ${l.stopped ? "" : `<p class="pt-golive-btns"><a class="pt-btn sm" target="_blank" rel="noopener" href="/day/${esc(l.token)}">Open</a>
          <a class="pt-btn sm" target="_blank" rel="noopener" href="https://wa.me/${dayPh(p, slug, l.label)}?text=${encodeURIComponent(dayMsg(p, l))}">Send on WhatsApp${dayPh(p, slug, l.label) && callName(l.label) ? ` to ${esc(callName(l.label))}` : ""}</a>
          <button type="button" class="pt-btn ghost sm" data-dlcopy="${esc(HERE + "/day/" + l.token)}">Copy link</button>
          <a class="pt-btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${dayPh(p, slug, l.label)}?text=${encodeURIComponent(`Hello${l.label ? " " + l.label : ""}, here are your organiser's tools for "${p.title}": sign the consent, add your own tasks, give tasks to your crew and post photos from the day. Keep this link to yourself: ${HERE}/consent?p=${p.slug}&role=organiser&lang=ta&d=${l.token}`)}">Send organiser's tools</a>
          <button type="button" class="pt-btn ghost sm" data-dlstop="${esc(l.token)}">Stop</button></p>`}</div></li>`).join("")}</ul></section>
      <section class="pt-card"><h2>Thank-you pages for the sponsors</h2>
        <p class="pt-sub">One private page per sponsor, from the children and the school, addressed to them by name: their words, a photo or drawing, the letter, a video, and their part of the day. Nobody else sees it. Then send them the link with one tap.</p>
        <ul class="pt-notes">${givers.map(giverRow).join("") || `<li class="pt-empty">No sponsors on this project yet.</li>`}
        ${extra.map(t => `<li><div><b>${esc(t.to)}</b> <small>added by hand</small><p class="pt-golive-btns"><a class="pt-btn sm" target="_blank" rel="noopener" href="/thanks/${esc(t.token)}">Open their page</a> <button type="button" class="pt-btn ghost sm" data-thedit>Change</button></p>${thankForm(null, t)}</div></li>`).join("")}</ul>
        <details><summary class="pt-sub">For someone who gave by hand (not on the website)</summary>${thankForm(null, null).replace(" hidden>", ">")}</details></section>`;
  }
  function followers(slugIn) {
    if (!LIVE) return `<header class="pt-head"><div><h1>Followers &amp; updates</h1><p class="pt-sub">Sign in to the live portal to see who follows each project and to send them updates.</p></div></header>`;
    if (!FOL) {
      if (!folLoading) { folLoading = true; api("/api/portal/followers").then(d => { FOL = d; render(); }).catch(e => { folLoading = false; toast(e.message || "Could not load followers"); }); }
      return `<header class="pt-head"><div><h1>Followers &amp; updates</h1><p class="pt-sub">Loading…</p></div></header>`;
    }
    const live = FOL.followers.filter(f => !f.stopped);
    const count = slug => live.filter(f => f.slug === slug).length;
    const list = P.slice().sort((a, b) => count(b.slug) - count(a.slug) || a.title.localeCompare(b.title));
    // "Everyone" (SURESH 23 Dec 2026: "we should know which project he is following"): every follower with the
    // project they follow, newest first. It is the first screen; picking a project shows that project's tools.
    const ALLV = !slugIn || slugIn === "all" || !P.some(p => p.slug === slugIn);
    const slug = ALLV ? "all" : slugIn;
    const p = ALLV ? null : P.find(x => x.slug === slug);
    if (!P.length) return `<header class="pt-head"><div><h1>Followers &amp; updates</h1><p class="pt-sub">No live projects yet.</p></div></header>`;
    const fl = live.filter(f => f.slug === slug), ups = FOL.updates.filter(u => u.slug === slug);
    const u = ups.find(x => x.id === folUpd[slug]) || ups.find(x => !x.hidden);
    const sent = new Set(u ? u.sent : []), left = fl.filter(f => !sent.has(f.id));
    const emailsLeft = left.filter(f => f.kind === "email").map(f => f.contact);
    const row = f => {
      const fp = P.find(x => x.slug === f.slug) || { slug: f.slug, title: f.slug };
      const m = u ? folMsg(f, u, fp) : "", done = sent.has(f.id), tm = folThanksMsg(f, fp), th = !!f.thanked;
      const others = live.filter(x => x.id !== f.id && keyOf(x.contact) === keyOf(f.contact));
      const thankBtn = `<a class="pt-btn${th ? " ghost" : ""} sm" data-folthank="${f.id}" ${f.kind === "whatsapp"
        ? `target="_blank" rel="noopener" href="https://wa.me/${waNum(f.contact)}?text=${encodeURIComponent(tm)}"`
        : `href="mailto:${esc(f.contact)}?subject=${encodeURIComponent("Thank you from Raavanaa")}&body=${encodeURIComponent(tm)}"`}>${th ? "Thank again" : "Send thank you"}</a>`;
      const thankNote = th ? `<small class="pt-fol-thanked">✓ Thanked ${String(ago(f.thanked)).replace(/^Today|^Yesterday/, w => w.toLowerCase())}${f.thankedBy ? ` by ${esc(String(f.thankedBy).split(/[\s@]/)[0])}` : ""} <button type="button" class="pt-linkbtn" data-folunthank="${f.id}">Undo</button></small>` : "";
      return `<li class="pt-fol${done ? " done" : ""}"><span class="pt-av">${esc(initials(f.name || "?") || "?")}</span><div>
        <b>${esc(f.name || "No name")}</b> <small class="pt-fol-src">${esc(SRC[f.source] || f.source)}</small> <time>${ago(f.at)}</time>
        <p class="pt-fol-proj"${ALLV ? "" : " hidden"}>Follows <a href="#/followers/${esc(fp.slug)}"><b>${esc(fp.title)}</b></a>${others.length ? ` <small>· also ${others.length === 1 ? "1 more project" : `${others.length} more projects`}</small>` : ""}</p>
        <p>${f.kind === "email" ? `<a href="mailto:${esc(f.contact)}">${esc(f.contact)}</a>` : `<a href="https://wa.me/${waNum(f.contact)}" target="_blank" rel="noopener">${esc(f.contact)}</a>`} <small>(private)</small></p>
        ${u ? `<p class="pt-golive-btns">${f.kind === "whatsapp" ? `<a class="pt-btn${done ? " ghost" : ""} sm" data-folsend="${f.id}" target="_blank" rel="noopener" href="https://wa.me/${waNum(f.contact)}?text=${encodeURIComponent(m)}">${done ? "Send again" : "Send on WhatsApp"}</a>`
          : `<a class="pt-btn${done ? " ghost" : ""} sm" data-folsend="${f.id}" href="mailto:${esc(f.contact)}?subject=${encodeURIComponent(`News: ${p.title}`)}&body=${encodeURIComponent(m)}">${done ? "Email again" : "Send by email"}</a>`}
          <label class="pt-fol-tick"><input type="checkbox" data-foltick="${f.id}" ${done ? "checked" : ""}> Sent</label>
          ${thankBtn} <button type="button" class="pt-btn ghost sm" data-folrm="${f.id}">Remove</button></p>${thankNote}`
        : `<p class="pt-golive-btns">${thankBtn} <button type="button" class="pt-btn ghost sm" data-folrm="${f.id}">Remove</button></p>${thankNote}`}</div></li>`;
    };
    const picker = `<section class="pt-card"><label class="pt-field">Project<select data-folproj><option value="all" ${ALLV ? "selected" : ""}>Everyone, all projects · ${live.length} following</option>${list.map(x => `<option value="${esc(x.slug)}" ${x.slug === slug ? "selected" : ""}>${esc(x.title)} · ${count(x.slug)} following</option>`).join("")}</select></label>`;
    if (ALLV) return `<header class="pt-head"><div><h1>Followers &amp; updates</h1>
      <p class="pt-sub">Every follower follows one project, so they get that project's news and, at the end, its impact. Here is everyone, with the project they follow. Tap a project name to post its news. People who only signed in, without following a project, are on the Members screen.</p></div></header>
      ${picker}</section>
      <section class="pt-card"><h2>Everyone who follows <span class="pt-count">${live.length}</span></h2>
        <ul class="pt-notes">${live.slice().sort((a, b) => String(b.at).localeCompare(String(a.at))).map(row).join("") || `<li class="pt-empty">Nobody follows a project yet.</li>`}</ul></section>`;
    return `<header class="pt-head"><div><h1>Followers &amp; updates</h1>
      <p class="pt-sub">People who follow a project get each update. They follow from the project page (WhatsApp or email, no sign-in) or with the Follow tick when they give. Post the news here: it shows on the project page at once. Then send it to each follower with one tap and it ticks itself off. Numbers and emails stay private.</p></div></header>
      <section class="pt-card"><label class="pt-field">Project<select data-folproj><option value="all" ${ALLV ? "selected" : ""}>Everyone, all projects · ${live.length} following</option>${list.map(x => `<option value="${esc(x.slug)}" ${x.slug === slug ? "selected" : ""}>${esc(x.title)} · ${count(x.slug)} following</option>`).join("")}</select></label>
        <p class="pt-sub"><a href="/projects/${esc(slug)}" target="_blank" rel="noopener">Open the project page</a> · <b>${fl.length}</b> ${fl.length === 1 ? "follower" : "followers"}</p></section>
      ${(() => { // Videos and documents from the phone link (SURESH 26 Dec 2026). Videos wait: public page, the sponsor's page only, or left out.
        const md = (FOL.media || []).filter(x => x.slug === slug); if (!md.length) return "";
        const gv = (FOL.givers || []).filter(g => g.slug === slug), sp = gv.length === 1 && gv[0].name ? String(gv[0].name).trim().split(/\s+/)[0] + "'s page only" : "Sponsor's page only";
        const vids = md.filter(x => x.kind === "video"), docs = md.filter(x => x.kind !== "video"), mb = n => n ? ` · ${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB` : "";
        const cap = x => esc(String(x.caption || x.name || "").split(": ")[0] || x.name);
        const btn = (x, to, label) => `<button type="button" class="pt-btn${x.status === to ? "" : " ghost"} sm" data-mto="${x.id}" data-to="${to}"${x.status === to ? " aria-pressed=\"true\"" : ""}>${x.status === to ? "✓ " : ""}${label}</button>`;
        const waitingN = vids.filter(x => x.status === "new").length;
        return `<section class="pt-card" data-folmedia><h2>Videos and documents from the phone link ${waitingN ? `<span class="pt-count">${waitingN} waiting</span>` : ""}</h2>
        ${vids.length ? `<div class="pt-mgrid">${vids.map(x => `<div class="pt-mvid"><video src="${esc(x.url)}#t=0.5" controls playsinline preload="metadata"></video>
          <small class="pt-sub">${cap(x)} · ${esc(x.by || "phone link")} · ${ago(x.at)}${mb(x.size)}${x.status === "new" ? " · <b>waiting</b>" : ""}</small>
          <p class="pt-golive-btns">${btn(x, "public", "Public page")} ${btn(x, "sponsor", esc(sp))} ${x.status === "new" ? `<button type="button" class="pt-btn ghost sm" data-mto="${x.id}" data-to="hidden">Leave out</button>` : `<button type="button" class="pt-btn ghost sm" data-mto="${x.id}" data-to="new">Take off</button>`}</p></div>`).join("")}</div>` : ""}
        ${docs.length ? `<h3 style="margin:14px 0 4px">Documents <small class="pt-sub">only the team sees these</small></h3><ul class="pt-notes">${docs.map(x => `<li><div>📄 <a href="${esc(x.url)}" target="_blank" rel="noopener"><b>${esc(x.name || "Document")}</b></a> <small>${esc(x.by || "phone link")} · ${ago(x.at)}${mb(x.size)}</small>${x.caption ? `<p class="pt-desc" style="margin:4px 0">${esc(x.caption)}</p>` : ""}
          <p class="pt-golive-btns"><a class="pt-btn ghost sm" href="${esc(x.url)}&dl=1">Download</a> <button type="button" class="pt-btn ghost sm" data-mto="${x.id}" data-to="hidden">Remove</button></p></div></li>`).join("")}</ul>` : ""}</section>`; })()}
      ${(() => { // Photos from the phone link wait for the team. SURESH 26 Dec 2026: "show only to Elankes first": the main choice
        // shows the ticked photos on the sponsor's own page only; making them public is a separate, later choice.
        const gv = (FOL.givers || []).filter(g => g.slug === slug), who = gv.length === 1 && gv[0].name ? String(gv[0].name).trim().split(/\s+/)[0] : "the sponsor";
        // Tap a picture to see it full size (next / previous / save); the tick is its own button in the corner (SURESH 26 Dec 2026).
        const grid = (list, on) => `<div class="pt-wgrid">${list.map((x, i) => `<div class="pt-wph"><button type="button" class="pt-wimg" data-view="${i}" aria-label="See full size"><img src="${esc(x.image)}" alt="" loading="lazy"></button><label class="pt-wtick"><input type="checkbox" value="${x.id}" ${on ? "checked" : ""}><span>✓</span></label><small>${ago(x.at)} · ${esc(x.title)}</small></div>`).join("")}</div>`;
        const w = ups.filter(x => x.waiting && x.hidden && x.image && x.kind !== "receipt"), sp = ups.filter(x => x.sponsor && x.hidden && !x.waiting && x.image);
        return (w.length ? `<section class="pt-card" data-phcard><h2>Photos waiting <span class="pt-count">${w.length}</span></h2>
        <p class="pt-sub">From the phone link. Untick any photo you don't want ${esc(who)} to see (a child's face up close, a name, a blurred one).</p>
        ${grid(w, true)}
        <p class="pt-golive-btns"><button type="button" class="pt-btn" data-phgo="sponsor" data-who="${esc(who)}">Show the ${w.length} ticked to ${esc(who)}</button>
          <button type="button" class="pt-btn ghost sm" data-phgo="public">Make the ticked public</button></p></section>` : "")
        + (sp.length ? `<section class="pt-card" data-phcard><h2>Shown to ${esc(who)} only <span class="pt-count">${sp.length}</span></h2>
        <p class="pt-sub">Not on the public page. Tick the ones to make public for everyone, or to take back.</p>
        ${grid(sp, false)}
        <p class="pt-golive-btns"><button type="button" class="pt-btn" data-phgo="public">Make the ticked public</button>
          <button type="button" class="pt-btn ghost sm" data-phgo="hidden">Take the ticked back</button></p></section>` : ""); })()}
      ${(() => { const sw = (FOL.switches || {})[slug] || { alert_me: true, tell_people: false }; const em = fl.filter(f => f.kind === "email").length, wa = fl.length - em;
        return `<section class="pt-card" data-folsw><h2>Notices</h2>
        <label class="pt-check"><input type="checkbox" name="alert_me" ${sw.alert_me ? "checked" : ""}><span><b>Email me</b> when the organiser sends a photo, note or receipt, ticks a to-do or taps "We are here"</span></label>
        <label class="pt-check"><input type="checkbox" name="tell_people" ${sw.tell_people ? "checked" : ""}><span><b>Tell the sponsor and followers</b> when I show new photos: one email each, grouped, with their own link (sponsor: their Project Smile page; ${em} ${em === 1 ? "follower has" : "followers have"} an email${wa ? `; ${wa} on WhatsApp get a Send button below` : ""})</span></label></section>`; })()}
      <section class="pt-card"><h2>Post an update</h2>
        <p class="pt-golive-btns">${QUICK.map(q => `<button type="button" class="pt-btn ghost sm" data-folquick="${esc(q)}">${esc(q)}</button>`).join("")}</p>
        <form class="pt-note-form" data-folpost>
          <label class="pt-field">Title<input name="title" maxlength="140" required placeholder="For example: The date is set"></label>
          <label class="pt-field">The news<textarea name="body" rows="4" placeholder="A few lines in plain words. No children's names."></textarea></label>
          <label class="pt-field">Photo (optional, only with the school's permission)<input type="file" name="photo" accept="image/*"></label>
          <label class="pt-check"><input type="checkbox" name="live"><span>It is from the day itself (shows in "Live from the day" with the time)</span></label>
          <button class="pt-btn" type="submit">Post on the project page</button></form></section>
      ${dayCards(p, slug)}
      <section class="pt-card"><h2>Send it to followers ${u ? `<span class="pt-count">${fl.length - left.length} of ${fl.length} sent</span>` : ""}</h2>
        ${ups.length ? `<label class="pt-field">Update to send<select data-folupd>${ups.map(x => `<option value="${x.id}" ${u && x.id === u.id ? "selected" : ""}>${esc(x.title)} · ${ago(x.at)}${x.hidden ? " (hidden)" : ""}</option>`).join("")}</select></label>` : `<p class="pt-sub">Post an update above first; then the send buttons appear here. Send thank you works any time.</p>`}
        ${u && emailsLeft.length > 1 ? `<p class="pt-golive-btns"><a class="pt-btn ghost sm" data-folbcc="${left.filter(f => f.kind === "email").map(f => f.id).join(",")}" href="mailto:?bcc=${encodeURIComponent(emailsLeft.join(","))}&subject=${encodeURIComponent(`News: ${p.title}`)}&body=${encodeURIComponent(folMsg({ name: "", token: "" }, u, p).replace(/\n\n\(To stop these updates: .*\)$/, "\n\n(To stop these updates, just reply STOP.)"))}">Email all ${emailsLeft.length} not yet sent (BCC)</a></p>` : ""}
        <ul class="pt-notes">${fl.map(row).join("") || `<li class="pt-empty">Nobody follows this project yet. Share the project link: the Follow box is on the page.</li>`}</ul></section>
      <section class="pt-card"><h2>Add a follower by hand</h2><p class="pt-sub">For someone who asked on WhatsApp or by phone to get the updates.</p>
        <form class="pt-note-form" data-foladd><label class="pt-field">Name<input name="name" maxlength="80"></label>
          <label class="pt-field">WhatsApp number or email<input name="contact" required maxlength="120"></label>
          <button class="pt-btn" type="submit">Add follower</button></form></section>
      ${ups.length ? `<section class="pt-card"><h2>Updates on this project</h2><ul class="pt-notes">${ups.map(x => `<li id="upd-${x.id}" class="${x.hidden ? "pt-hid" : ""}"><div><b>${esc(x.title)}</b> <time>${ago(x.at)}</time>${x.by ? ` <small>by ${esc(x.by)}</small>` : ""}
          ${x.kind === "receipt" ? ` <span class="pt-pill st-2">Receipt · Rs ${Math.round(x.amount).toLocaleString("en-US")}</span>` : x.kind === "live" ? ` <span class="pt-pill st-1">Live</span>` : ""}
          ${x.body ? `<p class="pt-desc" style="margin:6px 0;white-space:pre-line">${esc(x.body)}</p>` : ""}
          ${x.image ? `<a href="${esc(x.image)}" target="_blank" rel="noopener"><img src="${esc(x.image)}" alt="" style="width:120px;height:90px;object-fit:cover;border-radius:10px;margin:4px 0"></a>` : ""}
          <p class="pt-golive-btns"><button type="button" class="pt-btn ghost sm" data-folhide="${x.id}" data-on="${x.hidden ? "no" : "yes"}">${x.waiting ? "Photo waiting: check it, then show it on the page" : x.hidden ? "Show on the page again" : "Hide from the page"}</button></p></div></li>`).join("")}</ul></section>` : ""}`;
  }
  function wireFollowers(slugIn) {
    if (!LIVE || !FOL) return;
    const sel = app.querySelector("[data-folproj]"); if (!sel) return;
    const slug = sel.value;
    const save = async (url, opts, msg) => { try { FOL = await api(url, opts); render(); if (msg) toast(msg); } catch (e) { toast(e.message || "Could not save"); } };
    sel.onchange = () => { location.hash = `#/followers/${sel.value}`; };
    // The team email about the organiser's photo links straight to its card (#/followers/<slug>/u<id>).
    const goU = (route()[2] || "").match(/^u(\d+)$/); if (goU && wireFollowers.went !== goU[1]) { const li = document.getElementById("upd-" + goU[1]); if (li) { wireFollowers.went = goU[1]; li.scrollIntoView({ block: "center" }); li.style.outline = "3px solid #e8a33d"; } }
    const us = app.querySelector("[data-folupd]"); if (us) us.onchange = () => { folUpd[slug] = +us.value; render(); };
    app.querySelectorAll("[data-folquick]").forEach(b => b.onclick = () => { const t = app.querySelector("[data-folpost] [name=title]"); t.value = b.dataset.folquick; app.querySelector("[data-folpost] [name=body]").focus(); });
    const post = app.querySelector("[data-folpost]"); if (post) post.onsubmit = async e => { e.preventDefault(); const btn = post.querySelector("button[type=submit]"); btn.disabled = true;
      let image = ""; try { image = await smallPhoto(post.elements.photo.files[0]); } catch (er) { toast(er.message); btn.disabled = false; return; }
      folUpd[slug] = 0; save("/api/portal/updates", { method: "POST", body: JSON.stringify({ slug, title: post.elements.title.value, body: post.elements.body.value, image, live: post.elements.live.checked }) }, "Posted on the project page. Now send it to the followers."); };
    const reload = async msg => { try { FOL = await api("/api/portal/followers"); render(); if (msg) toast(msg); } catch (er) { toast(er.message || "Could not load"); } };
    const dl = app.querySelector("[data-dlform]"); if (dl) dl.onsubmit = async e => { e.preventDefault();
      const w = dl.elements.who, o = w && w.value !== "other" ? w.selectedOptions[0] : null;
      const label = o ? o.dataset.name : dl.elements.label.value.trim();
      if (!label) { toast("Write their name"); dl.elements.label.focus(); return; }
      try { await api("/api/portal/daylinks", { method: "POST", body: JSON.stringify({ slug, label }) }); reload("Link made. Now tap Send on WhatsApp."); } catch (er) { toast(er.message || "Could not make the link"); } };
    if (dl && dl.elements.who) dl.elements.who.onchange = () => { const other = dl.elements.who.value === "other"; dl.elements.label.hidden = !other; if (other) dl.elements.label.focus(); };
    app.querySelectorAll("[data-dlcopy]").forEach(b => b.onclick = () => { navigator.clipboard.writeText(b.dataset.dlcopy).then(() => toast("Link copied"), () => toast(b.dataset.dlcopy)); });
    app.querySelectorAll("[data-dlstop]").forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to stop"; return; }
      try { await api(`/api/portal/daylinks/${b.dataset.dlstop}`, { method: "DELETE" }); reload("Link stopped"); } catch (er) { toast(er.message || "Could not stop it"); } });
    app.querySelectorAll("[data-thedit]").forEach(b => b.onclick = () => { const f = b.closest("li").querySelector("[data-thform]"); if (f) f.hidden = !f.hidden; });
    app.querySelectorAll("[data-thform]").forEach(f => f.onsubmit = async e => { e.preventDefault(); const btn = f.querySelector("button[type=submit]"); btn.disabled = true;
      try {
        const [image, letter] = await Promise.all([smallPhoto(f.elements.image.files[0]), smallPhoto(f.elements.letter.files[0])]);
        const body = JSON.stringify({ slug, ref: f.dataset.ref, to: f.elements.to.value, message: f.elements.message.value, from: f.elements.from.value, video: f.elements.video.value, image, letter });
        if (f.dataset.token) await api(`/api/portal/thanks/${f.dataset.token}`, { method: "PATCH", body }); else await api("/api/portal/thanks", { method: "POST", body });
        reload("Thank-you page saved. Open it to check, then send it.");
      } catch (er) { toast(er.message || "Could not save"); btn.disabled = false; } });
    const add = app.querySelector("[data-foladd]"); if (add) add.onsubmit = e => { e.preventDefault(); save("/api/portal/followers", { method: "POST", body: JSON.stringify({ slug, name: add.elements.name.value, contact: add.elements.contact.value }) }, "Follower added"); };
    const updId = () => { const u = app.querySelector("[data-folupd]"); return u ? +u.value : 0; };
    const tick = (fid, on) => save(`/api/portal/updates/${updId()}/sent`, { method: "POST", body: JSON.stringify({ follow: fid, on }) });
    app.querySelectorAll("[data-folsend]").forEach(a => a.addEventListener("click", () => { if (!a.closest(".done")) setTimeout(() => tick(+a.dataset.folsend, true), 400); }));
    const bcc = app.querySelector("[data-folbcc]"); if (bcc) bcc.addEventListener("click", () => setTimeout(async () => {
      for (const fid of bcc.dataset.folbcc.split(",").map(Number).filter(Boolean)) { try { FOL = await api(`/api/portal/updates/${updId()}/sent`, { method: "POST", body: JSON.stringify({ follow: fid, on: true }) }); } catch (e) { /* next */ } }
      render(); toast("Ticked as sent");
    }, 400));
    app.querySelectorAll("[data-foltick]").forEach(c => c.onchange = () => tick(+c.dataset.foltick, c.checked));
    // Send thank you: WhatsApp or email opens, then the follower is ticked as thanked (Undo takes the tick off).
    app.querySelectorAll("[data-folthank]").forEach(a => a.addEventListener("click", () => { if (!a.classList.contains("ghost")) setTimeout(() => save(`/api/portal/followers/${a.dataset.folthank}/thanked`, { method: "POST", body: JSON.stringify({ on: true }) }, "Ticked as thanked"), 400); }));
    app.querySelectorAll("[data-folunthank]").forEach(b => b.onclick = () => save(`/api/portal/followers/${b.dataset.folunthank}/thanked`, { method: "POST", body: JSON.stringify({ on: false }) }, "Tick taken off"));
    app.querySelectorAll("[data-folrm]").forEach(b => b.onclick = () => { if (b.dataset.sure) save(`/api/portal/followers/${b.dataset.folrm}`, { method: "DELETE" }, "Taken off: no more updates"); else { b.dataset.sure = "1"; b.textContent = "Press again to remove"; } });
    app.querySelectorAll("[data-folhide]").forEach(b => b.onclick = async () => { const show = b.dataset.on !== "yes", sw = (FOL.switches || {})[slug] || {};
      // After showing a photo, the "Send it to followers" card picks it, ready for the WhatsApp followers.
      if (show) folUpd[slug] = +b.dataset.folhide;
      await save(`/api/portal/updates/${b.dataset.folhide}`, { method: "PATCH", body: JSON.stringify({ hidden: !show }) }, show ? (sw.tell_people ? "On the page. The sponsor and email followers get it by email; WhatsApp followers: tap Send below." : "On the page. Send it to followers below.") : "Hidden");
      if (show) { const c = app.querySelector("[data-folupd]"); if (c) c.closest(".pt-card").scrollIntoView({ block: "start" }); } });
    app.querySelectorAll("[data-mto]").forEach(b => b.onclick = () => { const to = b.dataset.to;
      if (to === "hidden" && !b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Press again"; return; }
      save("/api/portal/followers/media", { method: "POST", body: JSON.stringify({ id: +b.dataset.mto, to }) }, to === "public" ? "On the public page" : to === "sponsor" ? "On the sponsor's page only" : to === "new" ? "Taken off the pages" : "Left out"); });
    app.querySelectorAll("[data-phcard]").forEach(card => { const boxes = [...card.querySelectorAll("input[type=checkbox]")], btns = [...card.querySelectorAll("[data-phgo]")];
      const pics = [...card.querySelectorAll("[data-view] img")].map(im => im.getAttribute("src"));
      card.querySelectorAll("[data-view]").forEach(v => v.onclick = () => photoViewer(pics, +v.dataset.view, i => boxes[i], () => say()));
      const word = { sponsor: n => `Show the ${n} ticked to ${btns[0].dataset.who || "the sponsor"}`, public: () => "Make the ticked public", hidden: () => "Take the ticked back" };
      const say = () => { const n = boxes.filter(c => c.checked).length; btns.forEach(b => { b.disabled = !n; b.textContent = word[b.dataset.phgo](n); }); };
      boxes.forEach(c => c.onchange = say); say();
      btns.forEach(b => b.onclick = async () => { const ids = boxes.filter(c => c.checked).map(c => +c.value), to = b.dataset.phgo; if (!ids.length) return;
        if (to === "public" && !b.dataset.sure) { b.dataset.sure = "1"; b.textContent = `Everyone will see ${ids.length}. Press again`; return; }
        btns.forEach(x => x.disabled = true); b.textContent = "Saving…";
        try { FOL = await api("/api/portal/followers/photos", { method: "POST", body: JSON.stringify({ slug, ids, to }) }); if (to !== "hidden") folUpd[slug] = ids[0]; render();
          toast(to === "sponsor" ? `${ids.length} shown to ${btns[0].dataset.who || "the sponsor"} only` : to === "public" ? `${ids.length} on the public page` : `${ids.length} taken back`); }
        catch (e) { toast(e.message || "Could not save"); say(); } }); });
    const fsw = app.querySelector("[data-folsw]"); if (fsw) fsw.querySelectorAll("input").forEach(i => i.onchange = () => save("/api/portal/followers/switches", { method: "POST", body: JSON.stringify({ slug, [i.name]: i.checked }) }, i.checked ? "Turned on" : "Turned off"));
  }

  // ---------- Money books (Follow every rupee, SURESH 26 Nov 2026, option B) ----------
  // Every gift goes Promised -> Received -> Handed over -> Spent (with receipt) -> Books closed. Each cost and each
  // hand-over shows on the project's money page only after a second team member (not the one who entered it) presses Check.
  let BK = null, bkLoading = false, BK_RULE = "";
  const HOWS = { bank: "Bank transfer", cash: "Cash in hand", other: "Another way" };
  const rsOf = (p, n) => `${String((p && p.currency) || "Rs ")}${Math.round(num(n)).toLocaleString("en-US")}`;
  const gotMsg = (p, h) => [`Hello ${String(h.to || "").split(/\s+/)[0]},`, "", `Raavanaa has sent you ${rsOf(p, h.amount)} for "${p.title}". Please open this link and tick that you received it:`, "", `${HERE}/got/${h.token}`, "",
    "Then please send a photo of every bill from your day link within 14 days. Thank you!", "The Raavanaa team"].join("\n");
  function books(slugIn) {
    const head = sub => `<header class="pt-head"><div><h1>Money books</h1><p class="pt-sub">${sub}</p></div></header>`;
    if (!LIVE) return head("Sign in to the live portal to keep the money books: hand-overs, costs with receipts, bank fees and closing the books.");
    if (!BK) {
      if (!bkLoading) { bkLoading = true; Promise.all([api("/api/portal/books"), fetch("/site.json").then(r => r.json()).catch(() => ({}))]).then(([d, st]) => { BK = d; BK_RULE = st.money_rule || ""; render(); }).catch(e => { bkLoading = false; toast(e.message || "Could not load the money books"); }); }
      return head("Loading…");
    }
    const has = x => BK.costs.some(c => c.slug === x.slug) || BK.handovers.some(h => h.slug === x.slug) || BK.gifts.some(g => g.slug === x.slug);
    const list = P.filter(x => stageNum(x) >= 2 || has(x) || x.money).sort((a, b) => (stageNum(a) === 2 ? 0 : 1) - (stageNum(b) === 2 ? 0 : 1) || a.title.localeCompare(b.title));
    const slug = slugIn && list.some(p => p.slug === slugIn) ? slugIn : (list.find(x => x.slug === "pussellawa-kandy-trip") || list[0] || {}).slug;
    const p = P.find(x => x.slug === slug);
    if (!p) return head("No projects with money yet.");
    const lines = (p.budget || []).map(x => String(x.item || "")).filter(Boolean);
    const costs = BK.costs.filter(c => c.slug === slug), hands = BK.handovers.filter(h => h.slug === slug), gifts = BK.gifts.filter(g => g.slug === slug);
    const closed = BK.closed.find(c => c.slug === slug && c.at);
    const live = costs.filter(c => !c.hidden), liveH = hands.filter(h => !h.hidden);
    const spent = live.filter(c => c.checkedAt).reduce((t, c) => t + c.amount, 0), handed = liveH.filter(h => h.checkedAt).reduce((t, h) => t + h.amount, 0);
    const received = gifts.filter(g => g.status === "received").reduce((t, g) => t + g.counted, 0) + (p.funders || []).filter(f => f.received).reduce((t, f) => t + num(f.amount), 0);
    const waiting = live.filter(c => !c.checkedAt).length + liveH.filter(h => !h.checkedAt).length;
    const checkBtn = (kind, x) => x.checkedAt ? `<span class="pt-pill green">✓ Checked by ${esc(x.checkedBy)}</span> <button type="button" class="pt-btn ghost sm" data-bk="${kind}" data-id="${x.id}" data-check="no">Undo check</button>`
      : x.mine ? `<span class="pt-pill amber">Waiting: someone else on the team checks this</span>` : `<button type="button" class="pt-btn sm" data-bk="${kind}" data-id="${x.id}" data-check="yes">Check: figures and photo are right</button>`;
    const tile = (l, v, s2) => `<div class="pt-stat"><b>${v}</b><span>${l}</span>${s2 ? `<small>${s2}</small>` : ""}</div>`;
    return `${head("Every rupee in and out of a project, checked by two people. Whatever you enter here waits until a second team member presses Check; only then does it show on the project's money page.")}
      <section class="pt-card"><label class="pt-field">Project<select data-bkproj>${list.map(x => `<option value="${esc(x.slug)}" ${x.slug === slug ? "selected" : ""}>${esc(x.title)}</option>`).join("")}</select></label>
        <p class="pt-sub"><a href="/projects/${esc(slug)}/money" target="_blank" rel="noopener">Open its money page</a>${closed ? ` · <b>Books closed</b> ${ago(closed.at)} by ${esc(closed.by)}` : ""}</p>
        <div class="pt-stats">${tile("Budget", rsOf(p, p.goal || (p.budget || []).reduce((t, x) => t + num(x.amount), 0)))}${tile("Received", rsOf(p, received))}${tile("Handed over", rsOf(p, handed), "checked")}${tile("Spent", rsOf(p, spent), "checked")}${tile("Waiting for a check", String(waiting))}</div></section>

      <section class="pt-card"><h2>1. Money in: what reached the bank</h2>
        <p class="pt-sub">Mark a gift "Gift received" in Sponsors &amp; pledges first. Then write what the giver sent in their own money, the rupees that arrived and the bank's fee. The money page shows them openly, by gift, without bank details.</p>
        <ul class="pt-notes">${gifts.map(g => `<li><div><b>${esc(g.name)}</b> <small>${esc(g.ref)} · said "${esc(g.said)}" · counted ${rsOf(p, g.counted)}${g.country ? ` · ${esc(g.country)}` : ""}</small> <span class="pt-pill ${g.status === "received" ? "green" : "amber"}">${g.status === "received" ? `Received${g.receivedOn ? " " + esc(g.receivedOn) : ""}` : "Not received yet"}</span>
          ${g.status === "received" ? `<form class="pt-addline" data-bkgift="${esc(g.ref)}"><label>Sent${g.currency && g.currency !== "LKR" ? ` (${esc(g.currency)})` : ""}<input name="sent" inputmode="decimal" value="${g.sent || ""}" placeholder="100"></label>
            <label>Arrived (Rs)<input name="arrived" inputmode="decimal" value="${g.arrived || ""}" placeholder="22500"></label><label>Bank fee (Rs)<input name="fee" inputmode="decimal" value="${g.fee || ""}" placeholder="500"></label>
            <button class="pt-btn sm" type="submit">Save</button></form>` : ""}</div></li>`).join("") || `<li class="pt-empty">No gifts through the website for this project.</li>`}</ul></section>

      <section class="pt-card"><h2>2. Handed over to the organiser</h2>
        <p class="pt-sub">Each time money goes from Raavanaa to the organiser: how much, when, how and to whom. Then send them their link: they tick "I received it" on their phone.</p>
        ${closed ? "" : `<form class="pt-note-form" data-bkhand><div class="pt-2"><label class="pt-field">Amount (Rs)<input name="amount" inputmode="decimal" required></label><label class="pt-field">Date<input type="date" name="date" value="${new Date().toISOString().slice(0, 10)}"></label></div>
          <div class="pt-2"><label class="pt-field">How<select name="method"><option value="bank">Bank transfer</option><option value="cash">Cash in hand</option><option value="other">Another way</option></select></label>
          <label class="pt-field">To (name)<input name="to_name" maxlength="80" required placeholder="The organiser's name"></label></div>
          <label class="pt-field">Their role<input name="to_role" maxlength="80" placeholder="For example: organiser, teacher"></label>
          <label class="pt-field">Note for the team (bank reference, not shown publicly)<input name="note" maxlength="300"></label>
          <button class="pt-btn" type="submit">Write down the hand-over</button></form>`}
        <ul class="pt-notes">${hands.map(h => `<li class="${h.hidden ? "pt-hid" : ""}"><div><b>${rsOf(p, h.amount)}</b> to ${esc(h.to)}${h.role ? `, ${esc(h.role)}` : ""} <small>${esc(h.date)} · ${esc(HOWS[h.method] || "")} · written by ${esc(h.by)}</small>
          ${h.note ? `<p class="pt-private" style="margin:6px 0">${esc(h.note)}</p>` : ""}
          <p class="pt-golive-btns">${h.confirmed ? `<span class="pt-pill green">✓ ${esc(h.confirmedName)} confirmed ${ago(h.confirmed)}</span>` : `<a class="pt-btn sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(gotMsg(p, h))}">Send their link on WhatsApp</a> <button type="button" class="pt-btn ghost sm" data-bkcopy="${esc(HERE + "/got/" + h.token)}">Copy link</button> <small>Not confirmed yet</small>`}</p>
          <p class="pt-golive-btns">${h.hidden ? "" : checkBtn("handovers", h)} <button type="button" class="pt-btn ghost sm" data-bk="handovers" data-id="${h.id}" data-hide="${h.hidden ? "no" : "yes"}">${h.hidden ? "Put back" : "Remove (a mistake)"}</button></p></div></li>`).join("") || `<li class="pt-empty">No hand-overs written down yet.</li>`}</ul></section>

      <section class="pt-card"><h2>3. Costs, each with its receipt</h2>
        <p class="pt-sub">Bills the organiser sends from the day's phone link land here by themselves. Pick the budget line for each, look at the photo, and press Check. You can also add a cost by hand (with a photo of the bill). Cover names and phone numbers on a receipt before it goes up.</p>
        ${closed ? "" : `<details><summary class="pt-sub"><b>Add a cost by hand</b></summary><form class="pt-note-form" data-bkcost>
          <label class="pt-field">Budget line<select name="line">${lines.map(l => `<option value="${esc(l)}">${esc(l)}</option>`).join("")}<option value="">Something else</option></select></label>
          <label class="pt-field">What was paid for<input name="item" maxlength="120" required></label>
          <div class="pt-2"><label class="pt-field">Amount (Rs)<input name="amount" inputmode="decimal" required></label><label class="pt-field">Date paid<input type="date" name="date" value="${new Date().toISOString().slice(0, 10)}"></label></div>
          <label class="pt-field">Photo of the receipt<input type="file" name="photo" accept="image/*" required></label>
          <label class="pt-field">Short note (shown on the money page, optional)<input name="note" maxlength="300"></label>
          <button class="pt-btn" type="submit">Add the cost</button></form></details>`}
        <ul class="pt-notes">${costs.map(c => `<li class="${c.hidden ? "pt-hid" : ""}"><div style="display:flex;gap:12px;align-items:flex-start">
          ${c.image ? `<a href="${esc(c.image)}" target="_blank" rel="noopener"><img src="${esc(c.image)}" alt="Receipt" style="width:84px;height:110px;object-fit:cover;border-radius:10px;flex:none"></a>` : `<span class="pt-pill red">No photo</span>`}
          <form class="pt-note-form" data-bkedit="${c.id}" style="flex:1;margin:0"><div class="pt-2"><label class="pt-field">What for<input name="item" maxlength="120" value="${esc(c.item)}"></label><label class="pt-field">Amount (Rs)<input name="amount" inputmode="decimal" value="${c.amount}"></label></div>
            <div class="pt-2"><label class="pt-field">Budget line<select name="line">${[...lines, ""].map(l => `<option value="${esc(l)}" ${l === (lines.includes(c.line) ? c.line : "") ? "selected" : ""}>${esc(l || "Something else")}</option>`).join("")}</select></label><label class="pt-field">Date<input type="date" name="date" value="${esc(c.date)}"></label></div>
            <small>From ${esc(c.by)}${c.note ? ` · "${esc(c.note)}"` : ""}</small>
            ${closed ? "" : `<p class="pt-golive-btns"><button class="pt-btn ghost sm" type="submit">Save changes</button> <small>(a change takes the check away)</small></p>
            <p class="pt-golive-btns">${c.hidden ? "" : checkBtn("costs", c)} <button type="button" class="pt-btn ghost sm" data-bk="costs" data-id="${c.id}" data-hide="${c.hidden ? "no" : "yes"}">${c.hidden ? "Put back" : "Remove (a mistake)"}</button></p>`}</form></div></li>`).join("") || `<li class="pt-empty">No costs yet. They come in from the organiser's phone link on the day.</li>`}</ul></section>

      <section class="pt-card"><h2>4. Close the books</h2>
        ${closed ? `<p class="pt-sub"><b>Closed</b> ${ago(closed.at)} by ${esc(closed.by)}. Left over: <b>${rsOf(p, closed.leftover)}</b>${closed.to ? `, went to ${esc(closed.to)}` : ""}.</p>${BK.me.admin ? `<p class="pt-golive-btns"><button type="button" class="pt-btn ghost sm" data-bkreopen>Open the books again</button></p>` : ""}`
        : `<p class="pt-sub">When every cost has its receipt and everything is checked, close the books. The money page then shows "Books closed" and what happened to any money left over. ${BK_RULE ? `The left-over rule on the website: ${esc(BK_RULE)}` : ""}</p>
        ${waiting ? `<p class="pt-private">${waiting} ${waiting === 1 ? "entry is" : "entries are"} still waiting for a check.</p>` : ""}
        <form class="pt-note-form" data-bkclose><div class="pt-2"><label class="pt-field">Left over (Rs)<input name="leftover" inputmode="decimal" value="${Math.max(0, Math.round((handed || received) - spent))}"></label>
          <label class="pt-field">Where it went<input name="leftover_to" maxlength="200" placeholder="For example: the same children's next activity"></label></div>
          <button class="pt-btn" type="submit" ${waiting ? "disabled" : ""}>Close the books</button></form>`}</section>`;
  }
  function wireBooks() {
    if (!LIVE || !BK) return;
    const sel = app.querySelector("[data-bkproj]"); if (!sel) return;
    const slug = sel.value;
    sel.onchange = () => { location.hash = `#/books/${sel.value}`; };
    const save = async (url, opts, msg) => { try { BK = await api(url, opts); render(); if (msg) toast(msg); } catch (e) { toast(e.message || "Could not save"); } };
    app.querySelectorAll("[data-bkgift]").forEach(f => f.onsubmit = e => { e.preventDefault();
      save(`/api/portal/books/gifts/${f.dataset.bkgift}`, { method: "PATCH", body: JSON.stringify({ sent: f.elements.sent.value, arrived: f.elements.arrived.value, fee: f.elements.fee.value }) }, "Saved: the money page shows the fee and what arrived"); });
    const hf = app.querySelector("[data-bkhand]"); if (hf) hf.onsubmit = e => { e.preventDefault(); const v = n => hf.elements[n].value;
      save("/api/portal/books/handovers", { method: "POST", body: JSON.stringify({ slug, amount: v("amount"), date: v("date"), method: v("method"), to_name: v("to_name"), to_role: v("to_role"), note: v("note") }) }, "Written down. Send the organiser their link, and ask a second team member to check it."); };
    const cf = app.querySelector("[data-bkcost]"); if (cf) cf.onsubmit = async e => { e.preventDefault(); const btn = cf.querySelector("button[type=submit]"); btn.disabled = true;
      let image = ""; try { image = await smallPhoto(cf.elements.photo.files[0]); } catch (er) { toast(er.message); btn.disabled = false; return; }
      const v = n => cf.elements[n].value;
      save("/api/portal/books/costs", { method: "POST", body: JSON.stringify({ slug, line: v("line"), item: v("item"), amount: v("amount"), date: v("date"), note: v("note"), image }) }, "Cost added. A second team member checks it before it shows."); };
    app.querySelectorAll("[data-bkedit]").forEach(f => f.onsubmit = e => { e.preventDefault(); const v = n => f.elements[n].value;
      save(`/api/portal/books/costs/${f.dataset.bkedit}`, { method: "PATCH", body: JSON.stringify({ item: v("item"), amount: v("amount"), line: v("line"), date: v("date") }) }, "Saved. It needs a check again."); });
    app.querySelectorAll("[data-bk]").forEach(b => b.onclick = () => {
      const body = b.dataset.check ? { check: b.dataset.check === "yes" } : { hidden: b.dataset.hide === "yes" };
      if (b.dataset.hide === "yes" && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to remove"; return; }
      save(`/api/portal/books/${b.dataset.bk}/${b.dataset.id}`, { method: "PATCH", body: JSON.stringify(body) }, b.dataset.check === "yes" ? "Checked: it shows on the money page now" : "Saved");
    });
    app.querySelectorAll("[data-bkcopy]").forEach(b => b.onclick = () => { navigator.clipboard.writeText(b.dataset.bkcopy).then(() => toast("Link copied"), () => toast(b.dataset.bkcopy)); });
    const cl = app.querySelector("[data-bkclose]"); if (cl) cl.onsubmit = e => { e.preventDefault();
      const btn = cl.querySelector("button[type=submit]"); if (!btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = "Press again to close the books"; return; }
      save("/api/portal/books/close", { method: "POST", body: JSON.stringify({ slug, leftover: cl.elements.leftover.value, leftover_to: cl.elements.leftover_to.value }) }, "Books closed"); };
    const ro = app.querySelector("[data-bkreopen]"); if (ro) ro.onclick = () => save(`/api/portal/books/close/${slug}`, { method: "DELETE" }, "The books are open again");
  }

  // People in charge and the project tracker (SURESH 27 Nov 2026, to-do 24): who asked, who vouched, who approved, each
  // adult in charge's signed agreement, then money, receipts and thank-yous. Activated waits for the person in charge to sign.
  let AG = {}, AGALL = null, agLoading = {};
  const agFirst = n => String(n || "").trim().split(/\s+/).filter(w => !/^(mr|mrs|ms|miss|dr|rev|fr|sir|madam)\.?$/i.test(w))[0] || "";
  const agLink = (slug, x) => `${HERE}/agree?p=${encodeURIComponent(slug)}${x && x.token ? `&t=${x.token}` : x && x.role ? `&role=${encodeURIComponent(String(x.role).toLowerCase())}` : ""}`;
  const agMsg = (p, x) => [`${agFirst(x.name) ? `Hello ${agFirst(x.name)},` : "Hello,"}`, "",
    `Before "${p.title}", Raavanaa asks each adult in charge to read and sign a short agreement: the day is run by you and the school, and Raavanaa's part is finding the funding. It is in English and Tamil and takes about a minute:`,
    agLink(p.slug, x), "", "Thank you,", "The Raavanaa team"].join("\n");
  // Signed means the person in charge signed; when nobody is marked in charge yet, any signature counts.
  const agSigned = a => { if (!a) return false; const ic = a.people.filter(x => x.in_charge); return ic.length ? ic.some(x => x.signed) : a.signatures.some(s => !s.hidden); };
  const agDay = iso => iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " " + new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
  const AG_ROLES = ["Person in charge", "Principal", "Teacher", "Organiser", "Other"];

  function agreements(slugIn) {
    const head = sub => `<header class="pt-head"><div><h1>People in charge</h1><p class="pt-sub">${sub}</p></div></header>`;
    if (!LIVE) return head("This screen works on the real portal once you are signed in.");
    const order = x => ({ 2: 0, 1: 1, 3: 2 })[stageNum(x)];
    const list = P.slice().sort((a, b) => order(a) - order(b) || a.title.localeCompare(b.title));
    const slug = slugIn && P.some(p => p.slug === slugIn) ? slugIn : (list[0] || {}).slug;
    const p = P.find(x => x.slug === slug);
    if (!p) return head("No projects yet.");
    if (!AGALL && !agLoading._all) { agLoading._all = true; api("/api/agreements").then(d => { AGALL = d.projects || {}; render(); }).catch(() => { AGALL = {}; }); }
    const a = AG[slug];
    if (!a) {
      if (!agLoading[slug]) { agLoading[slug] = true; api(`/api/agreements/${encodeURIComponent(slug)}`).then(d => { AG[slug] = d; agLoading[slug] = false; render(); }).catch(e => { agLoading[slug] = false; toast(e.message || "Could not load"); }); }
      return head("Loading…");
    }
    const n = stageNum(p), b = budget(p), signed = agSigned(a);
    const cnt = s => { const x = (AGALL || {})[s]; return x ? ` · ${x.signed} signed` : ""; };
    const step = (state, title, sub, extra = "") => `<li class="ag-${state}"><span class="ag-dot">${state === "ok" ? "✓" : state === "miss" ? "!" : "·"}</span><div><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}${extra}</div></li>`;
    const vouchesHere = (VOICES_P || []).filter(v => v.slug === slug && v.kind === "vouch" && !v.hidden);
    // One source with the public pages (SURESH 25 Dec 2026): the project's voucher (endorsed_by) counts as a vouch here too.
    const vNames = [...new Set([...(p.endorsed_by ? [p.endorsed_by] : []), ...a.vouches.map(v => v.name), ...vouchesHere.map(v => v.name)].filter(Boolean).map(x => String(x).trim()))];
    // The one money tick (task "funds") that the people page and Project Smile read.
    const fundsT = (a.tasks || []).find(t => t.task_key === "funds" && t.done);
    const personStep = x => {
      const wa = /\d{7,}/.test(String(x.contact).replace(/\D/g, "")) ? waNum(x.contact) : "", em = /@/.test(x.contact) ? x.contact : "";
      const btns = x.signed ? "" : `<p class="pt-golive-btns">
          ${wa ? `<a class="pt-btn sm ag-wa" data-agask="${x.id}" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent(agMsg(p, x))}">Ask to sign on WhatsApp</a>`
            : `<a class="pt-btn sm ag-wa" data-agask="${x.id}" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(agMsg(p, x))}">Ask to sign on WhatsApp</a>`}
          ${em ? `<a class="pt-btn ghost sm" data-agask="${x.id}" href="mailto:${esc(em)}?subject=${encodeURIComponent("Please sign: " + p.title)}&body=${encodeURIComponent(agMsg(p, x))}">Email</a>` : ""}
          <button type="button" class="pt-btn ghost sm" data-agcopy="${esc(agLink(slug, x))}">Copy link</button>
          <button type="button" class="pt-btn ghost sm" data-agrm="${x.id}">Remove</button></p>`;
      return step(x.signed ? "ok" : "miss", `Agreement: ${esc(x.role)}${x.signed ? "" : " · Not yet"}`,
        x.signed ? `${esc(x.signed.name)} · signed ${agDay(x.signed.at)}${x.signed.source === "email" ? " (by email)" : ""}`
          : `${x.name ? esc(x.name) + " · " : ""}${x.asked_at ? `asked ${ago(x.asked_at)}` : "not asked yet"}${x.in_charge ? " · in charge" : ""}`, btns);
    };
    const matched = new Set(a.people.filter(x => x.signed).map(x => x.signed.id));
    // The same person signing twice shows once (the first signature), with the later time noted.
    const seenSig = {}, extraSigs = [];
    a.signatures.filter(s => !s.hidden && !matched.has(s.id)).forEach(s => { const k = String(s.name || "").toLowerCase().replace(/\s+/g, " ").trim() + "|" + String(s.role || "").toLowerCase();
      if (seenSig[k]) { seenSig[k].again = s.signed_at; return; } seenSig[k] = s; extraSigs.push(s); });
    const steps = [
      step(a.request || p.submitted_by || (p.consent && p.consent.requested_by) ? "ok" : "later", "Requested by", (p.consent && p.consent.requested_by) ? esc(p.consent.requested_by) + (a.request ? ` · ${a.request.ref}` : "") : a.request ? `${esc(a.request.by)} · ${a.request.ref}` : esc(p.submitted_by || "Not recorded")),
      step(vNames.length ? "ok" : "later", "Vouched by", vNames.length ? esc(vNames.slice(0, 4).join(", ")) + (vNames.length > 4 ? ` and ${vNames.length - 4} more` : "") : "No vouches yet (not needed to go live)"),
      step(p.verified ? "ok" : "miss", "Approved and posted", p.verified ? (a.approved ? `${esc(a.approved.by || "The team")} · ${agDay(a.approved.at)}` : esc(p.verified_label || "Checked by Raavanaa")) : "Waiting for your approval"),
      ...a.people.map(personStep),
      ...extraSigs.map(s => step("ok", `Agreement: ${esc(s.role || "signed")}`, `${esc(s.name)}${s.organisation ? " · " + esc(s.organisation) : ""} · signed ${agDay(s.signed_at)}${s.again ? ` (signed again ${agDay(s.again)})` : ""}${s.source === "email" ? " (by email)" : ""}`,
        ` <button type="button" class="pt-btn ghost sm" data-aghide="${s.id}">Hide</button>`)),
      ...(!a.people.length && !extraSigs.length ? [step("miss", "Agreement · nobody asked yet", "Add the person in charge below, then send them their link.")] : []),
      step(b.goal && b.raised >= b.goal * 0.995 ? "ok" : "later", "Funding found", b.goal ? `Rs ${Math.round(b.raised).toLocaleString("en-US")} of Rs ${Math.round(b.goal).toLocaleString("en-US")}` : "No goal set"),
      step((a.handed && a.handed.n) || fundsT ? "ok" : "later", "Money handed over", a.handed && a.handed.n ? `Rs ${Math.round(a.handed.total).toLocaleString("en-US")} · ${a.handed.n} hand-over${a.handed.n > 1 ? "s" : ""}${fundsT ? " · funds received ticked" : ""}`
        : fundsT ? `Funds received, ticked by ${esc(fundsT.done_by || "the organiser")} · ${agDay(fundsT.done_at)} (same tick as the people page and Project Smile)` : signed ? "Not yet · ticked as Funds received on the people page" : "After the agreement is signed"),
      step(a.receipts.n ? "ok" : "later", "Receipts in", a.receipts.n ? `${a.receipts.n} receipt${a.receipts.n > 1 ? "s" : ""} · Rs ${Math.round(a.receipts.total).toLocaleString("en-US")}` : "Due 14 days after the day"),
      step(a.thanks.n ? "ok" : "later", "Thank-you sent to sponsors", a.thanks.n ? `${a.thanks.n} page${a.thanks.n > 1 ? "s" : ""} · ${a.thanks.opened} opened` : "From the children and the school")
    ];
    const done = steps.filter(s => s.startsWith('<li class="ag-ok"')).length;
    const have = new Set(a.people.map(x => (x.name || "").toLowerCase()));
    const sugg = [];
    if (a.request && a.request.in_charge && !have.has(String(a.request.in_charge.name).toLowerCase())) sugg.push({ name: a.request.in_charge.name, role: "Person in charge", contact: a.request.in_charge.phone || a.request.in_charge.email || "", in_charge: true });
    if (a.request && a.request.by && !have.has(a.request.by.toLowerCase())) sugg.push({ name: a.request.by, role: "Organiser", contact: "", in_charge: !(a.request.in_charge) });
    if (!a.request && p.submitted_by && !have.has(String(p.submitted_by).toLowerCase())) sugg.push({ name: p.submitted_by, role: "Organiser", contact: "", in_charge: false });
    if (!a.people.some(x => /principal/i.test(x.role))) sugg.push({ name: "", role: "Principal", contact: "", in_charge: true });
    return `${head("One agreement for everyone; each adult in charge signs it on their own phone. Signatures land here by themselves and tick the project's steps. A project waits for the person in charge to sign before it counts as Activated.")}
      <section class="pt-card"><label class="pt-field">Project<select data-agproj>${list.map(x => `<option value="${esc(x.slug)}" ${x.slug === slug ? "selected" : ""}>${esc(x.title)} · ${["Initiated", "Activated", "Impact"][stageNum(x) - 1]}${cnt(x.slug)}</option>`).join("")}</select></label>
        <p class="pt-sub"><a href="/projects/${esc(slug)}" target="_blank" rel="noopener">Open the project page</a> · <a href="${esc(agLink(slug))}" target="_blank" rel="noopener">Open the agreement page</a></p></section>
      <section class="pt-card ag-track"><h2>Who is behind this project <span class="pt-count">${done} of ${steps.length} done</span></h2>
        <div class="ag-stages"><span class="g">Initiated</span><span class="${n >= 2 && signed ? "g" : n >= 2 || (b.goal && b.raised >= b.goal * 0.995) ? "lock" : ""}">${n >= 2 && !signed ? "🔒 " : ""}Activated</span><span class="${n === 3 ? "g" : ""}">Impact</span></div>
        <ol class="ag-steps">${steps.join("")}</ol>
        ${!signed ? `<p class="ag-warn">🔒 Until the person in charge signs, this project should not move to <b>Activated</b> and no money is handed over.${n >= 2 ? " It is fully funded and shows as Activated on the website: ask them to sign today." : ""}</p>` : ""}</section>
      ${crewCard(a, slug)}
      <section class="pt-card"><h2>Add someone who must sign</h2>
        ${sugg.length ? `<p class="pt-golive-btns">${sugg.map((s, i) => `<button type="button" class="pt-btn ghost sm" data-agsug="${i}">+ ${esc(s.name ? `${s.name} (${s.role})` : s.role)}</button>`).join("")}</p>` : ""}
        <form data-agadd><label class="pt-field">Name (leave empty if you don't know it; they type it)<input name="name" maxlength="120"></label>
          <label class="pt-field">Role<select name="role">${AG_ROLES.map(r => `<option>${r}</option>`).join("")}</select></label>
          <label class="pt-field">WhatsApp number or email (private)<input name="contact" maxlength="120" placeholder="077 123 4567"></label>
          <label class="pt-fol-tick"><input type="checkbox" name="in_charge"> In charge of the day (their signature unlocks Activated)</label>
          <button class="pt-btn" type="submit">Add</button></form></section>
      <section class="pt-card"><details><summary class="pt-sub">A signature that came by email or WhatsApp (before this screen existed)</summary>
        <form data-agsig><label class="pt-field">Name<input name="name" maxlength="120" required></label>
          <label class="pt-field">Role<select name="role">${AG_ROLES.map(r => `<option>${r}</option>`).join("")}</select></label>
          <label class="pt-field">School or organisation<input name="organisation" maxlength="160"></label>
          <label class="pt-field">Phone<input name="phone" maxlength="40"></label>
          <label class="pt-field">When they signed<input name="signed_at" type="datetime-local"></label>
          ${a.people.length ? `<label class="pt-field">Is this one of the people above?<select name="person_id"><option value="">No</option>${a.people.filter(x => !x.signed).map(x => `<option value="${x.id}">${esc(x.name || x.role)} (${esc(x.role)})</option>`).join("")}</select></label>` : ""}
          <button class="pt-btn" type="submit">Save the signature</button></form></details></section>
      ${a.signatures.some(s => s.hidden) ? `<section class="pt-card"><h2>Hidden signatures</h2><ul class="pt-notes">${a.signatures.filter(s => s.hidden).map(s => `<li class="pt-hid"><div><b>${esc(s.name)}</b> <small>${esc(s.role)} · ${agDay(s.signed_at)}</small> <button type="button" class="pt-btn ghost sm" data-agshow="${s.id}">Show again</button></div></li>`).join("")}</ul></section>` : ""}
      <script type="application/json" id="ag-sugg">${JSON.stringify(sugg).replace(/</g, "\\u003c")}</script>`;
  }
  // The crew for the day (24 Dec 2026): volunteers and parents who joined on /consent, with their optional phone and email,
  // the headcount and the day's ticked tasks. Contacts are team only; the page shows first names only if they ticked.
  function crewCard(a, slug) {
    const crew = a.crew || [], live = crew.filter(c => !c.hidden), tasks = (a.tasks || []).filter(t => t.done);
    const h = a.headcount;
    const row = c => `<li class="pt-crew-row${c.hidden ? " pt-hid" : ""}"><div><b>${esc(c.name)}</b> <small>${esc(c.role || "")}</small><small class="pt-crew-c">${c.phone ? `<a href="https://wa.me/${waNum(c.phone)}" target="_blank" rel="noopener">${esc(c.phone)}</a>` : ""}${c.phone && c.email ? " · " : ""}${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ""}</small><small class="pt-crew-c">${c.keep_in_touch ? "keep in touch · " : ""}${c.show_name ? " · first name shown" : ""}${c.waiting ? " · <b>waiting to sign</b> (added by the organiser) · " : ""}${agDay(c.created_at)}</small>
      <button type="button" class="pt-btn ghost sm" data-agcrew="${c.id}" data-hide="${c.hidden ? 0 : 1}">${c.hidden ? "Show again" : "Remove from page"}</button></div></li>`;
    const csv = live.map(c => [c.name, c.role, c.phone, c.email].map(x => `"${String(x || "").replace(/"/g, '""')}"`).join(",")).join("\n");
    return `<section class="pt-card"><h2>The crew for the day <span class="pt-count">${live.length}</span></h2>
      <p class="pt-sub"><a href="/projects/${esc(slug)}/people" target="_blank" rel="noopener"><b>People page</b></a> · <a href="/consent?p=${esc(slug)}" target="_blank" rel="noopener">Consent page</a> (organisers, volunteers, parents) · <a href="/track?p=${esc(slug)}" target="_blank" rel="noopener">Follow link for sponsors</a>${h ? ` · Going: ${h.children} children, ${h.parents} parents, ${h.adults} other adults` : ""}${tasks.length ? ` · ${tasks.length} task${tasks.length > 1 ? "s" : ""} ticked` : ""}</p>
      ${sponsorLinks(a, slug)}
      <h3 class="pt-crew-h">Who signed (${live.length})</h3>
      ${crew.length ? `<ul class="pt-notes">${crew.map(row).join("")}</ul>${live.length ? `<p class="pt-golive-btns"><button type="button" class="pt-btn ghost sm" data-agcsv="${esc("Name,Role,Phone,Email\n" + csv)}">Copy the list (CSV)</button></p>` : ""}` : `<p class="pt-sub">Nobody has joined yet. Send the consent page to the organisers; volunteers and parents add themselves there.</p>`}</section>`;
  }
  // A sponsor's own link to the People page (24 Dec 2026): "Dear <name>", their gift, where things stand. No sign-in.
  function sponsorLinks(a, slug) {
    const links = a.sponsors || [], gifts = a.gifts || [], url = t => `${location.origin}/projects/${slug}/people?s=${t}`;
    const msg = (l) => `Dear ${l.to_name}, thank you. Here is your own Project Smile page. Sign in once and follow everything, from the money arriving to the photos of the day and the children's thank-you: ${url(l.token)}`;
    const have = new Set(links.map(l => l.give_ref).filter(Boolean));
    return `<div class="pt-sponsor-links"><h3 style="margin:14px 0 2px;font-size:1rem">Project Smile links (each sponsor's private page)</h3><p class="pt-sub" style="margin:0 0 6px">For someone who gave to this project.</p>
      ${links.length ? `<ul class="pt-notes">${links.map(l => `<li class="${l.hidden ? "pt-hid" : ""}"><div><b>${esc(l.to_name)}</b> <small>${l.give_ref ? esc(l.give_ref) + " · " : ""}${l.in_name ? "in the name of " + esc(l.in_name) + " · " : ""}${l.opened_at ? "opened " + ago(l.opened_at) : "not opened yet"}${l.claimed_email ? " · ✓ signed in as " + esc(l.claimed_email) : ""}</small>
        <p class="pt-golive-btns"><a class="pt-btn sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg(l))}">Send on WhatsApp</a>
        <button type="button" class="pt-btn ghost sm" data-agcopy="${esc(url(l.token))}">Copy link</button>
        <a class="pt-btn ghost sm" target="_blank" rel="noopener" href="${esc(url(l.token))}">Open</a>
        <button type="button" class="pt-btn ghost sm" data-agsp="${esc(l.token)}" data-hide="${l.hidden ? 0 : 1}">${l.hidden ? "Turn on" : "Turn off"}</button></p></div></li>`).join("")}</ul>` : ""}
      <form data-agspadd class="pt-note-form"><label class="pt-field">Gift<select name="give_ref"><option value="">No gift on the website</option>${gifts.map(g => `<option value="${esc(g.ref)}" data-name="${esc(g.name)}" data-in="${esc(g.in_name || "")}" ${have.has(g.ref) ? "" : "selected"}>${esc(g.ref)} · ${esc(g.name)} · ${esc(g.amount)}</option>`).join("")}</select></label>
        <label class="pt-field">Dear … (as it shows on their page)<input name="to_name" maxlength="120" placeholder="Elankes and Breyanka"></label>
        <label class="pt-field">In the name of (optional)<input name="in_name" maxlength="120"></label>
        <label class="pt-field">A line from the team (optional)<input name="note" maxlength="400"></label>
        <button class="pt-btn" type="submit">Make a Project Smile link</button></form></div><hr class="pt-sep">
      <div class="pt-smvid"><h3 class="pt-crew-h">Video for the sponsor's page</h3><p class="pt-sub">Plays only on this project's Project Smile pages, for the signed-in sponsor and the family they share with. Not on any public page. Up to 5.5 MB (about 20 seconds from a phone).</p>
        ${(a.videos || []).map(v => `<p class="pt-golive-btns"><b>${esc(v.title)}</b> <small>${Math.round(v.size / 1e5) / 10} MB · ${ago(v.at)}</small> <button type="button" class="pt-btn ghost sm" data-agvdel="${esc(v.id)}">Remove</button></p>`).join("")}
        <form data-agvid class="pt-note-form"><label class="pt-field">Video<input type="file" name="file" accept="video/*" required></label><label class="pt-field">A line under it (optional)<input name="title" maxlength="120" placeholder="On the way to the beach"></label><button class="pt-btn" type="submit">Put it on the sponsor's page</button></form></div>`;
  }
  function wireAgreements(slugIn) {
    const sel = app.querySelector("[data-agproj]"); if (!sel) return;
    const slug = sel.value;
    sel.onchange = () => { location.hash = `#/agreements/${sel.value}`; };
    const save = async (url, opts, msg) => { try { AG[slug] = await api(url, opts); AGALL = null; agLoading._all = false; render(); toast(msg); } catch (e) { toast(e.message || "Could not save"); } };
    const add = body => save(`/api/agreements/${encodeURIComponent(slug)}/people`, { method: "POST", body: JSON.stringify(body) }, "Added. Now send them their link.");
    const f = app.querySelector("[data-agadd]");
    if (f) f.onsubmit = e => { e.preventDefault(); add({ name: f.elements.name.value, role: f.elements.role.value, contact: f.elements.contact.value, in_charge: f.elements.in_charge.checked }); };
    let sugg = []; try { sugg = JSON.parse((app.querySelector("#ag-sugg") || {}).textContent || "[]"); } catch (e) { /* none */ }
    app.querySelectorAll("[data-agsug]").forEach(b => b.onclick = () => add(sugg[+b.dataset.agsug]));
    app.querySelectorAll("[data-agask]").forEach(b => b.addEventListener("click", () => { api(`/api/agreements/people/${b.dataset.agask}`, { method: "PATCH", body: JSON.stringify({ asked: true }) }).then(d => { AG[slug] = d; }).catch(() => {}); }));
    app.querySelectorAll("[data-agcopy]").forEach(b => b.onclick = () => { navigator.clipboard.writeText(b.dataset.agcopy).then(() => toast("Link copied"), () => toast(b.dataset.agcopy)); });
    app.querySelectorAll("[data-agrm]").forEach(b => b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to remove"; return; } save(`/api/agreements/people/${b.dataset.agrm}`, { method: "PATCH", body: JSON.stringify({ removed: true }) }, "Removed"); });
    app.querySelectorAll("[data-aghide]").forEach(b => b.onclick = () => save(`/api/agreements/signatures/${b.dataset.aghide}`, { method: "PATCH", body: JSON.stringify({ hidden: true }) }, "Hidden"));
    app.querySelectorAll("[data-agshow]").forEach(b => b.onclick = () => save(`/api/agreements/signatures/${b.dataset.agshow}`, { method: "PATCH", body: JSON.stringify({ hidden: false }) }, "Shown again"));
    app.querySelectorAll("[data-agcrew]").forEach(b => b.onclick = () => save(`/api/agreements/crew/${b.dataset.agcrew}`, { method: "PATCH", body: JSON.stringify({ hidden: b.dataset.hide === "1" }) }, b.dataset.hide === "1" ? "Hidden" : "Shown again"));
    app.querySelectorAll("[data-agsp]").forEach(b => b.onclick = () => save(`/api/agreements/sponsors/${b.dataset.agsp}`, { method: "PATCH", body: JSON.stringify({ hidden: b.dataset.hide === "1" }) }, b.dataset.hide === "1" ? "Turned off" : "Turned on"));
    const vf = app.querySelector("[data-agvid]");
    if (vf) vf.onsubmit = async e => { e.preventDefault(); const f = vf.file.files[0]; if (!f) return; const btn = vf.querySelector("button"); btn.disabled = true; btn.textContent = "Uploading…";
      try { const tk = await window.raavAuth.token(); const r = await fetch(`/api/agreements/${encodeURIComponent(slug)}/videos?title=${encodeURIComponent(vf.title.value)}`, { method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": /^video\//.test(f.type) ? f.type : "video/mp4" }, body: f });
        const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Could not upload"); delete AG[slug]; render(); toast("On the sponsor's page now"); } catch (er) { toast(er.message || "Could not upload"); btn.disabled = false; btn.textContent = "Put it on the sponsor's page"; } };
    app.querySelectorAll("[data-agvdel]").forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to remove"; return; }
      try { await api(`/api/agreements/${encodeURIComponent(slug)}/videos/${b.dataset.agvdel}`, { method: "DELETE" }); delete AG[slug]; render(); toast("Removed"); } catch (er) { toast(er.message || "Could not remove"); } });
    const spf = app.querySelector("[data-agspadd]");
    if (spf) { const fill = () => { const o = spf.give_ref.selectedOptions[0]; if (o && o.dataset.name && !spf.to_name.dataset.typed) spf.to_name.value = o.dataset.name; if (o && o.dataset.in && !spf.in_name.value) spf.in_name.value = o.dataset.in; };
      spf.to_name.addEventListener("input", () => { spf.to_name.dataset.typed = 1; }); spf.give_ref.addEventListener("change", fill); fill();
      spf.onsubmit = e => { e.preventDefault(); save(`/api/agreements/${encodeURIComponent(slug)}/sponsors`, { method: "POST", body: JSON.stringify({ give_ref: spf.give_ref.value, to_name: spf.to_name.value, in_name: spf.in_name.value, note: spf.note.value }) }, "Sponsor link made. Send it on WhatsApp."); }; }
    app.querySelectorAll("[data-agcsv]").forEach(b => b.onclick = () => { navigator.clipboard.writeText(b.dataset.agcsv).then(() => toast("List copied"), () => toast("Could not copy")); });
    const g = app.querySelector("[data-agsig]");
    if (g) g.onsubmit = e => { e.preventDefault(); const v = k => (g.elements[k] || {}).value || "";
      save(`/api/agreements/${encodeURIComponent(slug)}/signatures`, { method: "POST", body: JSON.stringify({ name: v("name"), role: v("role"), organisation: v("organisation"), phone: v("phone"), signed_at: v("signed_at") ? new Date(v("signed_at")).toISOString() : "", person_id: v("person_id") }) }, "Signature saved"); };
  }

  // Today's materials (SURESH 27 Nov 2026): everything organisers send to the Raavanaa WhatsApp number, their phone link
  // for the day and their private album, filed by project. The checks sort it; nothing is public until the team ticks it.
  let MATALL = null; const MAT = {}, matLoading = {};
  const matLoad = (key, url, store) => { if (matLoading[key]) return; matLoading[key] = true;
    api(url).then(d => { store(d); matLoading[key] = false; render(); }).catch(e => { matLoading[key] = false; toast(e.message || "Could not load"); }); };
  const MAT_DAY_NOTE = "Good morning from Raavanaa! Today, please send 3 or 4 photos during the day to the Raavanaa WhatsApp number, so the givers can follow along. After the trip, choose your best 10 photos and send only those. Keep the rest on your phone; you can add them to the school's private album later. Write \"bill\" with each receipt photo. Please no children's names. Thank you!";
  function materials(slugIn) {
    const head = sub => `<header class="pt-head"><div><h1>Today's materials</h1><p class="pt-sub">${sub}</p></div></header>`;
    if (!LIVE) return head("This screen works on the real portal once you are signed in.");
    if (!MATALL) { matLoad("_all", "/api/materials", d => { MATALL = d; }); return head("Loading…"); }
    const list = MATALL.projects.slice().sort((a, b) => (b.fresh - a.fresh) || (b.items - a.items) || a.title.localeCompare(b.title));
    const slug = slugIn === "_unsorted" || list.some(p => p.slug === slugIn) ? slugIn : ((list.find(p => p.items) || list[0] || {}).slug || "_unsorted");
    const wa = MATALL.whatsapp, ready = wa.token && wa.secret && wa.verify;
    const setup = `${!ready ? `<section class="pt-card mt-setup"><h2>The Raavanaa WhatsApp number is not connected yet</h2>
        <p class="pt-sub">Until then, organisers use their phone link for the day and the private album. What is still missing in Netlify: ${[!wa.token && "WHATSAPP_TOKEN", !wa.secret && "WHATSAPP_APP_SECRET", !wa.verify && "WHATSAPP_VERIFY_TOKEN"].filter(Boolean).join(", ")}.
        The address to give Meta for the webhook: <code>${esc(wa.webhook)}</code></p></section>` : ""}
      ${!MATALL.gemini ? `<section class="pt-card mt-setup"><p class="pt-sub">GEMINI_API_KEY is not set, so only the free checks run (blurry, dark, near-duplicate).</p></section>` : ""}`;
    const picker = `<section class="pt-card"><label class="pt-field">Project<select data-matproj>
        ${MATALL.unsorted ? `<option value="_unsorted" ${slug === "_unsorted" ? "selected" : ""}>Not sorted yet (${MATALL.unsorted})</option>` : ""}
        ${list.map(p => `<option value="${esc(p.slug)}" ${p.slug === slug ? "selected" : ""}>${esc(p.title)}${p.items ? ` · ${p.items} item${p.items === 1 ? "" : "s"}${p.fresh ? `, ${p.fresh} new` : ""}` : ""}</option>`).join("")}</select></label>
        <p class="pt-sub"><button type="button" class="pt-btn ghost sm" data-matreload>Refresh</button></p></section>`;
    const d = MAT[slug];
    if (!d) { matLoad(slug, `/api/materials/${encodeURIComponent(slug)}`, x => { MAT[slug] = x; }); return head("Loading…") + setup + picker; }
    const it = d.items, sugg = new Set(d.suggested);
    const when = iso => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" });
    const from = m => m.source === "whatsapp" ? `WhatsApp ${esc(m.senderName || "")} +${esc(m.sender)}` : m.source === "day" ? "Phone link" : m.source === "album" ? "Album" : esc(m.source);
    const aiNote = m => m.aiStatus === "fetch" || m.aiStatus === "fetch-running" ? "Downloading…" : m.aiStatus === "queued" || m.aiStatus === "queued-running" ? "Checking…" : m.aiStatus === "failed" ? `Check failed <button type="button" class="pt-btn ghost sm" data-matcheck="${m.id}">Try again</button>` : "";
    const tile = (m, tick) => `<figure class="mt-tile${m.ai.child_face ? " face" : ""}">
        ${m.url ? `<a href="${esc(m.url)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(m.url)}" alt=""></a>` : `<div class="mt-wait">${aiNote(m) || "Waiting"}</div>`}
        <figcaption>${tick ? `<label><input type="checkbox" data-matpick="${m.id}" ${sugg.has(m.id) ? "checked" : ""}> Publish</label>` : ""}
          ${m.ai.child_face ? `<span class="mt-badge">Child's face: needs the parents' yes</span>` : ""}
          ${m.ai.quality ? `<small>Score ${m.ai.quality}/10${m.ai.caption ? ` · ${esc(m.ai.caption)}` : ""}</small>` : ""}
          ${m.reason && m.status === "set_aside" ? `<small>Set aside: ${esc(m.reason)}</small>` : ""}
          ${m.caption ? `<small>“${esc(m.caption)}”</small>` : ""}<small>${from(m)} · ${when(m.at)}</small> ${aiNote(m) && m.url ? `<small>${aiNote(m)}</small>` : ""}
          <span class="mt-acts">${m.status === "set_aside" || m.status === "hidden" ? `<button type="button" class="pt-btn ghost sm" data-matst="${m.id}" data-to="new">Bring back</button>` : m.status === "new" ? `<button type="button" class="pt-btn ghost sm" data-matst="${m.id}" data-to="set_aside">Set aside</button>` : ""}
          ${m.status !== "hidden" && m.status !== "published" ? `<button type="button" class="pt-btn ghost sm" data-matst="${m.id}" data-to="hidden">Hide</button>` : ""}
          ${slug === "_unsorted" ? `<select data-matfile="${m.id}"><option value="">File under…</option>${list.map(p => `<option value="${esc(p.slug)}">${esc(p.title)}</option>`).join("")}</select>` : ""}</span></figcaption></figure>`;
    const photos = it.filter(m => m.kind === "photo");
    const isBill = m => m.status === "new" && (m.ai.receipt || m.ai.hint === "bill");
    const bills = photos.filter(isBill);
    const best = photos.filter(m => sugg.has(m.id));
    const rest = photos.filter(m => m.status === "new" && !sugg.has(m.id) && !isBill(m));
    const aside = photos.filter(m => m.status === "set_aside");
    const done = photos.filter(m => m.status === "published" || m.status === "bill_added");
    const voices = it.filter(m => m.kind === "audio" && m.status !== "hidden"), videos = it.filter(m => m.kind === "video" && m.status !== "hidden");
    const docs = it.filter(m => m.kind === "document" && m.status !== "hidden"), texts = it.filter(m => m.kind === "text" && m.status !== "hidden");
    const hidden = it.filter(m => m.status === "hidden");
    const sec = (title, sub, body, open = true) => body ? `<section class="pt-card"><details class="mt-sec" ${open ? "open" : ""}><summary><h2>${title}</h2></summary>${sub ? `<p class="pt-sub">${sub}</p>` : ""}${body}</details></section>` : "";
    const grid = (ms, tick) => ms.length ? `<div class="mt-grid">${ms.map(m => tile(m, tick)).join("")}</div>` : "";
    if (slug === "_unsorted") return head("Messages from phones we don't know yet, or from someone who still has to pick a project. File each one under its project; the rest from the same phone follows.") + setup + picker
      + sec(`Not sorted yet <span class="pt-count">${it.length}</span>`, "", grid(it.filter(m => m.kind !== "text")) + texts.map(m => `<p class="mt-text">“${esc(m.caption)}” <small>${from(m)} · ${when(m.at)}</small></p>`).join("")) ;
    const people = d.people.filter(x => x.phone);
    const dayNote = people.length ? `<section class="pt-card"><h2>Morning note to the organisers</h2><p class="pt-sub">Opens WhatsApp with the note written for you (free). It asks for a few photos on the day and only the best 10 after.</p>
        <p class="pt-golive-btns">${people.map(x => `<a class="pt-btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${esc(x.phone)}?text=${encodeURIComponent(MAT_DAY_NOTE)}">Send to ${esc(x.name || x.role)}</a>`).join("")}</p></section>`
      : `<section class="pt-card"><p class="pt-sub">Add the organisers' WhatsApp numbers under <a href="#/agreements/${esc(slug)}">People in charge</a>: that is how the Raavanaa number knows which project their photos are for.</p></section>`;
    const albums = `<section class="pt-card"><h2>Private album for the school and organisers</h2>
        <p class="pt-sub">Everything sent for this event, by private link only. Never public, never for givers. They can add their other photos there too.</p>
        ${d.albums.filter(a => !a.stopped).map(a => { const u = `${location.origin}/album/${a.token}`; return `<p class="mt-link"><b>${esc(a.label || "Album link")}</b> <a href="${esc(u)}" target="_blank" rel="noopener">Open</a>
          <button type="button" class="pt-btn ghost sm" data-matcopy="${esc(u)}">Copy</button>
          <a class="pt-btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Your private Raavanaa album for this event: ${u}\nOnly for the school and the organisers. Please do not forward it.`)}">Send on WhatsApp</a>
          <a class="pt-btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Thank you for the trip! Please ask each child to draw and write about the day. The letter: ${location.origin}/letter?p=${slug}&a=${a.token}\nWhen the pages are ready, send the photos straight to Raavanaa here: ${u}\n\nநன்றி! தமிழில்: ${location.origin}/letter?p=${slug}&lang=ta&a=${a.token}`)}">Send the teacher letter</a>
          <button type="button" class="pt-btn ghost sm" data-matstop="${esc(a.token)}">Stop</button></p>`; }).join("")}
        ${(() => { const ppl = dayPeople(P.find(x => x.slug === slug), slug); return `<form data-matalbum class="mt-row pt-addline">${ppl && ppl.length ? `<select name="who" aria-label="Who it is for">${ppl.map((x, i) => `<option value="${i}" data-name="${esc(x.name)}">${esc(x.name)} · ${esc(x.role)}</option>`).join("")}<option value="other">Someone else…</option></select><input name="label" maxlength="80" placeholder="Their name" hidden>` : `<input name="label" maxlength="80" placeholder="Who it is for, e.g. the principal">`}<button class="pt-btn sm" type="submit">Make an album link</button></form>`; })()}</section>`;
    const pub = best.length || rest.length ? `<form data-matpub><label class="pt-field">Title for the project page<input name="title" maxlength="120" placeholder="For example: At the Temple of the Tooth"></label>
        <label class="pt-field">A line or two (optional)<textarea name="body" rows="2" maxlength="1200"></textarea></label>
        ${photos.some(m => m.ai.child_face && m.status === "new") ? `<label class="pt-fol-tick"><input type="checkbox" name="permission"> The parents agreed to the ticked photos that show a child's face</label>` : ""}
        <button class="pt-btn" type="submit">Publish the ticked photos</button><small class="pt-sub"> They go to "Live from the day" on the project page and to followers.</small></form>` : "";
    const billBox = m => `<form class="mt-bill" data-matbill="${m.id}"><a href="${esc(m.url)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(m.url)}" alt="Receipt"></a><div>
        <p class="pt-sub">${m.ai.shop ? `Read: <b>${esc(m.ai.shop)}</b>${m.ai.date ? `, ${esc(m.ai.date)}` : ""}${m.ai.amount ? `, total ${esc(m.ai.currency || "")} ${esc(m.ai.amount)}` : ""}. Check it against the photo.` : aiNote(m) || "Type what the receipt says."} <small>${from(m)} · ${when(m.at)}</small></p>
        <label class="pt-field">What was paid for<input name="item" maxlength="120" value="${esc(m.ai.what || "")}"></label>
        <label class="pt-field">Amount (Rs)<input name="amount" inputmode="decimal" value="${esc(String(m.ai.amount || "").replace(/[^\d.]/g, ""))}"></label>
        ${d.budget.length ? `<label class="pt-field">Budget line<select name="line"><option value="">Something else</option>${d.budget.map(x => `<option>${esc(x)}</option>`).join("")}</select></label>` : ""}
        <button class="pt-btn sm" type="submit">Send to Money books</button> <button type="button" class="pt-btn ghost sm" data-matnotbill="${m.id}">Not a bill</button>
        <small class="pt-sub"> A second team member checks it there before it shows on the money page.</small></div></form>`;
    const voice = m => `<div class="mt-voice">${m.url ? `<audio controls preload="none" src="${esc(m.url)}"></audio>` : aiNote(m)}
        ${m.ai.english ? `<p><b>English:</b> ${esc(m.ai.english)}</p>${m.ai.original ? `<details><summary class="pt-sub">${esc(m.ai.language || "Original")}</summary><p>${esc(m.ai.original)}</p></details>` : ""}
          ${m.ai.quote ? `<p class="mt-quote">“${esc(m.ai.quote)}” <button type="button" class="pt-btn ghost sm" data-matcopy="${esc(m.ai.quote)}">Copy for Impact</button></p>` : ""}` : m.url ? `<p class="pt-sub">${aiNote(m) || "Not written out yet."}</p>` : ""}
        <small class="pt-sub">${from(m)} · ${when(m.at)}</small></div>`;
    const title = (list.find(p => p.slug === slug) || {}).title || slug;
    return head(`For <b>${esc(title)}</b>: what the organisers sent. Blurry, dark and repeated photos are set aside for you, and the best ${best.length || 8} are ticked. Nothing is public until you press Publish.`) + setup + picker + dayNote
      + (it.length ? "" : `<section class="pt-card"><p class="pt-sub">Nothing has come in for this project yet.</p></section>`)
      + sec(`Suggested best photos <span class="pt-count">${best.length}</span>`, "", grid(best, true))
      + sec(`More photos <span class="pt-count">${rest.length}</span>`, "Tick any you would rather use.", grid(rest, true), !best.length)
      + (pub ? `<section class="pt-card">${pub}</section>` : "")
      + sec(`Bills <span class="pt-count">${bills.length}</span>`, "", bills.map(billBox).join(""))
      + sec(`Voice notes <span class="pt-count">${voices.length}</span>`, "Written out and translated, for the Impact page. Take out any child's name before using a line.", voices.map(voice).join(""))
      + sec(`Videos <span class="pt-count">${videos.length}</span>`, "Kept in the private album.", videos.map(m => `<div class="mt-voice">${m.url ? `<video controls preload="none" src="${esc(m.url)}"></video>` : aiNote(m)}<small class="pt-sub">${m.caption ? `“${esc(m.caption)}” · ` : ""}${from(m)} · ${when(m.at)}</small></div>`).join(""), false)
      + sec(`Documents <span class="pt-count">${docs.length}</span>`, "", docs.map(m => `<p class="mt-text">${m.url ? `<a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.name || "Document")}</a>` : aiNote(m)} <small>${from(m)} · ${when(m.at)}</small></p>`).join(""), false)
      + sec(`Messages <span class="pt-count">${texts.length}</span>`, "", texts.map(m => `<p class="mt-text">“${esc(m.caption)}” <small>${from(m)} · ${when(m.at)}</small></p>`).join(""), false)
      + sec(`Set aside <span class="pt-count">${aside.length}</span>`, "Blurry, too dark, or another shot of the same moment. Kept in the album.", grid(aside), false)
      + sec(`Already used <span class="pt-count">${done.length}</span>`, "", grid(done), false)
      + sec(`Hidden <span class="pt-count">${hidden.length}</span>`, "", grid(hidden.filter(m => m.kind === "photo")), false)
      + albums;
  }
  function wireMaterials(slugIn) {
    const sel = app.querySelector("[data-matproj]"); if (!sel) return;
    const slug = sel.value;
    const again = () => { delete MAT[slug]; MATALL = null; render(); };
    sel.onchange = () => { location.hash = `#/materials/${sel.value}`; };
    const call = async (url, opts, msg) => { try { const r = await api(url, opts); toast(msg); again(); return r; } catch (e) { toast(e.message || "Could not save"); } };
    app.querySelector("[data-matreload]").onclick = again;
    app.querySelectorAll("[data-matst]").forEach(b => b.onclick = () => call(`/api/materials/item/${b.dataset.matst}`, { method: "PATCH", body: JSON.stringify({ status: b.dataset.to }) }, { new: "Brought back", set_aside: "Set aside", hidden: "Hidden" }[b.dataset.to]));
    app.querySelectorAll("[data-matnotbill]").forEach(b => b.onclick = () => call(`/api/materials/item/${b.dataset.matnotbill}`, { method: "PATCH", body: JSON.stringify({ status: "set_aside" }) }, "Moved out of Bills"));
    app.querySelectorAll("[data-matcheck]").forEach(b => b.onclick = () => call(`/api/materials/item/${b.dataset.matcheck}/check`, { method: "POST", body: "{}" }, "Checking again"));
    app.querySelectorAll("[data-matfile]").forEach(s => s.onchange = () => s.value && call(`/api/materials/item/${s.dataset.matfile}`, { method: "PATCH", body: JSON.stringify({ slug: s.value }) }, "Filed"));
    app.querySelectorAll("[data-matcopy]").forEach(b => b.onclick = () => { navigator.clipboard.writeText(b.dataset.matcopy).then(() => toast("Copied"), () => toast(b.dataset.matcopy)); });
    app.querySelectorAll("[data-matstop]").forEach(b => b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to stop"; return; } call(`/api/materials/albums/${b.dataset.matstop}`, { method: "DELETE" }, "Link stopped"); });
    const al = app.querySelector("[data-matalbum]");
    if (al) { al.onsubmit = e => { e.preventDefault(); const w = al.elements.who, o = w && w.value !== "other" ? w.selectedOptions[0] : null; const label = o ? o.dataset.name : al.elements.label.value.trim();
      call("/api/materials/albums", { method: "POST", body: JSON.stringify({ slug, label }) }, "Album link made. Send it with the button."); };
      if (al.elements.who) al.elements.who.onchange = () => { const other = al.elements.who.value === "other"; al.elements.label.hidden = !other; if (other) al.elements.label.focus(); }; }
    const pub = app.querySelector("[data-matpub]");
    if (pub) pub.onsubmit = e => { e.preventDefault();
      const ids = [...app.querySelectorAll("[data-matpick]:checked")].map(x => +x.dataset.matpick);
      if (!ids.length) return toast("Tick at least one photo");
      call("/api/materials/publish", { method: "POST", body: JSON.stringify({ ids, title: pub.elements.title.value, body: pub.elements.body.value, permission: !!(pub.elements.permission && pub.elements.permission.checked) }) }, `Published ${ids.length} photo${ids.length === 1 ? "" : "s"}`); };
    app.querySelectorAll("[data-matbill]").forEach(f => f.onsubmit = e => { e.preventDefault(); const v = k => (f.elements[k] || {}).value || "";
      call(`/api/materials/bill/${f.dataset.matbill}`, { method: "POST", body: JSON.stringify({ item: v("item"), amount: v("amount"), line: v("line") }) }, "Sent to Money books for a second check"); });
  }

  // Family albums (SURESH 28 Nov 2026, option C): each event's photos stay in its own Google Drive folder; every family
  // gets its own code for raavanaa.org/photos/<project>, and the team sees who opened it and what they downloaded.
  let FAALL = null; const FA = {}, faLoading = {}, FACHK = {};
  const faLoad = (key, url, store) => { if (faLoading[key]) return; faLoading[key] = true;
    api(url).then(d => { store(d); faLoading[key] = false; render(); }).catch(e => { faLoading[key] = false; toast(e.message || "Could not load"); }); };
  // SURESH 21 Dec 2026: every code is sent with its name ("Choughleigh Tamil Vidyalayam album code: 123456"), so the
  // person (a parent or a whole school) knows which album and whose code it is.
  const faMsg = (title, link, code, who) => `Hello from Raavanaa! The photos from ${title} are ready in the private album.\n\n${who} album code: ${code}\nOpen: ${link}\n\nThis code is just for ${who}. Please do not post the photos on Facebook, Instagram or WhatsApp groups. Thank you!\n\nRaavanaa-விலிருந்து வணக்கம்! ${title} புகைப்படங்கள் தனிப்பட்ட ஆல்பத்தில் தயாராக உள்ளன.\n${who} ஆல்பக் குறியீடு: ${code}\nதிறக்க: ${link}\nபுகைப்படங்களை Facebook, Instagram, WhatsApp குழுக்களில் பகிர வேண்டாம். நன்றி!`;
  function albums(slugIn) {
    const head = sub => `<header class="pt-head"><div><h1>Family albums</h1><p class="pt-sub">${sub}</p></div></header>`;
    if (!LIVE) return head("This screen works on the real portal once you are signed in.");
    if (!FAALL) { faLoad("_all", "/api/family-albums", d => { FAALL = d; }); return head("Loading…"); }
    const list = FAALL.projects.slice().sort((a, b) => (b.folder - a.folder) || a.title.localeCompare(b.title));
    const slug = list.some(p => p.slug === slugIn) ? slugIn : ((list.find(p => p.folder) || list[0] || {}).slug || "");
    const picker = `<section class="pt-card"><label class="pt-field">Project<select data-faproj>${list.map(p => `<option value="${esc(p.slug)}" ${p.slug === slug ? "selected" : ""}>${esc(p.title)}${p.folder ? ` · album ${p.open ? "open" : "closed"}, ${p.codes} famil${p.codes === 1 ? "y" : "ies"}` : ""}</option>`).join("")}</select></label></section>`;
    const setup = !FAALL.robot ? `<section class="pt-card mt-setup"><h2>Connect Google Drive once</h2>
        <p class="pt-sub">The photos stay in Google Drive. A read-only Raavanaa robot (a Google "service account") shows them to families who have a code. It can look, never change or delete.</p>
        <ol class="pt-sub"><li>In <a href="https://console.cloud.google.com/" target="_blank" rel="noopener">Google Cloud</a> make a project, turn on the <b>Google Drive API</b>, then IAM &amp; Admin &gt; Service accounts &gt; Create. Under Keys, add a JSON key and download it.</li>
        <li>In Netlify (Project configuration &gt; Environment variables) add <code>GOOGLE_SERVICE_ACCOUNT_JSON</code> and paste the whole file.</li>
        <li>In Drive, share the <b>Raavanaa – Projects</b> folder with the robot's email (it ends in iam.gserviceaccount.com) as <b>Viewer</b>.</li></ol></section>` : "";
    if (!slug) return head("No projects yet.") + setup;
    const d = FA[slug];
    if (!d) { faLoad(slug, `/api/family-albums/${encodeURIComponent(slug)}`, x => { FA[slug] = x; }); return head("Loading…") + setup + picker; }
    const title = (list.find(p => p.slug === slug) || {}).title || slug, a = d.album;
    const when = iso => iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" }) : "";
    const chk = FACHK[slug];
    const folder = `<section class="pt-card"><h2>1 · The Drive folder</h2>
        <p class="pt-sub">In Drive, make a folder <b>Family album</b> inside this event's folder and put in <b>only the photos the parents agreed to</b>. Sub-folders show as sections (for example "Morning", "At the gardens").${FAALL.robot ? ` The robot's email to share with: <code>${esc(FAALL.robot)}</code>` : ""}</p>
        <form data-fasave><label class="pt-field">Drive folder link<input name="folder" placeholder="https://drive.google.com/drive/folders/…" value="${esc(a ? a.folderUrl : "")}"></label>
        <label class="pt-field">Closes by itself on<input type="date" name="closes_on" value="${esc(a ? a.closesOn : "")}"></label>
        <p class="pt-sub"><button class="pt-btn sm" type="submit">Save</button> ${a && a.folderId ? `<button type="button" class="pt-btn ghost sm" data-facheck>Look in the folder</button>
          <button type="button" class="pt-btn ghost sm" data-faopen="${a.open ? 0 : 1}">${a.open ? "Close the album" : "Open the album again"}</button>` : ""}</p></form>
        ${chk ? `<p class="pt-sub">${chk.error ? `⚠ ${esc(chk.error)}` : `✓ Found <b>${chk.photos}</b> photo${chk.photos === 1 ? "" : "s"}${chk.videos ? ` and ${chk.videos} video${chk.videos === 1 ? "" : "s"}` : ""} in “${esc(chk.name)}”${chk.folders.length ? ` (sections: ${chk.folders.map(esc).join(", ")})` : ""}.`}</p>` : ""}
        ${a && a.folderId ? `<p class="pt-sub">Album page: <a href="${esc(d.link)}" target="_blank" rel="noopener">${esc(d.link)}</a> · ${a.closed ? "<b>Closed</b>: families see “This album is closed”." : "<b>Open</b>"}</p>` : ""}</section>`;
    const live = d.codes.filter(c => !c.stopped), stopped = d.codes.filter(c => c.stopped);
    const row = c => { const msg = faMsg(title, d.link, c.code, c.family);
      return `<li class="fa-code"><div><b>${esc(c.family)}</b> album code${c.phone ? ` <small>${esc(c.phone)}</small>` : ""}<br><span class="fa-pin">${esc(c.code)}</span>
        <small class="pt-sub">${c.opens ? `Opened ${c.opens} time${c.opens === 1 ? "" : "s"}, last ${when(c.lastSeen)}` : "Not opened yet"}${c.downloads ? ` · ${c.downloads} download${c.downloads === 1 ? "" : "s"}` : ""}</small></div>
        ${c.stopped ? `<small class="pt-sub">Stopped</small>` : `<span class="mt-acts"><a class="pt-btn sm" target="_blank" rel="noopener" href="https://wa.me/${c.phone ? digits(c.phone) : ""}?text=${encodeURIComponent(msg)}">Send on WhatsApp</a>
          <button type="button" class="pt-btn ghost sm" data-facopy="${esc(msg)}">Copy message</button>
          <button type="button" class="pt-btn ghost sm" data-farenew="${c.id}">New code</button>
          <button type="button" class="pt-btn ghost sm" data-fastop="${c.id}">Stop</button></span>`}</li>`; };
    const fams = `<section class="pt-card"><h2>2 · Families <span class="pt-count">${live.length}</span></h2>
        <p class="pt-sub">One code for each family, or one for a whole school. Its name goes with the code in the message. If a code is passed around, press <b>New code</b> (the old one stops at once) or <b>Stop</b>. Use a parent's or the school's name, never a child's.</p>
        <form data-faadd class="fa-add"><label class="pt-field">Name for this code<input name="family" maxlength="80" required placeholder="e.g. Choughleigh Tamil Vidyalayam, or Mrs Kamala (Grade 4 parent)"></label>
        <label class="pt-field">WhatsApp number (optional)<input name="phone" inputmode="tel" placeholder="07X XXX XXXX"></label>
        <button class="pt-btn sm" type="submit" ${a && a.folderId ? "" : "disabled"}>Make a code</button></form>
        ${live.length ? `<ul class="fa-codes">${live.map(row).join("")}</ul>` : `<p class="pt-sub">No families yet.</p>`}
        ${stopped.length ? `<details><summary class="pt-sub">Stopped codes (${stopped.length})</summary><ul class="fa-codes">${stopped.map(row).join("")}</ul></details>` : ""}</section>`;
    const word = { open: "opened the album", download: "downloaded", wrong: "wrong code tried" };
    const log = `<section class="pt-card"><details class="mt-sec" open><summary><h2>3 · Who opened it <span class="pt-count">${d.log.length}</span></h2></summary>
        ${d.log.length ? `<ul class="fa-log">${d.log.map(l => `<li><time>${when(l.at)}</time> <b>${esc(l.family || "Someone")}</b> ${word[l.action] || esc(l.action)}${l.detail ? ` <small>${esc(l.detail)}</small>` : ""}</li>`).join("")}</ul>` : `<p class="pt-sub">Nobody has opened it yet.</p>`}</details></section>`;
    return head(`For <b>${esc(title)}</b>: the photos stay in Google Drive. Each family opens them at raavanaa.org with its own code, and you see who opened them.`) + setup + picker + folder + fams + log;
  }
  function wireAlbums() {
    const sel = app.querySelector("[data-faproj]"); if (!sel) return;
    const slug = sel.value, base = `/api/family-albums/${encodeURIComponent(slug)}`;
    const again = () => { delete FA[slug]; FAALL = null; render(); };
    sel.onchange = () => { location.hash = `#/albums/${sel.value}`; };
    const call = async (url, opts, msg) => { try { const r = await api(url, opts); if (msg) toast(msg); again(); return r; } catch (e) { toast(e.message || "Could not save"); } };
    const f = app.querySelector("[data-fasave]");
    if (f) f.onsubmit = e => { e.preventDefault(); delete FACHK[slug]; call(base, { method: "PUT", body: JSON.stringify({ folder: f.elements.folder.value, closes_on: f.elements.closes_on.value }) }, "Saved"); };
    const ck = app.querySelector("[data-facheck]");
    if (ck) ck.onclick = () => { ck.disabled = true; ck.textContent = "Looking…"; api(`${base}/check`, { method: "POST", body: "{}" }).then(x => { FACHK[slug] = x; render(); }).catch(e => { FACHK[slug] = { error: e.message || "Could not look" }; render(); }); };
    const op = app.querySelector("[data-faopen]");
    if (op) op.onclick = () => call(base, { method: "PUT", body: JSON.stringify({ open: op.dataset.faopen === "1" }) }, op.dataset.faopen === "1" ? "Album open" : "Album closed");
    const add = app.querySelector("[data-faadd]");
    if (add) add.onsubmit = e => { e.preventDefault(); call(`${base}/codes`, { method: "POST", body: JSON.stringify({ family: add.elements.family.value, phone: add.elements.phone.value }) }, "Code made. Now send it on WhatsApp."); };
    app.querySelectorAll("[data-facopy]").forEach(b => b.onclick = () => navigator.clipboard.writeText(b.dataset.facopy).then(() => toast("Message copied"), () => toast("Could not copy")));
    app.querySelectorAll("[data-farenew]").forEach(b => b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again: old code stops"; return; } call(`/api/family-albums/codes/${b.dataset.farenew}/renew`, { method: "POST", body: "{}" }, "New code made. Send it again."); });
    app.querySelectorAll("[data-fastop]").forEach(b => b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Press again to stop"; return; } call(`/api/family-albums/codes/${b.dataset.fastop}`, { method: "DELETE" }, "Code stopped"); });
  }

  // Campaign kit (Raavanaa Social Media Studio pilot, SURESH 21 Dec 2026 picked "Kit, then Muse posts"): one kit per
  // project and stage = the project's poster + English and Tamil words + a tracked link + safety ticks. The team writes it,
  // an admin approves it, Muse posts it to the Raavanaa Facebook Page, and the post link is recorded so nothing goes twice.
  // Live since 22 Dec 2026 (SURESH "post"). Server: netlify/functions/studio.mts.
  let SK = null, SKSHARE = null; const skSel = { slug: "", stage: "" };
  const SKSTAGE = { initiated: "Initiated", activated: "Activated", impact: "Impact" };
  const SKSTATUS = { draft: ["Draft", "s-new"], approved: ["Approved", "s-approved"], shared: ["Posted", "s-project"] };
  const skStageOf = p => ["initiated", "activated", "impact"][stageNum(p) - 1];
  const skLink = (slug, where) => `https://raavanaa.org/projects/${slug}?from=${where}-studio-${slug}`.slice(0, 160);
  const skPics = slug => ({ poster: `${location.origin}/api/share-card/${encodeURIComponent(slug)}.jpg?poster=1`, card: `${location.origin}/api/share-card/${encodeURIComponent(slug)}.jpg` });
  function loadStudio() {
    if (loadStudio.busy) return; loadStudio.busy = true;
    Promise.all([api("/api/studio"), SKSHARE ? SKSHARE : fetch("/share.json").then(r => r.json()).catch(() => ({ projects: {} }))])
      .then(([d, s]) => { SK = d; SKSHARE = s; }).catch(e => { SK = { error: e.status === 401 ? "Sign in with a team account to use the campaign kit." : (e.message || "Could not load") }; })
      .then(() => { loadStudio.busy = false; render(); });
  }
  const skDefault = p => {
    const s = (SKSHARE && SKSHARE.projects && SKSHARE.projects[p.slug]) || {};
    return { en: [s.title || p.title, s.text || p.tagline || ""].filter(Boolean).join("\n\n"), ta: [s.title_ta, s.text_ta].filter(Boolean).join("\n\n") };
  };
  const skMuse = (k, p) => {
    const pics = skPics(k.slug);
    return `Please post this on the Raavanaa Facebook Page (not on any other page). Show me the post before it goes out.\n\nPicture: ${pics.poster}\n\nWords:\n${k.en}\n\n${k.ta ? k.ta + "\n\n" : ""}${skLink(k.slug, "fb")}\n\nAfter it is posted, send me the link of the post.`;
  };
  function studio() {
    const head = `<header class="pt-head"><div><p class="pt-kicker">Social Media Studio · pilot</p><h1>Campaign kit</h1>
      <p class="pt-sub">One kit for each project and stage: the poster, English and Tamil words, and a tracked link. Tick the safety checks, have a Tamil speaker read the Tamil, approve, then give it to Muse to post on the Raavanaa Facebook Page. Share it on WhatsApp by hand. Record each post here so nothing goes out twice.</p></div></header>`;
    if (!SK) { loadStudio(); return head + `<p class="pt-sub">Loading…</p>`; }
    if (SK.error) return head + `<p class="pt-sub">${esc(SK.error)}</p>`;
    const live = P.filter(p => p.verified && !p.review && !p.hidden);
    if (!skSel.slug && live[0]) { skSel.slug = live[0].slug; skSel.stage = skStageOf(live[0]); }
    const p = live.find(x => x.slug === skSel.slug);
    const kit = SK.kits.find(k => k.slug === skSel.slug && k.stage === skSel.stage);
    const words = kit || (p ? skDefault(p) : { en: "", ta: "" });
    const pics = p ? skPics(p.slug) : null, locked = kit && kit.status === "shared", admin = ME && ME.admin;
    const ck = (k, l) => `<label class="sk-tick"><input type="checkbox" name="${k}" ${kit && kit.checks && kit.checks[k] ? "checked" : ""} ${locked ? "disabled" : ""}> ${l}</label>`;
    const picker = `<section class="pt-card"><div class="sk-pick">
        <label class="pt-field">Project<select data-skproj>${live.map(x => `<option value="${esc(x.slug)}" ${x.slug === skSel.slug ? "selected" : ""}>${esc(x.title)}</option>`).join("")}</select></label>
        <label class="pt-field">Stage<select data-skstage>${Object.entries(SKSTAGE).map(([k, l]) => `<option value="${k}" ${k === skSel.stage ? "selected" : ""}>${l}${p && skStageOf(p) === k ? " (now)" : ""}</option>`).join("")}</select></label></div>
        ${kit ? `<p class="pt-sub"><span class="pt-pill ${SKSTATUS[kit.status][1]}">${SKSTATUS[kit.status][0]}</span> version ${kit.version}${kit.approved_by ? ` · approved by ${esc(kit.approved_by)}` : ""}</p>` : `<p class="pt-sub">No kit yet for this stage. The words below come from the project's share words: change them, then Save.</p>`}</section>`;
    if (!p) return head + picker;
    const pictures = `<section class="pt-card"><h2>1 · Pictures</h2><div class="sk-pics">
        <figure data-skposterfig><img src="${pics.poster}" alt="Poster" data-skposter><figcaption>Tall poster (WhatsApp, Facebook) · <a href="${pics.poster}" target="_blank" rel="noopener">Open</a></figcaption></figure>
        <figure><img src="${pics.card}" alt="Link card" loading="lazy"><figcaption>Link card (shows by itself when the link is shared) · <a href="${pics.card}" target="_blank" rel="noopener">Open</a></figcaption></figure></div>
        <p class="pt-sub">Drawings only: no child's face or name. The numbers on the pictures come from the project page.</p></section>`;
    const form = `<section class="pt-card"><h2>2 · Words and checks</h2><form data-skform>
        <label class="pt-field">English<textarea name="en" rows="5" maxlength="2000" ${locked ? "disabled" : ""}>${esc(words.en)}</textarea></label>
        <label class="pt-field">Tamil<textarea name="ta" rows="5" maxlength="3000" ${locked ? "disabled" : ""}>${esc(words.ta)}</textarea></label>
        <p class="pt-sub">Links (added for you): Facebook <code>${esc(skLink(p.slug, "fb"))}</code> · WhatsApp <code>${esc(skLink(p.slug, "wa"))}</code></p>
        <div class="sk-ticks">${ck("children", "No child's name or recognisable face")}${ck("numbers", "Every amount is the one on the project page")}${ck("donors", "No giver's name without their OK")}</div>
        <label class="pt-field">Tamil read by (a Tamil speaker's name)<input name="ta_checked_by" maxlength="80" value="${esc(kit ? kit.ta_checked_by : "")}" ${locked ? "disabled" : ""}></label>
        <div class="sk-act">${locked ? "" : `<button class="pt-btn" type="submit">Save</button>`}
          ${kit && kit.status === "draft" ? (admin ? `<button class="pt-btn ghost" type="button" data-skapprove>Approve</button>` : `<span class="pt-sub">An admin approves it.</span>`) : ""}
          ${kit && kit.status === "approved" ? `<button class="pt-btn ghost" type="button" data-skreopen>Back to draft</button>` : ""}</div>
        <p class="pt-sub">Approve checks the words again on the server: no phone numbers or emails, and only amounts that are on the project page. Changing the words of an approved kit sends it back to draft.</p></form></section>`;
    const post = kit && kit.status !== "draft" ? `<section class="pt-card"><h2>3 · Post it</h2>
        <p class="pt-sub">Copy this to Muse. Muse shows you the post and you tap to approve it there too.</p>
        <textarea class="sk-muse" rows="8" readonly>${esc(skMuse(kit, p))}</textarea>
        <div class="sk-act"><button class="pt-btn ghost" type="button" data-skcopy>Copy for Muse</button>
          <a class="pt-btn ghost" href="https://wa.me/?text=${encodeURIComponent(kit.en + "\n\n" + skLink(kit.slug, "wa"))}" target="_blank" rel="noopener">Share on WhatsApp</a></div>
        <form data-skshared class="sk-shared"><label class="pt-field">Where<select name="channel"><option value="facebook">Facebook Page</option><option value="whatsapp">WhatsApp</option><option value="instagram">Instagram</option></select></label>
          <label class="pt-field">Link of the post<input name="url" inputmode="url" placeholder="https://www.facebook.com/…"></label>
          <button class="pt-btn sm" type="submit">Record it</button></form>
        ${(kit.shared || []).length ? `<ul class="sk-posted">${kit.shared.map(s => `<li><b>${esc(s.channel)}</b> ${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a>` : ""} <small>${esc(s.by)} · ${new Date(s.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></li>`).join("")}</ul>` : ""}</section>` : "";
    const all = SK.kits.length ? `<section class="pt-card"><details><summary><h2>All kits <span class="pt-count">${SK.kits.length}</span></h2></summary>
        <ul class="sk-all">${SK.kits.map(k => { const t = (P.find(x => x.slug === k.slug) || {}).title || k.slug; return `<li><a href="#/studio" data-skgo="${esc(k.slug)}|${k.stage}">${esc(t)}</a> · ${SKSTAGE[k.stage]} <span class="pt-pill ${SKSTATUS[k.status][1]}">${SKSTATUS[k.status][0]}</span></li>`; }).join("")}</ul>
        <h3>What happened</h3><ul class="sk-log">${SK.log.slice(0, 30).map(l => `<li><time>${new Date(l.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time> ${esc(l.who)} ${esc(l.action)}${l.detail ? ` <small>${esc(l.detail)}</small>` : ""}</li>`).join("")}</ul></details></section>` : "";
    return head + picker + pictures + form + post + all;
  }
  function wireStudio() {
    const send = (body, msg) => api("/api/studio", { method: "POST", body: JSON.stringify(body) }).then(d => { SK = { ...SK, ...d }; toast(msg); render(); })
      .catch(e => { toast(e.message || "Could not save"); if (e.status === 409) { SK = null; render(); } });
    const pj = app.querySelector("[data-skproj]"), sg = app.querySelector("[data-skstage]");
    if (pj) pj.onchange = () => { skSel.slug = pj.value; const p = P.find(x => x.slug === pj.value); skSel.stage = p ? skStageOf(p) : "initiated"; render(); };
    if (sg) sg.onchange = () => { skSel.stage = sg.value; render(); };
    app.querySelectorAll("[data-skgo]").forEach(a => a.onclick = e => { e.preventDefault(); [skSel.slug, skSel.stage] = a.dataset.skgo.split("|"); render(); window.scrollTo(0, 0); });
    const kit = SK && SK.kits ? SK.kits.find(k => k.slug === skSel.slug && k.stage === skSel.stage) : null;
    const f = app.querySelector("[data-skform]");
    if (f) f.onsubmit = e => { e.preventDefault(); const el = f.elements;
      send({ action: "save", id: kit && kit.id, version: kit && kit.version, slug: skSel.slug, stage: skSel.stage, en: el.en.value, ta: el.ta.value, ta_checked_by: el.ta_checked_by.value,
        checks: { children: el.children.checked, numbers: el.numbers.checked, donors: el.donors.checked } }, "Kit saved"); };
    const ap = app.querySelector("[data-skapprove]"); if (ap) ap.onclick = () => send({ action: "approve", id: kit.id, version: kit.version }, "Approved. Now give it to Muse.");
    const ro = app.querySelector("[data-skreopen]"); if (ro) ro.onclick = () => send({ action: "reopen", id: kit.id, version: kit.version }, "Back to draft");
    const cp = app.querySelector("[data-skcopy]"); if (cp) cp.onclick = () => navigator.clipboard.writeText(app.querySelector(".sk-muse").value).then(() => toast("Copied. Paste it to Muse."), () => toast("Could not copy"));
    // The tall poster only exists where the "Poster" work is out; elsewhere the address gives the wide card, so show it
    // once and hand Muse the card instead.
    const pimg = app.querySelector("[data-skposter]"), mz = app.querySelector(".sk-muse");
    const noPoster = () => { const f = app.querySelector("[data-skposterfig]"); if (f) f.remove(); if (mz) mz.value = mz.value.replace(/\.jpg\?poster=1/, ".jpg"); };
    if (pimg) { const chk = () => { if (pimg.naturalWidth > pimg.naturalHeight) noPoster(); }; if (pimg.complete && pimg.naturalWidth) chk(); else pimg.onload = chk; }
    const sh = app.querySelector("[data-skshared]"); if (sh) sh.onsubmit = e => { e.preventDefault(); send({ action: "shared", id: kit.id, version: kit.version, channel: sh.elements.channel.value, url: sh.elements.url.value }, "Post recorded"); };
  }

  function render() {
    const [page, id] = route();
    const cur = ["requesters", "voices", "followers", "materials", "albums", "agreements", "books", "suggestions", "reports", "projects", "sponsors", "day", "close", "schools", "people", "champions", "members", "volunteers", "groups", "villages", "orgs", "circles", "traffic", "studio", "drafts", "team"].includes(page) ? page : "dashboard";
    drawNav(cur);
    if (page === "suggestions" && id) { app.innerHTML = detail(id); wireDetail(id); }
    else if (page === "suggestions") { app.innerHTML = suggestions(); wireSuggestions(); }
    else if (page === "requesters") { app.innerHTML = requesters(id); wireRequesters(); }
    else if (page === "schools") { app.innerHTML = schools(); wireSchools(); }
    else if (page === "people") { app.innerHTML = people(); wirePeople(); }
    else if (page === "champions") { app.innerHTML = champions(); wireChampions(); }
    else if (page === "circles") { app.innerHTML = circles(); wireCircles(); }
    else if (page === "volunteers") { app.innerHTML = volunteers(); wireVolunteers(); }
    else if (page === "groups" && GROUPS_ON) { app.innerHTML = groups(); wireGroups(); }
    else if (page === "villages" && GROUPS_ON) { app.innerHTML = villages(); wireVillages(); }
    else if (page === "orgs" && GROUPS_ON) { app.innerHTML = orgs(); wireOrgs(); }
    else if (page === "members") { app.innerHTML = members(); wireMembers(); }
    else if (page === "traffic") { app.innerHTML = traffic(); wireTraffic(); }
    else if (page === "studio") { app.innerHTML = studio(); wireStudio(); }
    else if (page === "drafts") { app.innerHTML = drafts(); }
    else if (page === "voices") { app.innerHTML = voices(); wireVoices(); }
    else if (page === "followers") { app.innerHTML = followers(id); wireFollowers(id); }
    else if (page === "materials") { app.innerHTML = materials(id); wireMaterials(id); }
    else if (page === "agreements") { app.innerHTML = agreements(id); wireAgreements(id); }
    else if (page === "albums") { app.innerHTML = albums(id); wireAlbums(id); }
    else if (page === "books") { app.innerHTML = books(id); wireBooks(id); }
    else if (page === "team" && LIVE) { app.innerHTML = liveTeam(); if (ACCESS) wireLiveTeam(); }
    else if (page === "team") { app.innerHTML = team(); wireTeam(); }
    else if (page === "close") { app.innerHTML = closeDay(id); wireClose(); }
    else if (page === "day") { app.innerHTML = dayPrep(id); wireDay(); }
    else if (page === "sponsors") { app.innerHTML = sponsors(); wireSponsors(); }
    else if (page === "projects" && id) { app.innerHTML = editor(id); wireEditor(id); }
    else if (page === "projects") { app.innerHTML = projects(); wireProjects(); }
    else if (page === "reports" && id) { app.innerHTML = reportDetail(id); wireReport(id); }
    else if (page === "reports") { app.innerHTML = reports(); wireReports(); }
    else { app.innerHTML = dashboard(); smileCard(); }
    document.title = `${{ suggestions: "Suggestions", requesters: "Who sent what", reports: "Reports & feedback", projects: "Projects", sponsors: "Sponsors & pledges", day: "Day preparation", close: "Close the day", people: "People", champions: "Champions", members: "Members", volunteers: "Volunteers", groups: "Groups", villages: "Villages & news", orgs: "Organisations", circles: "Family circles", traffic: "Traffic", studio: "Campaign kit", drafts: "Draft pages", voices: "Vouches & ratings", followers: "Followers & updates", materials: "Today's materials", albums: "Family albums", agreements: "People in charge", books: "Money books", team: "Team & logins" }[page] || "Dashboard"} · Team Portal · Raavanaa`;
  }

  Promise.all([fetch("/portal-demo.json").then(r => r.json()), fetch("/projects.json").then(r => r.json()).catch(() => ({ projects: [] })).then(async d => { try { const m = await fetch("/api/projects").then(r => r.json()); const have = new Set((d.projects || []).map(p => p.slug)); d.projects = [...(d.projects || []), ...(m.projects || []).filter(p => !have.has(p.slug))]; } catch (e) { /* only projects.json */ } return d; })])
    .then(async ([d, p]) => {
      D = d; P = (p.projects || []).filter(x => !x.hidden); keepHand();
      P.filter(x => stageNum(x) === 2 && D.days[x.slug]).forEach(syncDay);
      const demo = new URLSearchParams(location.search).has("demo");
      if (!demo) {
        if (await handleTokens()) return;
        try {
          ME = await api("/api/portal/me");
          const r = await api("/api/portal/suggestions");
          D.suggestions = r.suggestions; C = await api("/api/portal/champions").then(x => ({ list: x.champions, districts: x.districts })).catch(() => C);
          ASKS = await api("/api/portal/pledges").then(x => x.pledges || []).catch(() => []);
          FOFF = await api("/api/portal/funders").then(x => x.removed || []).catch(() => null); if (FOFF) applyOff();
          VOICES_P = await api("/api/portal/voices").then(x => x.voices || []).catch(() => []); AGALL = await api("/api/agreements").then(x => x.projects || {}).catch(() => null); agLoading._all = !!AGALL; D.user = { name: ME.name, role: ME.admin ? "Admin" : "Team" };
          if (!D.team.includes(ME.name)) D.team = [ME.name, ...D.team];
          LIVE = true; NOW = new Date();
        } catch (e) {
          if (e.status === 401 || e.status === 403) { signIn(); return; }
          // No portal API here (for example a plain preview): fall back to the demo.
        }
      }
      if (!LIVE) C = { list: [{ id: 1, name: "Kumar Selvam", phone: "077 123 4567", email: "", district: "Nuwara Eliya", areas: "Pussellawa, Gampola", note: "Knows the estate schools.", active: true, visits: 2 }, { id: 2, name: "Nadeesha Perera", phone: "071 555 0101", email: "", district: "Kandy", areas: "Gampola, Peradeniya", note: "", active: true, visits: 0 }],
        districts: ["Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota", "Jaffna", "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara", "Monaragala", "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya"] };
      const banner = document.querySelector(".pt-demo");
      if (LIVE) { banner.textContent = `Signed in as ${ME.email}`; banner.classList.add("live"); }
      window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
      render();
    })
    .catch(() => { app.innerHTML = "<p>Could not load the portal preview.</p>"; });
})();
