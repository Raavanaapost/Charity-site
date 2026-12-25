// Before-every-post review for raavanaa.org (SURESH 25 Dec 2026: "a code review by diff, before and after, and you test
// the area that would potentially break").
//
//   node tools/prepost/review.mjs                       everything on the draft that is not live yet
//   node tools/prepost/review.mjs --commits a1b2c3,d4e5f6   only the commits that are about to be posted
//   node tools/prepost/review.mjs --out <folder>        where the report and before/after pictures go
//
// It does, in order:
//   1. lists what changes (commits, files, lines) between live (origin/main) and what is about to go live;
//   2. works out which parts of the site those changes can break (functions changed in site.js and who calls them,
//      server functions and the pages that call them, database changes, sign-in, redirects, the app's offline cache);
//   3. takes phone-size pictures of each affected page on live (before) and on the draft (after);
//   4. runs the server tests (tests/unit/run.sh) and the click-through rounds on the draft (tests/site/rounds.mjs);
//   5. writes one report (review.md) and exits 0 only if every test passed.
// The code review itself (Claude's and Codex's) reads the same diff: see docs/review/HOW-WE-REVIEW.md.
import { execSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const REPO = path.resolve(new URL("../..", import.meta.url).pathname);
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const has = k => process.argv.includes("--" + k);
const LIVE = "https://raavanaa.org", DRAFT = arg("draft", "https://draft--charity-projects-draft.netlify.app");
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
const OUT = path.resolve(arg("out", `/mnt/project-files/raavanaa-org/prepost/${stamp}`));
fs.mkdirSync(OUT, { recursive: true });
const git = c => execSync(`git -C ${REPO} ${c}`, { encoding: "utf8", maxBuffer: 64e6 }).trim();
const tryGit = c => { try { return git(c); } catch { return ""; } };

// 1. What changes ------------------------------------------------------------------------------------------------
tryGit("fetch -q origin main draft");
const commits = (arg("commits", "") || "").split(",").filter(Boolean);
let subjects, diff, names, migFix = "";
// The post is built in a throwaway work tree: live (origin/main) plus the chosen commits (or the whole draft), then the
// database change names are made acceptable to live (fix-migrations.mjs), exactly as open-post-pr.sh does.
const wt = `/tmp/raav-prepost-${process.pid}`;
try {
  if (commits.length) {
    git(`worktree add -q --detach ${wt} origin/main`);
    for (const c of commits) execSync(`git -C ${wt} cherry-pick -x --allow-empty ${c}`, { stdio: "ignore" });
    subjects = commits.map(c => git(`log -1 --format='%h %s' ${c}`));
  } else {
    git(`worktree add -q --detach ${wt} origin/draft`);
    subjects = tryGit("log --format='%h %s' --cherry-pick --right-only --no-merges origin/main...origin/draft").split("\n").filter(Boolean);
  }
  migFix = execSync(`node ${REPO}/tools/prepost/fix-migrations.mjs --dir ${wt} --no-save`, { encoding: "utf8" }).trim();
  execSync(`git -C ${wt} add -A && git -C ${wt} -c user.name=review -c user.email=review@localhost commit -qm "database names for live" --allow-empty`, { stdio: "ignore" });
  diff = execSync(`git -C ${wt} diff -M origin/main HEAD`, { encoding: "utf8", maxBuffer: 64e6 });
  names = execSync(`git -C ${wt} diff -M --numstat origin/main HEAD`, { encoding: "utf8" });
} catch (e) {
  console.error("These changes do not apply cleanly on top of live: " + e.message.split("\n")[0]); tryGit(`worktree remove --force ${wt}`); process.exit(2);
} finally { tryGit(`worktree remove --force ${wt}`); }
const files = names.split("\n").filter(Boolean).map(l => { const [a, d, f] = l.split("\t"); return { f, add: +a || 0, del: +d || 0 }; });
fs.writeFileSync(path.join(OUT, "changes.diff"), diff);

// 2. What could break ----------------------------------------------------------------------------------------------
const after = "origin/draft"; // reading files for "who uses this": the draft copy is close enough
const read = f => { try { return after ? git(`show ${after}:${f}`) : fs.readFileSync(path.join(REPO, f), "utf8"); } catch { return ""; } };
// Changed line numbers (new side) per file, from the diff hunks.
const changedLines = {};
let cur = null;
for (const l of diff.split("\n")) {
  if (l.startsWith("+++ ")) { cur = l.slice(6); changedLines[cur] = []; continue; }
  const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(l);
  if (m && cur) { const s = +m[1], n = m[2] === undefined ? 1 : +m[2]; for (let i = 0; i < Math.max(n, 1); i++) changedLines[cur].push(s + i); }
}
const enclosingFunctions = (src, lines) => {
  const L = src.split("\n"), out = new Set();
  for (const n of lines) for (let i = Math.min(n - 1, L.length - 1); i >= 0; i--) {
    const m = /^\s*(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(|^\s*const\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\(?[^=]*\)?\s*=>/.exec(L[i]);
    if (m) { out.add(m[1] || m[2]); break; }
  }
  return [...out];
};
const allSources = git(`ls-files '*.html' '*.js' '*.mts' '*.mjs'`).split("\n").filter(f => f && !f.startsWith("tests/") && !f.startsWith("tools/") && !f.startsWith("temp/"));
const whoUses = (needle, skip) => allSources.filter(f => f !== skip && read(f).includes(needle));
const risks = [], areas = [], pages = new Set(), migrations = [];
const routeOf = f => { const b = f.replace(/\.html$/, ""); return b === "index" ? "/" : "/" + b; };
for (const { f } of files) {
  if (f === "site.js" || f.endsWith(".js") && !f.startsWith("netlify/") && !f.startsWith("tests/") && !f.startsWith("tools/")) {
    const fns = enclosingFunctions(read(f), changedLines[f] || []);
    const src = read(f);
    const callers = fns.map(fn => ({ fn, by: [...new Set((src.match(new RegExp(`function\\s+(\\w+)[^{]*\\{[^]*?\\b${fn}\\(`, "g")) || []).map(x => x.match(/function\s+(\w+)/)[1]).filter(x => x !== fn))].slice(0, 6) }));
    areas.push(`**${f}**: changed inside ${fns.length ? fns.map(c => "`" + c + "`").join(", ") : "top-level code"}` + (callers.some(c => c.by.length) ? `; called from ${[...new Set(callers.flatMap(c => c.by))].slice(0, 10).map(x => "`" + x + "`").join(", ")}` : ""));
    whoUses(`/${path.basename(f)}`, f).filter(x => x.endsWith(".html")).forEach(h => pages.add(routeOf(h)));
    if (f === "site.js") ["/", "/projects", "/projects/alaiyadivembu-thai-pongal", "/projects/pussellawa-kandy-trip"].forEach(p => pages.add(p));
  } else if (f.startsWith("netlify/functions/")) {
    const src = read(f), ep = [...src.matchAll(/path:\s*\[?\s*["'`]([^"'`]+)/g)].map(m => m[1]);
    const users = ep.flatMap(e => whoUses(e.replace(/\*.*$/, "").replace(/:\w+.*$/, ""), f));
    areas.push(`**${f}** (server${ep.length ? ", " + ep.map(e => "`" + e + "`").join(", ") : ""}): used by ${[...new Set(users)].slice(0, 8).join(", ") || "no page found"}`);
    if (/rateLimit/.test(src) === false && /method:\s*\[?[^\]]*POST/.test(src)) risks.push(`${f} accepts POST with no rate limit`);
  } else if (f.startsWith("netlify/lib/")) {
    const users = whoUses(path.basename(f), f);
    areas.push(`**${f}** (shared server code): every function that imports it: ${users.join(", ") || "none"}`);
  } else if (f.startsWith("netlify/database/migrations/")) {
    migrations.push(f.replace(/^.*\{.* => (.*)\}.*$/, "netlify/database/migrations/$1").split("/").pop());
  } else if (f.endsWith(".html")) { pages.add(routeOf(f)); areas.push(`**${f}**: page ${routeOf(f)}`); }
  else if (f.endsWith(".css")) { areas.push(`**${f}**: look of every page that loads it`); pages.add("/"); pages.add("/projects/alaiyadivembu-thai-pongal"); }
  else if (f === "projects.json") { areas.push("**projects.json**: the public project list and every project page"); pages.add("/projects"); }
  else if (["_redirects", "_headers", "netlify.toml"].includes(f)) risks.push(`${f} changed: which address opens which page (or caching) for the whole site`);
  else if (f === "sw.js") risks.push("sw.js (installed app's saved pages) changed: people with the app can keep old pages until it updates");
  else if (!/^(tests|tools|docs|archive)\//.test(f)) areas.push(`**${f}**`);
  if (/members\.js|keep-signed-in\.js|netlify\/lib\/(auth|whois|team-access)/.test(f)) risks.push(`SIGN-IN code changed (${f}): standard sign-in only (SURESH's rule); test sign-in, sign-out and an expired sign-in by hand`);
}
// Database changes run once on live and are not undone by rolling the code back. Live refuses one dated before the
// newest it already ran (25 Dec 2026, the likes table), so those are flagged as certain failures.
if (migrations.length) {
  const liveM = tryGit("ls-tree --name-only origin/main netlify/database/migrations/").split("\n").map(x => x.split("/").pop()).filter(Boolean).sort();
  const newest = liveM[liveM.length - 1] || "";
  const fresh = migrations.filter(m => !liveM.includes(m));
  const early = fresh.filter(m => m < newest);
  if (early.length) risks.push(`DATABASE ORDER: ${early.length} new database change(s) dated before live's newest (${newest}); live will refuse them: ${early.join(", ")}. Rename each to a later time before posting.`);
  if (fresh.length) risks.push(`DATABASE CHANGE: ${fresh.length} new table/data change(s) (${fresh.slice(0, 4).join(", ")}${fresh.length > 4 ? ", …" : ""}). They run once on live and are not undone by rolling the code back.`);
}
// Things in the added lines that must never go live.
const added = diff.split("\n").filter(l => l.startsWith("+") && !l.startsWith("+++"));
const scan = [
  [/(?:sk|pk)_(?:live|test)_[A-Za-z0-9]{10,}|AIza[0-9A-Za-z_-]{30,}|ghp_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY/, "something that looks like a secret key"],
  [/\b0?7\d[ -]?\d{3}[ -]?\d{4}\b|\+94\s?\d{2}\s?\d{3}\s?\d{4}/, "a Sri Lankan phone number (check it is meant to be public)"],
  [/console\.log\(/, "a console.log left in"],
];
for (const [re, what] of scan) { const hit = added.filter(l => re.test(l)); if (hit.length) risks.push(`Added lines contain ${what} (${hit.length}×), e.g. \`${hit[0].slice(1, 120).replace(/`/g, "'")}\``); }

// 3. Before and after pictures -------------------------------------------------------------------------------------
const shots = [];
if (!has("no-pictures") && pages.size) {
  const { chromium, devices } = require("playwright");
  const b = await chromium.launch();
  for (const p of [...pages].slice(0, 8)) for (const [label, base] of [["before-live", LIVE], ["after-draft", DRAFT]]) {
    const ctx = await b.newContext({ ...devices["Pixel 7"] }); const pg = await ctx.newPage();
    try { await pg.goto(base + p, { waitUntil: "load", timeout: 45000 }); await pg.waitForTimeout(2500); } catch { }
    const name = `${(p.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home")}-${label}.png`;
    await pg.screenshot({ path: path.join(OUT, name), fullPage: false }).catch(() => { });
    shots.push(name); await ctx.close();
  }
  await b.close();
}

// 4. Tests -----------------------------------------------------------------------------------------------------------
const run = (cmd, args) => { const r = spawnSync(cmd, args, { cwd: REPO, encoding: "utf8", maxBuffer: 64e6 }); return { ok: r.status === 0, out: (r.stdout || "") + (r.stderr || "") }; };
const unit = run("bash", ["tests/unit/run.sh"]);
const rounds = has("no-rounds") ? { ok: true, out: "skipped" } : run("node", ["tests/site/rounds.mjs", "--base", DRAFT, "--report", path.join(OUT, "rounds.md")]);
const roundsMd = fs.existsSync(path.join(OUT, "rounds.md")) ? fs.readFileSync(path.join(OUT, "rounds.md"), "utf8") : rounds.out;
const fails = roundsMd.split("\n").filter(l => l.startsWith("- ❌"));

// 5. Report ----------------------------------------------------------------------------------------------------------
const allOk = unit.ok && rounds.ok;
const md = `# Before-post review: ${allOk ? "tests passed" : "TESTS FAILED, do not post"}

${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · live ${LIVE} → ${commits.length ? commits.length + " chosen commits" : "everything on the draft"} · pictures and the full diff are in this folder.

## What changes (${subjects.length} commits, ${files.length} files, +${files.reduce((a, x) => a + x.add, 0)} / −${files.reduce((a, x) => a + x.del, 0)} lines)
${subjects.slice(0, 40).map(s => "- " + s).join("\n")}${subjects.length > 40 ? `\n- … and ${subjects.length - 40} more` : ""}

## Database change names
${migFix.split("\n").map(l => "- " + l.trim()).join("\n")}

## Watch out
${risks.length ? risks.map(r => "- ⚠️ " + r).join("\n") : "- Nothing special (no database, sign-in, redirect or app-cache change, no secrets or phone numbers added)."}

## Parts of the site these changes can break
${areas.slice(0, 40).map(a => "- " + a).join("\n") || "- none"}

## Pages to look at, before (live) and after (draft)
${[...pages].slice(0, 8).map(p => `- ${p}: ${LIVE}${p} → ${DRAFT}${p}`).join("\n") || "- none"}

## Tests
- ${unit.ok ? "✅" : "❌"} Server tests: ${unit.out.trim().split("\n").pop()}
- ${rounds.ok ? "✅" : "❌"} Click-through rounds on the draft: ${fails.length ? fails.length + " failed" : "all passed"}
${fails.map(f => "  " + f).join("\n")}

## Still needed by a person or a reviewer
- Claude's code review of changes.diff (correctness), then Codex's review of the same change on GitHub.
- The steps no robot can do yet: ${risks.some(r => /SIGN-IN/.test(r)) ? "sign in with a real account; " : ""}look at the pictures above on a real phone.
`;
fs.writeFileSync(path.join(OUT, "review.md"), md);
console.log(md);
console.log("Folder: " + OUT);
process.exit(allOk ? 0 : 1);
