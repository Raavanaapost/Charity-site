// Villages and local news for RaavanaaPost (SURESH, 30 Nov 2026). Success = as many people as possible signed in:
// a village page draws people from that place (at home and abroad) with its school, old students, temples, churches,
// associations and local news, and they follow it (sign in). Trusted local reporters send the news, the team approves.
//   GET   /api/villages                    public: listed villages with counts
//   GET   /api/villages/me                 signed in: villages I follow, villages I report for
//   GET   /api/villages/team               team: every village, link, reporter and news item
//   POST  /api/villages/team               team: { action: "village" | "link" | "reporter" | "news" | "write", ... }
//   GET   /api/villages/:slug              the village page (listed; waiting ones only for the team)
//   POST  /api/villages/:slug/follow       signed in: { on: true|false }
//   POST  /api/villages/:slug/links        signed in: suggest a link { kind, name, url, note } (waits for the team)
//   POST  /api/villages/:slug/news         reporter for this village: { title, body } (waits for the team)
// Switched off on raavanaa.org until released: public routes answer only on the draft preview, or when the Netlify
// setting VILLAGES_ON is "yes". Team routes always work (the portal screen is hidden on the live site).
// Emails of followers, reporters and people who suggest links are never public. Never a street or a home.
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { currentUser } from "../lib/auth.mts";
import { teamAccess } from "../lib/team-access.mts";

