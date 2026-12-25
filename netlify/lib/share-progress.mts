// How far a project's money has come, worked out on the server for link previews (SURESH, 25 Nov 2026: "when I share
// that 30% completed ... tag the % section as the preview of the sharing link"). Used by the share-preview edge
// function (og:image address and words) and by share-card.mts (the picture itself).
// It follows the same rules as site.js (budgetOf, stageNum, the "Funded" ring step), so the % in the preview is the
// % on the page: projects.json + projects made in the portal (/api/projects), hand-added sponsors the team removed
// are left out, card gifts and pledges from the giving form are added.
// No Node-only or Deno-only calls here: it runs in both.

export type Progress = {
  slug: string; title: string; stage: 1 | 2 | 3; goal: number; raised: number; pct: number;
  currency: string; kids: number | null; cover: string; blurb: string; day: string; place: string; names: string[]; pic: string;
  listed: number; // when it was listed (for newest first, as the Projects list)
  poster: string; // SURESH's own 100% poster for the project (projects.json funded_poster, 24 Dec 2026)
  reach: string; when: string; // "More than 100 children and their parents", "Thai Pongal, January 2027" (big poster, 19 Dec 2026)
};
type P = Record<string, any>;

const numOf = (v: unknown) => { const n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.]/g, "")); return isFinite(n) ? n : 0; };
const slugify = (s: string) => String(s || "").toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-");
const slugOf = (p: P) => slugify(p.slug || p.title);

// Sponsors who let their name show, then "an anonymous friend" for gifts given anonymously (SURESH 27 Nov 2026).
const ANON = /^(anonymous|anon|a friend|unnamed)$/i;
function namesOf(funders: P[]) {
  const all = funders.map((f) => String(f && f.name || "").trim()).filter(Boolean);
  const out = [...new Set(all.filter((x) => !ANON.test(x)))], anon = all.filter((x) => ANON.test(x)).length;
  if (anon) out.push(anon > 1 ? "anonymous sponsors" : "an anonymous sponsor");
  return out;
}
const caches: Record<string, { at: number; data: Record<string, Progress> }> = {};

async function getJSON(url: URL, ms = 2500) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal }); return r.ok ? await r.json() : null; } catch (_) { return null; } finally { clearTimeout(t); }
}

