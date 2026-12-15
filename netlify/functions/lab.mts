// GET /api/lab: every raavanaa.org address that is NOT in the main menu, grouped by feature, with where it stands
// (draft only, live but hidden, switched off on the live site). Feeds the team's links page raavanaa.org/lab
// (SURESH 15 Dec 2026: "a temp page where you place all the links that are not published, not connected to the menu").
// It builds itself, so it never needs updating by hand:
//  - pages and addresses come from the site's own files (_redirects and every top-level .html page),
//  - the menu is read from the header (overview.html) and the footer in site.js,
//  - the feature switches (RAAV_FEATURES) are read from site.js here and on raavanaa.org,
//  - every address is checked on raavanaa.org (404 there = draft only),
//  - school sites, organisation sites, hidden and review-only projects come from their .json files, villages and
//    place sites from the database, the portal screens from portal.js.
// Only lab-extra.json is kept by hand: Claude mock-ups and docs, and special links such as ?features=all.
// Nothing personal is listed: only page addresses, titles and their status.
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { readFile, readdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const LIVE = "https://raavanaa.org";
const REPO = "https://raw.githubusercontent.com/Raavanaapost/Charity-site/";

type Item = { path: string; title: string; note: string; group: string; status: string; kind: string; live?: string; draft?: string; ext?: boolean };

// Feature groups, in the order the page shows them. The first match wins.
const GROUPS: [string, RegExp][] = [
  ["Villages and place sites", /^\/(village|o)(\/|$)/],
  ["Schools", /^\/schools/],
  ["Groups and organisations", /^\/(groups|g\/)/],
  ["Gift a Moment and giving", /^\/(moment|m\/|fund|give|together|room|thank-you|create|thanks|got)/],
  ["Requests and vouching", /^\/(initiate|spark|e\/|review|agree|letter|how-it-works|sheet|send|day\/|photos|album)/],
  ["Projects", /^\/(projects|sample|kandy|initiated|activated|impact|stage|waiting)/],
  ["Home and front pages", /^\/(overview|front|home|welcome|index|new-look|app$|offline|$)/],
  ["Open Books (money)", /^\/(money|books)/],
  ["Smile Map", /^\/smile-map/],
  ["About, volunteers and members", /^\/(about|volunteer|members|contact|feedback|report|privacy)/],
  ["RaavanaaPost pages", /^\/post/],
  ["Team tools", /^\/(portal|admin|mcp|api)/],
  ["Tamil", /^\/ta(\/|$)/],
];
// Pages a feature switch sends to /projects while it is off.
const GATES: [RegExp, string][] = [
  [/^\/moment$/, "moment"], [/^\/smile-map(-v2)?$/, "map"], [/^\/volunteers?$/, "volunteers"],
  [/^\/(groups|g\/.*)$/, "groups"], [/^\/money$/, "money"],
];

const groupOf = (p: string) => (GROUPS.find(([, re]) => re.test(p)) || ["Other pages"])[0];
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

// The site's own files: bundled with this function (netlify.toml included_files), else read from GitHub.
async function siteFile(name: string, branch: string): Promise<string> {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const base of [process.cwd(), "/var/task", join(here, ".."), join(here, "../.."), join(here, "../../..")]) {
    try { return await readFile(join(base, name), "utf8"); } catch { /* try the next place */ }
  }
  const r = await fetch(REPO + branch + "/" + name).catch(() => null);
  return r && r.ok ? r.text() : "";
}
async function htmlPages(branch: string): Promise<string[]> {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const base of [process.cwd(), "/var/task", join(here, ".."), join(here, "../.."), join(here, "../../..")]) {
    try {
      const names = (await readdir(base)).filter((n) => n.endsWith(".html"));
      if (names.length > 5) return names;
    } catch { /* try the next place */ }
  }
  const r = await fetch(`https://api.github.com/repos/Raavanaapost/Charity-site/contents/?ref=${branch}`, { headers: { accept: "application/vnd.github+json" } }).catch(() => null);
  const list = r && r.ok ? ((await r.json()) as { name: string }[]) : [];
  return list.map((f) => f.name).filter((n) => n.endsWith(".html"));
}

// RAAV_FEATURES switches as written in site.js: { sponsor: false, ... }
function flags(js: string): Record<string, boolean> {
  const m = js.match(/const F = \{([^}]*)\}/);
  const out: Record<string, boolean> = {};
  if (m) for (const [, k, v] of m[1].matchAll(/(\w+):\s*(true|false)/g)) out[k] = v === "true";
  // Switched on for the draft preview only (see the "if (test)" lines in site.js).
  for (const [, k] of js.matchAll(/if \(test\) F\.(\w+) = true;/g)) out["draft:" + k] = true;
  return out;
}

