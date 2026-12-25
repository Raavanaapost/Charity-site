// Makes the database change files on a post branch acceptable to the LIVE database (25 Dec 2026).
// Live refuses (a) a change it already ran that now has another name, and (b) a new change dated before the newest one
// it already ran. The draft database ran some of these under other names, so the draft keeps its names and every post
// branch gets live's names here.
//   node tools/prepost/fix-migrations.mjs [--dir <work tree>] [--dry] [--no-save]
// Run on a post branch (made from origin/main). Changes files only; the caller commits (git add -A). Prints what it did.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const DIR = path.resolve(arg("dir", "."));
const DRY = process.argv.includes("--dry");
const NOSAVE = process.argv.includes("--no-save"); // review.mjs: rename in its throwaway tree, but do not remember
const MIG = "netlify/database/migrations";
const here = path.dirname(new URL(import.meta.url).pathname);
const mapFile = path.join(here, "migration-names.json");
const map = JSON.parse(fs.readFileSync(mapFile, "utf8"));
const git = c => execSync(`git -C ${DIR} ${c}`, { encoding: "utf8" }).trim();
const live = git(`ls-tree --name-only origin/main ${MIG}/`).split("\n").map(f => f.split("/").pop()).filter(Boolean).sort();
const newest = live[live.length - 1];
const now = fs.readdirSync(path.join(DIR, MIG)).filter(f => f.endsWith(".sql")).sort();
const done = [];
// New names: one minute apart, starting after both "now" and live's newest, so they keep their order and run last.
const toDate = n => new Date(Date.UTC(+n.slice(0, 4), +n.slice(4, 6) - 1, +n.slice(6, 8), +n.slice(8, 10), +n.slice(10, 12)));
const fmt = d => d.toISOString().replace(/[-:T]/g, "").slice(0, 12) + "00";
let t = new Date(Math.max(Date.now(), toDate(newest.slice(0, 14)).getTime()) + 60e3);
for (const f of now) {
  if (live.includes(f)) continue;
  const to = map[f];
  if (to) {
    if (live.includes(to) || now.includes(to)) { if (!DRY) fs.rmSync(path.join(DIR, MIG, f)); done.push(`${f}: live already has it as ${to}; left out`); }
    else { if (!DRY) fs.renameSync(path.join(DIR, MIG, f), path.join(DIR, MIG, to)); done.push(`${f} -> ${to} (live's name)`); }
    continue;
  }
  if (f < newest) {
    const to2 = fmt(t) + "_" + f.replace(/^\d+_/, "");
    t = new Date(t.getTime() + 60e3);
    if (!DRY) { fs.renameSync(path.join(DIR, MIG, f), path.join(DIR, MIG, to2)); map[f] = to2; }
    done.push(`${f} -> ${to2} (was dated before live's newest ${newest})`);
  }
}
// Changes live has that the branch lost (a cherry-picked rename can remove one): put them back exactly as live has them.
for (const f of live) if (!fs.existsSync(path.join(DIR, MIG, f))) { if (!DRY) fs.writeFileSync(path.join(DIR, MIG, f), git(`show origin/main:${MIG}/${f}`) + "\n"); done.push(`${f}: put back as live has it`); }
if (!DRY && !NOSAVE && done.length) fs.writeFileSync(mapFile, JSON.stringify(map, null, 2) + "\n");
console.log(done.length ? "Database change names fixed for live:\n" + done.map(x => "  " + x).join("\n") : "Database change names: already fine for live.");
