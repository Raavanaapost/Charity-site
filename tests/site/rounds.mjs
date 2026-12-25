// Click-through test rounds for raavanaa.org (SURESH 25 Dec 2026: "an automatic test that runs before every post and
// blocks the post if it fails: tap, check the other place, refresh, check again", plus signed-in steps with a test account).
//
// Run:   node tests/site/rounds.mjs                      the draft preview (default)
//        node tests/site/rounds.mjs --base https://raavanaa.org      live (read-only, plus a like that is taken back)
//        node tests/site/rounds.mjs --only like,pages     some rounds only
// Signed-in rounds run only when RAAV_TEST_EMAIL and RAAV_TEST_PASSWORD are set (a normal member account, made for
// testing; never an admin). They write only on the draft, whose database is separate from the live one.
// Exit code 0 = every check passed. Anything else = do not post. A report is written to tests/site/last-report.md
// (and to --report <file> if given).
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = (arg("base", process.env.RAAV_BASE || "https://draft--charity-projects-draft.netlify.app")).replace(/\/$/, "");
const LIVE = /\/\/(www\.)?raavanaa\.org$/.test(BASE);
const ONLY = (arg("only", "") || "").split(",").filter(Boolean);
const REPORT = arg("report", new URL("./last-report.md", import.meta.url).pathname);
const EMAIL = process.env.RAAV_TEST_EMAIL || "", PASSWORD = process.env.RAAV_TEST_PASSWORD || "";
const RATE_MIN = 3; // site.js: stars and the average show once 3 people have rated

const results = []; // { round, name, ok, note }
let round = "";
const check = (ok, name, note = "") => { results.push({ round, name, ok: !!ok, note: String(note || "") }); console.log(`${ok ? "  ok  " : "  FAIL"} ${round} · ${name}${note ? " — " + note : ""}`); return !!ok; };
const want = k => !ONLY.length || ONLY.includes(k);

const browser = await chromium.launch();
const newPhone = async (state) => {
  const ctx = await browser.newContext({ ...devices["Pixel 7"], ...(state ? { storageState: state } : {}) });
  const page = await ctx.newPage();
  page.errs = [];
  page.on("pageerror", e => page.errs.push("script error: " + e.message.slice(0, 120)));
  page.on("response", r => {
    const u = r.url();
    if (!u.startsWith(BASE)) return;
    // 401 from "who am I" and the visit counter are normal when signed out.
    if (r.status() >= 500 || (r.status() >= 400 && !/\/api\/portal\/me|\/api\/hit|\/\.netlify\/identity\/user|favicon/.test(u))) page.errs.push(r.status() + " " + u.replace(BASE, ""));
  });
  return { ctx, page };
};
const api = async (path, init) => { const r = await fetch(BASE + path, init); let j = null; try { j = await r.json(); } catch { } return { status: r.status, j }; };
const num = s => { const m = String(s || "").match(/\d+(\.\d+)?/); return m ? Number(m[0]) : 0; };

// The project pages to walk: every project the public lists show (not samples, hidden or review-only ones).
const pj = (await api("/projects.json")).j || {};
const PROJECTS = (pj.projects || pj || []).filter(p => p && p.slug && !p.sample && !p.hidden && !p.review);
const stageNum = p => { const s = String(p.stage || p.status || "").toLowerCase(); return /impact|complete/.test(s) ? 3 : /activ|funded|active/.test(s) ? 2 : 1; };

// Reads what the Follow / Like / Star / Chat row and the "Be part of it" / "What people say" parts show.
async function readPage(page) {
  return page.evaluate(() => {
    const t = s => (document.querySelector(s)?.textContent || "").trim();
    return {
      row: !!document.querySelector("[data-eng-row]"),
      likeN: t('[data-eng-n="like"]'), likeOn: !!document.querySelector(".eng-like.on"),
      starN: t('[data-eng-n="star"]'), starL: t('[data-eng-l="star"]'),
      chatN: t('[data-eng-n="chat"]'), followN: t('[data-eng-n="follow"]'),
      sayCount: t("[data-c-count]"), rateCount2: t("[data-c-count2]"),
      avg: t("[data-v-avg]"), followLine: t('.bp-line[data-bp="follow"] span'),
      shownComments: document.querySelectorAll("[data-v-comments] li:not(.v-none)").length,
    };
  });
}
const settle = async page => { await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => { }); await page.waitForTimeout(800); };

// ROUND 1: main pages open on a phone with no errors.
if (want("pages")) {
  round = "Pages";
  const PAGES = ["/", "/projects", "/initiate", "/about", "/members", "/portal", "/privacy", "/report"];
  for (const p of PAGES) {
    const { ctx, page } = await newPhone();
    let st = 0; try { st = (await page.goto(BASE + p, { waitUntil: "load", timeout: 45000 }))?.status() || 0; } catch { st = -1; }
    await settle(page);
    check(st === 200 && !page.errs.length, p + " opens cleanly", st !== 200 ? "HTTP " + st : page.errs.slice(0, 2).join("; "));
    await ctx.close();
  }
}

