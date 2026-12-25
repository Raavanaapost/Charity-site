// Place sites (SURESH 15 Dec 2026): a one-page site for each Tamil place on a village page, in its own logo and colours.
// PRIVATE to the team until SURESH talks to the place and presses Approve. org-site.html shows them at /o/<key>.
//   GET  /api/place-sites/:key            the site (public ones for everyone; private ones only for the team)
//   GET  /api/place-sites?village=<slug>  team: every site of a village with its status
//   POST /api/place-sites/:key            team: { action: "approve" | "private" | "hide" | "logo" }
//   POST /api/place-sites/make            team: { link_id } builds a private site from a village link, automatically:
//                                         name, kind and note from the link, logo from the place's own public profile
//                                         picture (Facebook page picture or YouTube/website preview image).
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { teamAccess } from "../lib/team-access.mts";

type Row = Record<string, any>;
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const KIND: Record<string, string> = { school: "Tamil school", "old-students": "Old students' group", preschool: "Pre-school", temple: "Temple", church: "Tamil church", association: "Association", sports: "Sports club", person: "Person from here", other: "Community group" };

// The place's own public picture, as a small data: image (so the private site never loads Facebook).
async function fetchLogo(u: string): Promise<string> {
  if (!u) return "";
  let pic = "";
  try {
    const x = new URL(u), host = x.hostname.replace(/^www\.|^m\./, "");
    if (/facebook\.com$/.test(host)) {
      const id = x.searchParams.get("id") || x.pathname.split("/").filter(Boolean).filter((p) => !["p", "people", "pages", "profile.php"].includes(p)).pop() || "";
      const r = await fetch(`https://graph.facebook.com/${encodeURIComponent(id.replace(/^.*-(\d{6,})$/, "$1"))}/picture?width=400&height=400&redirect=false`);
      const d = (await r.json().catch(() => ({}))) as Row;
      if (d.data && !d.data.is_silhouette && d.data.url) pic = d.data.url;
    } else {
      const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (Raavanaa page preview)" } });
      const h = (await r.text()).slice(0, 200000);
      const m = h.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || h.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
      if (m) pic = new URL(m[1].replace(/&amp;/g, "&"), u).href;
    }
    if (!pic) return "";
    const img = await fetch(pic);
    const type = img.headers.get("content-type") || "";
    if (!img.ok || !/^image\/(jpeg|png|webp|gif)/.test(type)) return "";
    const buf = new Uint8Array(await img.arrayBuffer());
    if (buf.length > 400000) return "";
    let s = ""; for (let i = 0; i < buf.length; i++) s += String.fromCharCode(buf[i]);
    return `data:${type.split(";")[0]};base64,${btoa(s)}`;
  } catch { return ""; }
}

// The place's own website, when a link is one: not a social page, video, map, encyclopedia, news or government page.
const ownWebsite = (u: string): string => {
  try { const h = new URL(u).hostname.replace(/^www\./, "");
    return /(facebook|instagram|youtube|youtu\.be|tiktok|twitter|x\.com|wikipedia|wikimapia|google|maps|news|press|\.gov|gov\.|blogspot|wordpress\.com)/i.test(h) ? "" : h;
  } catch { return ""; }
};
const out = (s: Row, team: boolean) => ({ key: s.key, status: s.status, logo: s.logo || "", ...s.data, private: s.status !== "public", team });