// The menu: header links on Home, the footer row, the footer bar, and the fixed ones (Submit a need, Sign in, stages).
function menuPaths(overview: string, js: string, F: Record<string, boolean>) {
  const set = new Set(["/", "/overview", "/projects", "/initiated", "/activated", "/impact", "/initiate", "/members", "/report", "/privacy", "/admin"]);
  const nav = overview.match(/id="site-nav"[^>]*>([\s\S]*?)<\/nav>/);
  if (nav) for (const [, h] of nav[1].matchAll(/href="([^"?#]+)/g)) if (!(h === "/smile-map" && !F.map)) set.add(h);
  const foot = js.match(/foot-simple[\s\S]*?\$\{\[([\s\S]*?)\]\.map/);
  if (foot) {
    for (const [, gate, h] of foot[1].matchAll(/(?:FEAT\.(\w+) \? \[)?\["[^"]+", "(\/[^"?#]*)/g)) if (!gate || F[gate]) set.add(h);
  }
  return set;
}

// Comments above each _redirects line say what the address is for.
function redirects(text: string) {
  const out: { from: string; to: string; code: string; note: string }[] = [];
  // A comment belongs to the lines right under it that start with the same word (/o and /o/*), not to the rest.
  let note = "", seg = "";
  const first = (p: string) => p.split("/")[1] || "";
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) { note = ""; continue; }
    if (line.startsWith("#")) { note = clean(line.slice(1)); seg = ""; continue; }
    const [from, to, code = "301"] = line.split(/\s+/);
    if (!from || !to) continue;
    if (note && seg && first(from) !== seg) note = "";
    if (note && !seg) seg = first(from);
    out.push({ from, to, code: code.replace("!", ""), note });
  }
  return out;
}

async function check(path: string): Promise<string> {
  try {
    const r = await fetch(LIVE + path, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(4500) });
    if (r.status >= 300 && r.status < 400) return "moves:" + (r.headers.get("location") || "");
    return String(r.status);
  } catch { return "?"; }
}
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const onLive = /(^|\.)raavanaa\.org$/.test(url.hostname);
  const branch = Netlify.env.get("BRANCH") || (onLive ? "main" : "draft");
  const get = (p: string) => fetch(url.origin + p).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  const getJSON = async (p: string) => { try { return JSON.parse(await get(p)); } catch { return {}; } };

  const [js, liveJs, overview, redirectsText, pages, portal, schools, orgsites, projects, extra] = await Promise.all([
    get("/site.js"), fetch(LIVE + "/site.js").then((r) => r.text()).catch(() => ""), get("/overview.html"),
    siteFile("_redirects", branch), htmlPages(branch), get("/portal.js"),
    getJSON("/schools.json"), getJSON("/orgsites.json"), getJSON("/projects.json"), getJSON("/lab-extra.json"),
  ]);
  const F = flags(js), LF = flags(liveJs || js);
  const menu = menuPaths(overview, js, LF);

  // 1. Every address the site answers: pages (.html) and _redirects lines.
  const items = new Map<string, Item>();
  const add = (path: string, title: string, note: string, kind = "page") => {
    if (items.has(path)) { const it = items.get(path)!; if (note && !it.note) it.note = note; return; }
    items.set(path, { path, title, note, group: groupOf(path), status: "", kind });
  };
  // Each page's own <title> names it.
  const titles = await Promise.all(pages.map((n) => siteFile(n, branch).then((h) => clean(((h.match(/<title>([^<]*)<\/title>/) || [])[1] || "").replace(/&amp;/g, "&").replace(/\s*·\s*Raavanaa\s*$/, ""))).catch(() => "")));
  pages.forEach((name, i) => {
    const path = name === "index.html" ? "/" : "/" + name.replace(/\.html$/, "");
    add(path, titles[i] && titles[i] !== "Raavanaa" ? titles[i] : path, "");
  });
  let tamil = 0;
  for (const r of redirects(redirectsText)) {
    if (/^\/ta(\/|$)/.test(r.from)) { tamil++; continue; }
    if (/^https?:/.test(r.from)) continue;
    const path = r.from.replace(/\/\*$/, "/…");
    if (r.code === "200") add(path, path, r.note);
    else add(path, path, (r.note ? r.note + " " : "") + `(moves to ${r.to})`, "short link");
  }
  if (tamil) add("/ta", "/ta", `Tamil version of the site: ${tamil} Tamil addresses. Tamil is switched off (tamil: false), so they open the English page.`);
  // Pages whose own page file is served under another address are listed under that address only.
  for (const p of ["/lab", "/projects/…", "/stage", "/project", "/together", "/endorse", "/school", "/org-site", "/review-kannaki"]) items.delete(p);
  for (const p of menu) items.delete(p);

  // 2. Pages made from data files.
  const addData = (path: string, title: string, note: string, group: string, kind: string) => {
    items.set(path, { path, title, note, group, status: "", kind });
  };
  for (const [k, s] of Object.entries(schools as Record<string, any>)) if (!k.startsWith("_") && s && typeof s === "object") addData("/schools/" + k, s.name || k, "School website", "Schools", "data");
  for (const [k, o] of Object.entries(orgsites as Record<string, any>)) if (!k.startsWith("_") && o && typeof o === "object") addData("/o/" + k, o.name || k, (o.sample ? "Sample, not claimed yet. " : "") + (o.place || ""), "Villages and place sites", "data");
  for (const p of ((projects as any).projects || []) as any[]) {
    if (!p || !p.slug || !(p.hidden || p.review)) continue;
    addData("/projects/" + p.slug, p.title || p.slug, p.hidden ? "Hidden project (kept in projects.json, hidden: true)" : "Review only: shows on the draft preview, never on raavanaa.org until the review flag is taken off", "Projects", p.hidden ? "hidden" : "review");
  }
  // 3. Villages and place sites from the database (this site's own database: the draft has its own).
  try {
    const db = getDatabase();
    const vs = (await db.sql`SELECT slug, name, status FROM villages WHERE status <> 'hidden' ORDER BY name`) as any[];
    for (const v of vs) addData("/village/" + v.slug, v.name || v.slug, `Village page (${v.status})`, "Villages and place sites", "db:" + v.status);
    const ps = (await db.sql`SELECT key, status, data->>'name' AS name FROM place_sites WHERE status <> 'hidden' ORDER BY created_at`) as any[];
    for (const s of ps) addData("/o/" + s.key, s.name || s.key, `Place site (${s.status}${s.status === "public" ? "" : ": the team sees it when signed in"})`, "Villages and place sites", "db:" + s.status);
  } catch { /* tables not on this site yet */ }

  // 4. Portal screens (team sign-in).
  const scr = portal.match(/\["dashboard", "Dashboard", true\][\s\S]*?\];/);
  if (scr) for (const [, k, l] of scr[0].matchAll(/\["([a-z-]+)", "([^"]+)", (?:true|false)\]/g)) addData("/portal#/" + k, "Portal: " + l, "Team screen, needs the team sign-in", "Team tools", "portal");

  // 5. Check every address on raavanaa.org and give it a status.
  const list = [...items.values()];
  const probe = list.map((it) => it.path.replace("/…", "/x").replace(/#.*$/, ""));
  const live = await pool(probe, 14, check);
  list.forEach((it, i) => {
    const p = probe[i], code = live[i];
    const gate = (GATES.find(([re]) => re.test(p)) || [])[1];
    it.draft = onLive ? undefined : url.origin + it.path.replace("/…", "");
    it.live = LIVE + it.path.replace("/…", "");
    if (it.kind === "review") it.status = "Draft only (review)";
    else if (it.kind === "hidden") it.status = "Hidden";
    else if (it.kind === "portal") it.status = "Team only";
    else if (it.kind.startsWith("db:")) it.status = /listed|public/.test(it.kind) ? (onLive ? "Live, not in menu" : "Draft (listed)") : "Draft, not public";
    else if (code === "404") it.status = "Draft only";
    else if (it.kind === "short link") it.status = "Short link";
    else if (code.startsWith("moves:")) { it.status = "Live, not in menu"; it.note = (it.note ? it.note + " " : "") + "On raavanaa.org it now opens " + code.slice(6).replace(LIVE, "") + "."; }
    else if (gate && !LF[gate]) it.status = F["draft:" + gate] || F[gate] ? "Switched off live, on in draft" : "Switched off (kept in code)";
    else if (/^\/(village)/.test(p) && !onLive) it.status = "Draft only (switched off live)";
    else if (code === "?") it.status = "Not checked";
    else it.status = "Live, not in menu";
    if (it.status.startsWith("Draft only") || it.kind === "review") delete it.live;
  });

  const names = ((extra as any).names || {}) as Record<string, string>;
  for (const it of list) if (names[it.path] && (it.title === it.path || it.title === "Raavanaa Community" || it.title === "Create a Moment")) it.title = names[it.path];
  // 6. Hand-kept extras: Claude mock-ups and docs, and special links.
  for (const e of ((extra as any).links || []) as any[]) {
    if (!e || !e.url) continue;
    const ext = /^https?:/.test(e.url);
    list.push({ path: e.url, title: e.title || e.url, note: e.note || "", group: e.group || "Mock-ups and docs", status: e.status || (ext ? "Mock-up" : ""), kind: "extra", ext,
      live: ext ? e.url : e.live === false ? undefined : LIVE + e.url, draft: ext || onLive ? undefined : url.origin + e.url });
  }

  const order = ["Special links", ...GROUPS.map(([g]) => g), "Other pages", "Plans and rules", "Mock-ups and docs"];
  const groups = [...new Set(list.map((i) => i.group))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  return Response.json({
    built: new Date().toISOString(), site: onLive ? "live" : "draft", branch,
    switches: { live: LF, draft: F },
    menu: [...menu].sort(),
    groups: groups.map((g) => ({ name: g, items: list.filter((i) => i.group === g).sort((a, b) => a.path.localeCompare(b.path)) })),
  }, { headers: { "Cache-Control": "no-store", "Netlify-CDN-Cache-Control": "public, durable, max-age=600" } });
};

export const config: Config = { path: "/api/lab", method: ["GET"] };