// ROUND 2: on every project page, the top row and the parts lower down show the same numbers as the server, and the
// same numbers as each other. This is the check that was missing on 25 Dec.
if (want("agree")) {
  round = "Top row agrees with the page";
  for (const p of PROJECTS) {
    const { ctx, page } = await newPhone();
    const r = await page.goto(`${BASE}/projects/${p.slug}`, { waitUntil: "load", timeout: 45000 }).catch(() => null);
    await settle(page);
    if (!r || r.status() !== 200) { check(false, p.slug + " opens", "HTTP " + (r ? r.status() : "none")); await ctx.close(); continue; }
    const s = await readPage(page);
    if (!s.row) { check(true, p.slug, "no Follow/Like/Star row on this page (not shown for this project)"); await ctx.close(); continue; }
    const v = (await api(`/api/voices/${p.slug}`)).j || {};
    const lk = (await api(`/api/likes/${p.slug}`)).j || {};
    const st = stageNum(p), rt = (v.ratings && v.ratings[st]) || {}, cm = v.comments || [];
    const withWords = cm.length; // the top Comment number counts everything "What people say" lists, ratings too (Engage 4)
    check(num(s.likeN) === (lk.count || 0), `${p.slug}: likes ${lk.count || 0}`, `row shows "${s.likeN || "Like"}"`);
    // Signed out (Engage 4): "4.7 · 3" once 3 people rated, "1 rated" before that, "Rate" when nobody has.
    const topStars = (rt.count || 0) >= RATE_MIN ? `${(rt.average || 0).toFixed(1)} · ${rt.count}` : rt.count ? `${rt.count} rated` : "Rate";
    const shownStars = [s.starN, s.starL].filter(Boolean).join(" ");
    check(shownStars.trim() === topStars.trim(), `${p.slug}: star count matches server (stage ${st}, ${rt.count || 0} ratings)`, `row "${shownStars || "Rate"}", server "${topStars || "none"}"`);
    check(num(s.chatN) === withWords, `${p.slug}: comment count matches server`, `row "${s.chatN || "Comment"}", server ${withWords}`);
    // The same thing counted in two places on one page must show the same number.
    check(num(s.chatN) === num(s.sayCount), `${p.slug}: comment number at top = "What people say" number`, `top ${s.chatN || 0}, lower ${s.sayCount || 0}`);
    const lowerRated = /from (\d+) people/.exec(s.avg)?.[1] || /(\d+) (people have|person has) rated/.exec(s.avg)?.[1] || (/No ratings/.test(s.avg) ? "0" : "?");
    check(String(rt.count || 0) === lowerRated, `${p.slug}: ratings counted the same lower down`, `lower part says "${s.avg.slice(0, 60)}"`);
    check(!page.errs.length, `${p.slug}: no errors`, page.errs.slice(0, 2).join("; "));
    await ctx.close();
  }
}