type Row = Record<string, any>;
type DB = ReturnType<typeof getDatabase>;
const RP = "https://raavanaapost.raavanaa.org";
const clip = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max).replace(/[<>]/g, "");
const text = (v: unknown, max: number) => String(v ?? "").replace(/[<>]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "village";
const url = (v: unknown) => { const u = clip(v, 300); if (!u) return ""; try { const x = new URL(/^https?:\/\//i.test(u) ? u : "https://" + u); return /^https?:$/.test(x.protocol) && /\./.test(x.hostname) ? x.href : ""; } catch { return ""; } };
export const KINDS: Record<string, string> = {
  school: "School", "old-students": "Old students", preschool: "Pre-school", temple: "Temple", church: "Church", mosque: "Mosque",
  association: "Association", sports: "Sports club", person: "Person from here", business: "Business", website: "Website", news: "Local news", government: "Government office", other: "Other",
};
// The robot: checks a suggestion the moment it arrives, so the team only has to look and press Show.
const PHONE = /(\+?\d[\d\s().-]{7,}\d)/;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const SOCIAL = /(^|\.)(facebook\.com|fb\.com|instagram\.com|youtube\.com|youtu\.be|tiktok\.com|linkedin\.com|x\.com|twitter\.com|whatsapp\.com)$/i;
async function robotCheck(db: DB, villageId: number, k: string, name: string, u: string, note: string): Promise<{ ok: boolean; refuse?: string; text?: string }> {
  const problems: string[] = [], seen: string[] = [];
  if (PHONE.test(name + " " + note) || EMAIL.test(name + " " + note)) return { ok: false, refuse: "Please take out phone numbers and email addresses. We never show them." };
  if (k === "person" && !u) return { ok: false, refuse: "Add the link to your own page." };
  if (u) {
    const same = (await db.sql<Row>`SELECT status FROM village_links WHERE village_id = ${villageId} AND lower(url) = lower(${u}) LIMIT 1`) as Row[];
    if (same.length) return { ok: false, refuse: same[0].status === "shown" ? "This page is already on the village page." : "This page was already sent. The team will look at it." };
    const host = new URL(u).hostname.replace(/^www\.|^m\./, "");
    seen.push(SOCIAL.test(host) ? host.split(".")[0] + " page" : "website " + host);
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(u, { method: "GET", redirect: "follow", signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0 (Raavanaa link check)" } });
      clearTimeout(tm);
      if (r.status >= 400 && r.status !== 429 && r.status !== 403) problems.push(`link answers ${r.status}`); else seen.push("link opens");
      if (/facebook\.com\/(login|checkpoint)/.test(r.url)) seen.push("Facebook asks to sign in, open it yourself");
    } catch { problems.push("link did not answer in 6 s"); }
  } else seen.push("no link");
  if (/tamil|தமிழ்|kovil|hindu|vidyalay|saraswathy|murugan|amman|pillaiyar|ஆலய|கோவில்|பாடசாலை/i.test(name + " " + note + " " + u)) seen.push("looks Tamil");
  else seen.push("check it is a Tamil place or group");
  if (k === "person") seen.push("own page, consent ticked");
  return { ok: !problems.length, text: [...problems, ...seen].join(" · ") };
}
const kind = (v: unknown) => (clip(v, 20) in KINDS ? clip(v, 20) : "other");

async function me(req: Request) {
  const u = await currentUser(req).catch(() => null);
  if (!u || !u.email) return null;
  const meta = u as { user_metadata?: { full_name?: string }; userMetadata?: { full_name?: string } };
  const email = u.email.toLowerCase();
  return { email, name: meta.user_metadata?.full_name || meta.userMetadata?.full_name || email.split("@")[0] };
}

const place = (v: Row) => ({ id: v.id, slug: v.slug, name: v.name, name_ta: v.name_ta, other_names: v.other_names, division: v.division, district: v.district, province: v.province, about: v.about, status: v.status,
  image: v.image || "", image_credit: v.image_credit || "", image_source: v.image_source || "", projects: v.project_slugs || [], profile: v.profile && v.profile.facts ? v.profile : null });
const link = (l: Row) => ({ id: l.id, kind: l.kind, kindName: KINDS[l.kind] || "Other", name: l.name, url: l.url, note: l.note,
  image: l.image || "", image_credit: l.image_credit || "", image_source: l.image_source || "" });
const news = (n: Row) => ({ id: n.id, title: n.title, body: n.body, by: n.reporter_name || "Raavanaa", at: n.approved_at || n.created_at, url: n.url || "", source: n.source || "", image: n.image || "", title_orig: n.title_orig || "", body_orig: n.body_orig || "" });

async function counts(db: DB) {
  const f = (await db.sql<Row>`SELECT village_id, COUNT(*)::int AS n FROM village_follows GROUP BY village_id`) as Row[];
  const n = (await db.sql<Row>`SELECT village_id, COUNT(*)::int AS n FROM village_news WHERE status = 'approved' GROUP BY village_id`) as Row[];
  const l = (await db.sql<Row>`SELECT village_id, COUNT(*)::int AS n FROM village_links WHERE status = 'shown' GROUP BY village_id`) as Row[];
  const m = (rows: Row[]) => Object.fromEntries(rows.map((r) => [r.village_id, r.n]));
  return { followers: m(f), news: m(n), links: m(l) };
}

async function reporterFor(db: DB, email: string, villageId: number) {
  const r = (await db.sql<Row>`SELECT name FROM village_reporters WHERE email = ${email} AND active AND ${villageId} = ANY(village_ids)`) as Row[];
  return r[0] || null;
}

async function teamView(db: DB) {
  const villages = (await db.sql<Row>`SELECT * FROM villages ORDER BY district, division, name`) as Row[];
  const links = (await db.sql<Row>`SELECT * FROM village_links ORDER BY village_id, status, created_at`) as Row[];
  const reporters = (await db.sql<Row>`SELECT * FROM village_reporters ORDER BY created_at`) as Row[];
  const items = (await db.sql<Row>`SELECT * FROM village_news ORDER BY created_at DESC LIMIT 300`) as Row[];
  const c = await counts(db);
  let sites: Row[] = [];
  try { sites = (await db.sql<Row>`SELECT key, link_id, status FROM place_sites`) as Row[]; } catch { /* not there yet */ }
  const siteOf = (id: number) => { const x = sites.find((y) => y.link_id === id); return x ? { key: x.key, status: x.status } : null; };
  return {
    ok: true, kinds: KINDS,
    villages: villages.map((v) => ({ ...place(v), followers: c.followers[v.id] || 0, created_at: v.created_at,
      links: links.filter((l) => l.village_id === v.id).map((l) => ({ ...link(l), status: l.status, added_by: l.added_by, own_page: !!l.own_page, robot: l.robot || "", robot_ok: l.robot_ok, tamil: l.tamil, site: siteOf(l.id) })) })),
    reporters: reporters.map((r) => ({ email: r.email, name: r.name, village_ids: r.village_ids || [], active: r.active, added_by: r.added_by })),
    news: items.map((n) => ({ ...news(n), village_id: n.village_id, status: n.status, reporter_email: n.reporter_email, team_note: n.team_note, created_at: n.created_at })),
  };
}

export default async (req: Request) => {
  const u = new URL(req.url);
  const cors: Record<string, string> = req.headers.get("origin") === RP ? { "Access-Control-Allow-Origin": RP, Vary: "Origin" } : {};
  const json = (body: unknown, status = 200, cache = "no-store") => Response.json(body, { status, headers: { "Cache-Control": cache, ...cors } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "GET", "Access-Control-Allow-Headers": "Content-Type" } });
  const on = /^(draft--|localhost$|127\.0\.0\.1$)/.test(u.hostname) || Netlify.env.get("VILLAGES_ON") === "yes";
  const db = getDatabase();
  const parts = u.pathname.replace(/^\/api\/villages\/?/, "").split("/").filter(Boolean);
  let body: Row = {};
  if (req.method === "POST") { try { body = await req.json(); } catch { return json({ ok: false, error: "Could not read the form." }, 400); } }

  // ----- Team -----
  if (parts[0] === "team") {
    const t = await teamAccess(req);
    if (!t) return json({ ok: false, error: "Team only." }, 403);
    if (req.method === "GET") return json(await teamView(db));
    if (req.method !== "POST") return json({ ok: false, error: "Not allowed" }, 405);
    const a = clip(body.action, 20);
    if (a === "village") {
      const pic = /^\/img\/villages\/[\w.-]{1,80}$/.test(String(body.image || "")) ? String(body.image) : "";
      const slugs = String(body.project_slugs || "").split(/[\s,]+/).filter((x) => /^[a-z0-9-]{1,80}$/.test(x)).slice(0, 30);
      const f = { name: clip(body.name, 80), name_ta: clip(body.name_ta, 80), other_names: clip(body.other_names, 160), division: clip(body.division, 80),
        district: clip(body.district, 40), province: clip(body.province, 40), about: text(body.about, 1200) };
      const status = ["waiting", "listed", "hidden"].includes(body.status) ? body.status : null;
      if (body.id) {
        if (body.name !== undefined && !f.name) return json({ ok: false, error: "Give the village a name." }, 400);
        const id = Number(body.id);
        if (body.name !== undefined) await db.sql`UPDATE villages SET name = ${f.name}, name_ta = ${f.name_ta}, other_names = ${f.other_names}, division = ${f.division}, district = ${f.district}, province = ${f.province}, about = ${f.about}, updated_at = NOW() WHERE id = ${id}`;
        if (body.project_slugs !== undefined) await db.sql`UPDATE villages SET project_slugs = ${slugs}::text[] WHERE id = ${id}`;
        if (body.image !== undefined) await db.sql`UPDATE villages SET image = ${pic}, image_credit = ${clip(body.image_credit, 200)}, image_source = ${url(body.image_source)} WHERE id = ${id}`;
        if (status) await db.sql`UPDATE villages SET status = ${status}, updated_at = NOW() WHERE id = ${id}`;
      } else {
        if (!f.name || !f.district) return json({ ok: false, error: "Give the village name and district." }, 400);
        let s = slugify(f.name);
        for (let i = 2; ((await db.sql<Row>`SELECT 1 FROM villages WHERE slug = ${s}`) as Row[]).length; i++) s = `${slugify(f.name)}-${slugify(f.district)}${i > 2 ? "-" + i : ""}`;
        await db.sql`INSERT INTO villages (slug, name, name_ta, other_names, division, district, province, about, created_by) VALUES (${s}, ${f.name}, ${f.name_ta}, ${f.other_names}, ${f.division}, ${f.district}, ${f.province}, ${f.about}, ${t.email})`;
      }
      return json(await teamView(db));
    }
    if (a === "link") {
      const status = ["suggested", "shown", "hidden", "area"].includes(body.status) ? body.status : "shown";
      if (body.id) {
        const id = Number(body.id);
        if (body.name !== undefined) await db.sql`UPDATE village_links SET kind = ${kind(body.kind)}, name = ${clip(body.name, 120)}, url = ${url(body.url)}, note = ${text(body.note, 300)} WHERE id = ${id}`;
        if (body.status) await db.sql`UPDATE village_links SET status = ${status}, checked_by = ${t.email} WHERE id = ${id}`;
        if (body.image !== undefined) {
          const lp = /^\/img\/villages\/[\w.-]{1,80}$/.test(String(body.image || "")) ? String(body.image) : "";
          await db.sql`UPDATE village_links SET image = ${lp}, image_credit = ${clip(body.image_credit, 200)}, image_source = ${url(body.image_source)} WHERE id = ${id}`;
        }
      } else {
        const name = clip(body.name, 120);
        if (!name || !body.village_id) return json({ ok: false, error: "Give the link a name." }, 400);
        await db.sql`INSERT INTO village_links (village_id, kind, name, url, note, status, added_by, checked_by) VALUES (${Number(body.village_id)}, ${kind(body.kind)}, ${name}, ${url(body.url)}, ${text(body.note, 300)}, ${status}, ${t.email}, ${t.email})`;
      }
      return json(await teamView(db));
    }
    if (a === "reporter") {
      const email = clip(body.email, 120).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: "Give the reporter's sign-in email." }, 400);
      const ids = (Array.isArray(body.village_ids) ? body.village_ids : []).map(Number).filter((n: number) => n > 0).slice(0, 50);
      const active = body.active !== false;
      await db.sql`INSERT INTO village_reporters (email, name, village_ids, active, added_by) VALUES (${email}, ${clip(body.name, 80)}, ${ids}::int[], ${active}, ${t.email})
        ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, village_ids = EXCLUDED.village_ids, active = EXCLUDED.active`;
      return json(await teamView(db));
    }
    if (a === "news") {
      const id = Number(body.id), status = ["received", "approved", "hidden"].includes(body.status) ? body.status : null;
      if (body.title !== undefined) await db.sql`UPDATE village_news SET title = ${clip(body.title, 140)}, body = ${text(body.body, 4000)} WHERE id = ${id}`;
      if (body.team_note !== undefined) await db.sql`UPDATE village_news SET team_note = ${text(body.team_note, 400)} WHERE id = ${id}`;
      if (status === "approved") await db.sql`UPDATE village_news SET status = 'approved', approved_by = ${t.email}, approved_at = COALESCE(approved_at, NOW()) WHERE id = ${id}`;
      else if (status) await db.sql`UPDATE village_news SET status = ${status} WHERE id = ${id}`;
      return json(await teamView(db));
    }
    if (a === "write") {
      const title = clip(body.title, 140);
      if (!title || !body.village_id) return json({ ok: false, error: "Give the news a title." }, 400);
      await db.sql`INSERT INTO village_news (village_id, title, body, reporter_email, reporter_name, status, approved_by, approved_at) VALUES (${Number(body.village_id)}, ${title}, ${text(body.body, 4000)}, ${t.email}, 'Raavanaa', 'approved', ${t.email}, NOW())`;
      return json(await teamView(db));
    }
    return json({ ok: false, error: "Unknown action." }, 400);
  }

  if (!on) return json({ ok: false, error: "Not open yet." }, 404);

  // ----- Signed in: my villages -----
  if (parts[0] === "me" && req.method === "GET") {
    const who = await me(req);
    if (!who) return json({ ok: false, error: "Please sign in." }, 401);
    const following = (await db.sql<Row>`SELECT v.slug, v.name, v.district FROM village_follows f JOIN villages v ON v.id = f.village_id WHERE f.email = ${who.email} AND v.status = 'listed' ORDER BY f.created_at DESC`) as Row[];
    const rep = ((await db.sql<Row>`SELECT village_ids FROM village_reporters WHERE email = ${who.email} AND active`) as Row[])[0];
    const reporting = rep && rep.village_ids?.length ? ((await db.sql<Row>`SELECT slug, name, district FROM villages WHERE id = ANY(${rep.village_ids}::int[]) AND status <> 'hidden'`) as Row[]) : [];
    return json({ ok: true, following, reporting });
  }

  // ----- Public list -----
  if (!parts[0] && req.method === "GET") {
    // The team also sees villages that are not public yet, so they can walk through the pages before pressing List it.
    const team = req.headers.get("cookie") ? await teamAccess(req).catch(() => null) : null;
    const rows = (team ? await db.sql<Row>`SELECT * FROM villages WHERE status <> 'hidden' ORDER BY district, division, name`
      : await db.sql<Row>`SELECT * FROM villages WHERE status = 'listed' ORDER BY district, division, name`) as Row[];
    const c = await counts(db);
    return json({ ok: true, villages: rows.map((v) => ({ ...place(v), followers: c.followers[v.id] || 0, news: c.news[v.id] || 0, links: c.links[v.id] || 0 })) }, 200, team ? "no-store" : "public, max-age=60");
  }

  // ----- One village -----
  const slug = clip(parts[0], 80);
  const v = ((await db.sql<Row>`SELECT * FROM villages WHERE slug = ${slug}`) as Row[])[0];
  if (!v || v.status === "hidden") return json({ ok: false, error: "Village not found." }, 404);
  const who = await me(req);
  const team = v.status !== "listed" || req.method === "POST" ? await teamAccess(req) : null;
  if (v.status !== "listed" && !team) return json({ ok: false, error: "Village not found." }, 404);

  if (!parts[1] && req.method === "GET") {
    const links = ((await db.sql<Row>`SELECT * FROM village_links WHERE village_id = ${v.id} AND status = 'shown' ORDER BY kind, name`) as Row[]).map(link);
    // Place sites (15 Dec 2026): a shown place shows its own logo and colour; its site link only once SURESH approved it.
    try {
      const sites = (await db.sql<Row>`SELECT key, link_id, status, logo, data->>'accent' AS accent FROM place_sites WHERE village_id = ${v.id} AND status <> 'hidden'`) as Row[];
      for (const l of links as Row[]) { const s = sites.find((x) => x.link_id === l.id); if (s) { l.logo = s.logo || ""; l.accent = s.accent || ""; if (s.status === "public") l.site = "/o/" + s.key; } }
    } catch { /* table not there yet */ }
    const items = ((await db.sql<Row>`SELECT * FROM village_news WHERE village_id = ${v.id} AND status = 'approved' ORDER BY COALESCE(approved_at, created_at) DESC LIMIT 50`) as Row[]).map(news);
    const [{ n: followers }] = (await db.sql<Row>`SELECT COUNT(*)::int AS n FROM village_follows WHERE village_id = ${v.id}`) as Row[];
    const following = who ? ((await db.sql<Row>`SELECT 1 FROM village_follows WHERE village_id = ${v.id} AND email = ${who.email}`) as Row[]).length > 0 : false;
    const reporter = who ? !!(await reporterFor(db, who.email, v.id)) : false;
    return json({ ok: true, village: { ...place(v), followers }, links, news: items, kinds: KINDS, me: { signedIn: !!who, following, reporter } });
  }

  if (req.method !== "POST") return json({ ok: false, error: "Not allowed" }, 405);
  if (!who) return json({ ok: false, error: "Please sign in first." }, 401);

  if (parts[1] === "follow") {
    if (body.on === false) await db.sql`DELETE FROM village_follows WHERE village_id = ${v.id} AND email = ${who.email}`;
    else await db.sql`INSERT INTO village_follows (village_id, email) VALUES (${v.id}, ${who.email}) ON CONFLICT DO NOTHING`;
    const [{ n }] = (await db.sql<Row>`SELECT COUNT(*)::int AS n FROM village_follows WHERE village_id = ${v.id}`) as Row[];
    return json({ ok: true, following: body.on !== false, followers: n });
  }
  if (parts[1] === "links") {
    const name = clip(body.name, 120);
    if (!name) return json({ ok: false, error: "What is it called?" }, 400);
    const waiting = (await db.sql<Row>`SELECT COUNT(*)::int AS n FROM village_links WHERE added_by = ${who.email} AND status = 'suggested'`) as Row[];
    if (waiting[0].n >= 20) return json({ ok: false, error: "Thank you. The team is still checking your earlier suggestions." }, 429);
    const k = kind(body.kind), u = url(body.url), note = text(body.note, 300);
    if (k === "person" && body.consent !== true) return json({ ok: false, error: "Please tick that this is your own page and you agree to it being shown." }, 400);
    const bot = await robotCheck(db, v.id, k, name, u, note);
    if (bot.refuse) return json({ ok: false, error: bot.refuse }, 400);
    const own = k === "person";
    await db.sql`INSERT INTO village_links (village_id, kind, name, url, note, status, added_by, own_page, consent_at, robot, robot_ok)
      VALUES (${v.id}, ${k}, ${name}, ${u}, ${note}, 'suggested', ${who.email}, ${own}, ${own ? new Date().toISOString() : null}, ${bot.text || ""}, ${bot.ok})`;
    return json({ ok: true, message: "Thank you. It has been checked and the team will add it to the page." });
  }
  if (parts[1] === "news") {
    const rep = await reporterFor(db, who.email, v.id);
    if (!rep) return json({ ok: false, error: "Only the village's reporters can send news here." }, 403);
    const title = clip(body.title, 140);
    if (!title) return json({ ok: false, error: "Give the news a short title." }, 400);
    await db.sql`INSERT INTO village_news (village_id, title, body, reporter_email, reporter_name) VALUES (${v.id}, ${title}, ${text(body.body, 4000)}, ${who.email}, ${rep.name || who.name})`;
    return json({ ok: true, message: "Sent. The team will read it and put it on the page." });
  }
  return json({ ok: false, error: "Not found" }, 404);
};

export const config: Config = { path: ["/api/villages", "/api/villages/*"] };