export default async (req: Request) => {
  const db = getDatabase();
  const u = new URL(req.url);
  const parts = u.pathname.replace(/^\/api\/place-sites\/?/, "").split("/").filter(Boolean);
  const team = req.headers.get("cookie") || req.headers.get("authorization") ? await teamAccess(req).catch(() => null) : null;

  if (req.method === "GET" && !parts[0]) {
    if (!team) return json({ ok: false, error: "Team only." }, 403);
    const vs = u.searchParams.get("village") || "";
    const rows = (await db.sql<Row>`SELECT s.key, s.status, s.link_id, s.data->>'name' AS name, s.data->>'accent' AS accent, s.logo <> '' AS has_logo, s.approved_by, s.approved_at, v.slug AS village
      FROM place_sites s LEFT JOIN villages v ON v.id = s.village_id WHERE ${vs} = '' OR v.slug = ${vs} ORDER BY s.created_at`) as Row[];
    return json({ ok: true, sites: rows });
  }
  if (req.method === "GET") {
    const s = ((await db.sql<Row>`SELECT * FROM place_sites WHERE key = ${parts[0]} LIMIT 1`) as Row[])[0];
    if (!s || s.status === "hidden" || (s.status !== "public" && !team)) return json({ ok: false, error: "This page is not public yet." }, 404);
    return json({ ok: true, site: out(s, !!team) });
  }
  if (req.method !== "POST") return json({ ok: false, error: "Not allowed" }, 405);
  if (!team) return json({ ok: false, error: "Team only." }, 403);
  const body = (await req.json().catch(() => ({}))) as Row;

  if (parts[0] === "make") {
    const l = ((await db.sql<Row>`SELECT l.*, v.slug AS vslug, v.name AS vname, v.district FROM village_links l JOIN villages v ON v.id = l.village_id WHERE l.id = ${Number(body.link_id)}`) as Row[])[0];
    if (!l) return json({ ok: false, error: "No such place." }, 404);
    // SURESH 15 Dec 2026: a place that already has its own website gets no Raavanaa page; its card links to that site.
    const own = ownWebsite(l.url);
    if (own && !body.force) return json({ ok: false, own_website: l.url, error: `They already have their own website (${own}). Their card links there, so no Raavanaa page is needed.` }, 409);
    const have = ((await db.sql<Row>`SELECT key FROM place_sites WHERE link_id = ${l.id} LIMIT 1`) as Row[])[0];
    if (have) return json({ ok: true, key: have.key, message: "It already has a site." });
    const key = `${l.vslug}-${slugify(l.name)}`.slice(0, 80);
    const fb = /facebook\.com/i.test(l.url) ? l.url : "", yt = /youtube\.com|youtu\.be/i.test(l.url) ? l.url : "";
    const words = String(l.name).split(/\s+/).filter((w: string) => /^[A-Za-z]/.test(w) && !/^(of|the|and|sri|st)$/i.test(w));
    const initials = (words.slice(0, 2).map((w: string) => w[0]).join("") || String(l.name).slice(0, 2)).toUpperCase();
    const kind = KIND[l.kind] || "Community group", place = `${l.vname}, ${l.district} District`;
    const data = {
      sample: true, name: l.name, short: l.name, kind, place, initials, accent: "", accent2: "#c99a2e",
      tagline: `${kind} in ${l.vname}.`,
      about: [l.note ? String(l.note) : `${l.name} is a ${kind.toLowerCase()} in ${l.vname}.`, `This page was made by Raavanaa from public information so people from ${l.vname}, near and far, can find it. It can be taken over, free.`],
      facts: [{ k: "Town", v: l.vname }, { k: "Kind", v: kind }, { k: "Started", v: "Add a year", add: true }, { k: "Members", v: "Add a number", add: true }],
      work: [{ t: "What we do", d: "Tell us what you do for the community.", add: true }, { t: "Events", d: "Add your events and they show here.", add: true }, { t: "Old friends abroad", d: `People from ${l.vname} abroad can follow you here.` }],
      events: [{ when: "Add a date", t: "Your next event", d: "Add it and it shows here and on the village page.", add: true }],
      needs: [{ type: "need", t: "What you need", d: "Tell us, and people from home abroad can help.", add: true }],
      facebook: fb || undefined, youtube: yt || undefined, website: !fb && !yt && /^https?:/.test(l.url) ? l.url : undefined, sources: l.url ? [l.url] : [],
    };
    const logo = await fetchLogo(l.url);
    await db.sql`INSERT INTO place_sites (key, village_id, link_id, data, logo, made_by) VALUES (${key}, ${l.village_id}, ${l.id}, ${JSON.stringify(data)}::jsonb, ${logo}, ${team.email}) ON CONFLICT (key) DO NOTHING`;
    return json({ ok: true, key, message: logo ? "Private site made, with their logo." : "Private site made (no public logo found; it shows their initials)." });
  }

  const key = parts[0];
  const s = ((await db.sql<Row>`SELECT * FROM place_sites WHERE key = ${key}`) as Row[])[0];
  if (!s) return json({ ok: false, error: "No such site." }, 404);
  if (body.action === "approve") await db.sql`UPDATE place_sites SET status = 'public', approved_by = ${team.email}, approved_at = NOW(), updated_at = NOW() WHERE key = ${key}`;
  else if (body.action === "private") await db.sql`UPDATE place_sites SET status = 'private', updated_at = NOW() WHERE key = ${key}`;
  else if (body.action === "hide") await db.sql`UPDATE place_sites SET status = 'hidden', updated_at = NOW() WHERE key = ${key}`;
  else if (body.action === "logo") {
    const d = s.data || {};
    const logo = await fetchLogo(d.facebook || d.youtube || d.website || "");
    if (!logo) return json({ ok: false, error: "No public picture found on their page." }, 404);
    await db.sql`UPDATE place_sites SET logo = ${logo}, updated_at = NOW() WHERE key = ${key}`;
  } else return json({ ok: false, error: "Unknown action." }, 400);
  const n = ((await db.sql<Row>`SELECT * FROM place_sites WHERE key = ${key}`) as Row[])[0];
  return json({ ok: true, site: out(n, true) });
};

export const config: Config = { path: ["/api/place-sites", "/api/place-sites/*"] };