// ROUND 3: Like, the way a person does it: tap, check, refresh, check, tap again, refresh, check. On live the like is
// always taken back at the end, so the real count is left as it was.
if (want("like")) {
  round = "Like survives a refresh";
  const p = PROJECTS.find(x => x.slug === "alaiyadivembu-thai-pongal") || PROJECTS[0];
  const { ctx, page } = await newPhone();
  let dev = "";
  try {
    await page.goto(`${BASE}/projects/${p.slug}`, { waitUntil: "load" }); await settle(page);
    let s = await readPage(page);
    if (check(s.row, p.slug + ": row is there")) {
      dev = await page.evaluate(() => localStorage.getItem("raav.dev") || "");
      const before = num(s.likeN), wasOn = s.likeOn;
      if (wasOn) { await page.click(".eng-like"); await page.waitForTimeout(2500); }
      const base = wasOn ? before - 1 : before;
      await page.click(".eng-like"); await page.waitForTimeout(2500);
      s = await readPage(page);
      check(s.likeOn && num(s.likeN) === base + 1, "after one tap: heart on, count +1", `count ${s.likeN}, heart ${s.likeOn ? "on" : "off"}`);
      const server = (await api(`/api/likes/${p.slug}?d=${dev}`)).j || {};
      check(server.mine === true && server.count === base + 1, "server saved the like", JSON.stringify(server));
      await page.reload({ waitUntil: "load" }); await settle(page);
      s = await readPage(page);
      check(s.likeOn && num(s.likeN) === base + 1, "after refresh: still liked, same count", `count ${s.likeN}, heart ${s.likeOn ? "on" : "off"}`);
      const { ctx: c2, page: p2 } = await newPhone(await ctx.storageState());
      await p2.goto(`${BASE}/projects/${p.slug}`, { waitUntil: "load" }); await settle(p2);
      const s2 = await readPage(p2);
      check(s2.likeOn && num(s2.likeN) === base + 1, "after closing and opening the browser again: still liked", `count ${s2.likeN}, heart ${s2.likeOn ? "on" : "off"}`);
      await c2.close();
      await page.waitForTimeout(900); // the quick second tap guard is 0.8 s
      await page.click(".eng-like"); await page.waitForTimeout(2500);
      await page.reload({ waitUntil: "load" }); await settle(page);
      s = await readPage(page);
      check(!s.likeOn && num(s.likeN) === base, "tap again + refresh: like taken back", `count ${s.likeN}, heart ${s.likeOn ? "on" : "off"}`);
      check(!page.errs.length, "no errors", page.errs.slice(0, 2).join("; "));
    }
  } finally {
    if (dev && LIVE) await api(`/api/likes/${p.slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ d: dev, on: false }) });
    await ctx.close();
  }
}

// ROUND 4 (signed in, draft only): sign in with the test account, rate at the bottom, then look at the top,
// refresh, and look at both again.
if (want("signedin")) {
  round = "Signed in: rate, then check top and bottom";
  if (!EMAIL || !PASSWORD) check(true, "skipped", "no test account set (RAAV_TEST_EMAIL / RAAV_TEST_PASSWORD)");
  else if (LIVE) check(true, "skipped on live", "signed-in rounds write, so they run on the draft only");
  else {
    const p = PROJECTS.find(x => x.slug === "alaiyadivembu-thai-pongal") || PROJECTS[0];
    const { ctx, page } = await newPhone();
    await page.goto(`${BASE}/members`, { waitUntil: "load" }); await settle(page);
    await page.fill('input[name="email"]', EMAIL); await page.fill('input[name="password"]', PASSWORD);
    await page.locator('form:has(input[name="password"]) button[type="submit"]').first().click();
    await page.waitForTimeout(5000);
    const signed = await page.evaluate(() => !!(localStorage.getItem("gotrue.user") || localStorage.getItem("raav-account") || (window.raavAuth && window.raavAuth.account && window.raavAuth.account())));
    if (check(signed, "test account signs in at /members")) {
      await page.goto(`${BASE}/projects/${p.slug}`, { waitUntil: "load" }); await settle(page);
      const stars = 1 + (new Date().getUTCDate() % 5); // a different number most days, so a change is visible
      await page.click(".eng-star"); await page.waitForTimeout(1200);
      const form = page.locator('[data-v-form="rating"]');
      check(await form.isVisible(), "Star at the top opens the rating form lower down");
      await form.locator(`input[name="stars"][value="${stars}"]`).check({ force: true });
      await form.locator('select[name="involved"]').selectOption({ index: 1 });
      await form.locator('input[name="name"]').fill("Site test");
      await form.locator('button[type="submit"]').click(); await page.waitForTimeout(4000);
      const v = (await api(`/api/voices/${p.slug}`)).j || {};
      const mine = (v.comments || []).find(c => c.name === "Site test" && c.stars);
      check(mine && mine.stars === stars, `server has the ${stars}-star rating`, mine ? `server has ${mine.stars}` : "not found");
      let s = await readPage(page);
      check(await page.locator(".eng-star.on").count() > 0, "top Star turns on straight after rating", `row "${s.starN} ${s.starL}"`);
      await page.reload({ waitUntil: "load" }); await settle(page);
      s = await readPage(page);
      check(await page.locator(".eng-star.on").count() > 0, "after refresh: top Star still on");
      check(s.shownComments > 0, "after refresh: the rating shows under What people say");
      check(!page.errs.length, "no errors", page.errs.slice(0, 2).join("; "));
    }
    await ctx.close();
  }
}

await browser.close();
const fails = results.filter(r => !r.ok);
const when = new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC";
const md = `# Test rounds: ${fails.length ? `${fails.length} FAILED, do not post` : "all passed"}\n\n${BASE} · ${when}\n\n` +
  [...new Set(results.map(r => r.round))].map(rd => `## ${rd}\n` + results.filter(r => r.round === rd).map(r => `- ${r.ok ? "✅" : "❌"} ${r.name}${r.note ? ` — ${r.note}` : ""}`).join("\n")).join("\n\n") + "\n";
fs.writeFileSync(REPORT, md);
console.log(`\n${results.length - fails.length} of ${results.length} checks passed. Report: ${REPORT}`);
process.exit(fails.length ? 1 : 0);