// liveGifts: on the draft, use the live site's gift totals (?gifts=live test links, SURESH 26 Nov 2026).
export async function allProgress(origin: string, liveGifts = false): Promise<Record<string, Progress>> {
  const key = origin + (liveGifts ? "|live" : ""), cache = caches[key];
  if (cache && Date.now() - cache.at < 60_000) return cache.data;
  const [data, made, give] = await Promise.all([
    getJSON(new URL("/projects.json", origin)), getJSON(new URL("/api/projects", origin)), getJSON(new URL(liveGifts ? "/api/give/totals?from=live" : "/api/give/totals", origin))]);
  if (!data) return cache?.data ?? {};
  let list: P[] = data.projects || [];
  if (made && made.projects) { const have = new Set(list.map((p) => p.slug)); list = [...list, ...made.projects.filter((p: P) => p && !have.has(p.slug))]; }
  const out: Record<string, Progress> = {};
  for (const p0 of list) {
    if (!p0 || !p0.title || p0.hidden || !p0.verified) continue;
    const p = { ...p0 }, slug = slugOf(p);
    let funders: P[] = (p.funders || []).slice();
    const off = ((give && give.removed && give.removed[slug]) || []).slice();
    if (off.length) funders = funders.filter((f) => { const i = off.findIndex((x: P) => x.name === String(f && f.name || "").trim() && +x.amount === numOf(f.amount)); if (i < 0) return true; off.splice(i, 1); return false; });
    const gifts = give && give.projects && give.projects[slug];
    if (gifts && gifts.gifts) funders = [...funders, ...gifts.gifts];
    funders = [...funders, ...((give && give.pledges && give.pledges[slug]) || [])];
    const goal = numOf(p.goal) || (p.budget || []).filter((x: P) => x && x.item).reduce((s: number, x: P) => s + numOf(x.amount), 0);
    const raised = funders.filter((x) => x && x.name).reduce((s, x) => s + numOf(x.amount), 0);
    const stage = /complete/i.test(p.status || "") ? 3 : goal > 0 && raised >= goal * 0.995 ? 2 : 1; // 99.5% = fully funded (currency rounding)
    const kids = String(p.reach || "").match(/\d+/);
    out[slug] = {
      slug, title: String(p.title), stage, goal, raised, pct: goal ? Math.min(100, Math.round(raised / goal * 100)) : 0,
      currency: String(p.currency || "$").trim() || "$", kids: kids ? +kids[0] : null, cover: String(p.cover || ""),
      day: String((p.money && p.money.day) || ""), place: String(p.location || "").trim(),
      // Sponsors who let their name show (Anonymous stays out), for the Activated thank-you (SURESH 27 Nov 2026).
      names: namesOf(funders),
      // Impact: the picture from the day (impact_page.picture, else the first photo), for the share card (SURESH 27 Nov 2026).
      pic: String((p.impact_page && p.impact_page.picture && p.impact_page.picture.image) || (p.photos && p.photos[0] && p.photos[0].image) || ""),
      listed: Date.parse(p.listed || p.created_at || (p.people && p.people.requested_on) || "") || Date.parse("1 " + (p.started || "")) || 0,
      poster: String(p.funded_poster || ""), reach: String(p.reach || "").trim(), when: String(p.date_text || "").trim(),
      blurb: String(p.tagline || String(p.summary || "").split(/(?<=[.!?])\s/)[0] || "").trim(),
    };
  }
  caches[key] = { at: Date.now(), data: out };
  return out;
}

// "Rs 46,377" / "$450", as on the page.
export const money = (pr: Progress, n: number) => `${pr.currency}${pr.currency.length > 1 ? " " : ""}${Math.round(n).toLocaleString("en-US")}`;

// A preview card with the % only makes sense while money is being raised (Initiated with a budget) or once it is all
// raised (Activated). Impact projects keep their own picture.
export const showsProgress = (pr: Progress | undefined) => !!pr && pr.goal > 0 && pr.stage < 3;
// Impact projects get their own "smiles made" card (SURESH 27 Nov 2026).
export const showsImpact = (pr: Progress | undefined) => !!pr && pr.stage === 3;
// "Srikantha and an anonymous individual": the givers, as the Impact plaque names them.
export const madePossibleBy = (pr: Progress) => {
  const n = (pr.names || []).map((x) => x === "an anonymous sponsor" ? "an anonymous individual" : x === "anonymous sponsors" ? "anonymous individuals" : x);
  return n.length > 1 ? n.slice(0, -1).join(", ") + " and " + n[n.length - 1] : n[0] || "";
};
// The big words on the Impact card: "52 smiles made", or "Moment created" when no number is known.
export const smilesLine = (pr: Progress) => pr.kids ? `${pr.kids} smiles made` : "Moment created";

// "Happening today" / "Happening Friday" + "27 November" / "It happened on ...", by the date in Sri Lanka. Used for
// Activated projects in the share picture and the preview words (SURESH 26 Nov 2026).
export function happeningWhen(day: string) {
  const d = day ? new Date(day + "T12:00:00Z") : null;
  if (!d || isNaN(+d)) return { top: "Happening", big: "soon" };
  const lk = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); // the date in Sri Lanka
  if (day === lk) return { top: "Happening", big: "today" };
  const wd = d.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" }), dm = d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  return day < lk ? { top: "It happened on", big: `${wd} ${dm}` } : { top: `Happening ${wd}`, big: dm };
}
// Changes each day, so the picture address (and so the apps' copy) changes when "Friday" becomes "today".
export const lkDate = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
