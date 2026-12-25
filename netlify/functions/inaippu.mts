// Raavanaa Community Inaippu (SURESH, 4 Dec 2026): the shared back end for the worldwide Tamil organisations hub.
// Built by Claude; ChatGPT wires the chosen front end to it (shared plan v1 in the private project hub). Tables in
// netlify/database/migrations/20261204120000_inaippu.sql.
//   GET   /api/inaippu/stats                     public: counts by part of the world, country, kind, trust, activity
//   GET   /api/inaippu/directory                 public: ?q&world&country&region&city&kind&trust&activity&page&per
//   GET   /api/inaippu/org/:slug                 public profile + upcoming events + open board posts
//   PATCH /api/inaippu/org/:slug                 manager: { about, website, facebook, name_ta }
//   POST  /api/inaippu/org/:slug/claim          signed in: { name, role } starts a claim (code to the office contact)
//   POST  /api/inaippu/org/:slug/claim/verify   signed in: { code }
//   POST  /api/inaippu/org/:slug/events         manager: add or edit an event { id?, title, about, starts_at, ends_at, place, online_url, kind, remove? }
//   GET   /api/inaippu/events                    public: upcoming events ?world&country&from
//   POST  /api/inaippu/events/:id/rsvp           signed in: { on: true|false }
//   GET   /api/inaippu/board                     public: open needs / offers / partner posts ?type&topic&country
//   POST  /api/inaippu/board                     manager: { org_id, type, title, body, topic, raavanaa_slug } or { id, status }
//   GET   /api/inaippu/rooms                     public: room list with post counts
//   GET   /api/inaippu/rooms/:key                managers of claimed organisations and the team: the posts
//   POST  /api/inaippu/rooms/:key                manager: { org_id, body }
//   POST  /api/inaippu/removals                  anyone, no sign-in: { org_id?, org_name, request, details, contact }
//   GET   /api/inaippu/me                        signed in: organisations I manage and my claims
//   GET   /api/inaippu/team                      team: claims, removals, held rows, recent outreach
//   POST  /api/inaippu/team                      team: { action: "import" | "claim" | "removal" | "org" | "outreach" | "post" | "room", ... }
// Switched off on raavanaa.org until released: public routes answer only on the draft preview / localhost, or when
// the Netlify setting INAIPPU_ON is "yes". Team routes always work.
// Never public: the study notes, office contacts on record, sign-in emails, outreach notes, removal requests.
// Claim codes go to the organisation's office email only when INAIPPU_MAIL_ORGS is "yes"; until then (and always on
// the draft) the code goes to the team, who check the person and approve by hand. No money moves through Inaippu.
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { currentUser } from "../lib/auth.mts";
import { createHash, randomInt } from "node:crypto";
import { teamAccess } from "../lib/team-access.mts";
import { sendMail, teamEmail, escHtml } from "../lib/mail.mts";

type Row = Record<string, any>;
type DB = ReturnType<typeof getDatabase>;
const clip = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max).replace(/[<>]/g, "");
const text = (v: unknown, max: number) => String(v ?? "").replace(/[<>]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "organisation";
const url = (v: unknown) => { const u = clip(v, 300); if (!u) return ""; try { const x = new URL(/^https?:\/\//i.test(u) ? u : "https://" + u); return /^https?:$/.test(x.protocol) && /\./.test(x.hostname) ? x.href : ""; } catch { return ""; } };
const emailOk = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

export const KINDS: Record<string, string> = {
  sangam: "Sangam / association", temple: "Temple", school: "Tamil school", welfare: "Welfare", village: "Home village group",
  women_youth: "Women and youth", sport: "Sport", old: "Old students", media: "Media", biz: "Business", arts: "Arts and culture",
};
export const WORLD: Record<string, string[]> = {
  "Europe": ["UK", "France", "Germany", "Switzerland", "Norway", "Denmark", "Sweden", "Finland", "Netherlands", "Belgium", "Italy", "Austria", "Ireland", "Luxembourg", "Spain", "Portugal", "Poland", "Czech Republic", "Russia"],
  "North America": ["USA", "Canada"],
  "South Asia": ["Sri Lanka", "India", "Bangladesh", "Nepal", "Pakistan", "Maldives"],
  "Southeast and East Asia": ["Malaysia", "Singapore", "Indonesia", "Myanmar", "Thailand", "Vietnam", "Cambodia", "Philippines", "Brunei", "China", "Hong Kong", "Japan", "South Korea", "Taiwan"],
  "Africa and Indian Ocean": ["Réunion", "Mauritius", "Seychelles", "Madagascar", "Mayotte", "South Africa", "Kenya", "Tanzania", "Uganda", "Zambia", "Zimbabwe", "Botswana", "Mozambique", "Nigeria", "Ghana"],
  "Oceania": ["Australia", "New Zealand", "Fiji", "Papua New Guinea", "New Caledonia"],
  "Middle East": ["Qatar", "Kuwait", "Saudi Arabia", "Bahrain", "Oman", "United Arab Emirates", "Lebanon", "Israel"],
  "Caribbean and South America": ["Guadeloupe", "Martinique", "French Guiana", "Guyana", "Trinidad and Tobago", "Suriname", "Jamaica", "Venezuela", "Saint Lucia", "Grenada", "Belize"],
};
export const worldOf = (country: string) => Object.keys(WORLD).find((k) => WORLD[k].includes(country)) || "Other";
const TRUST = ["web", "register", "claimed", "known"];
const ACTIVITY = ["active", "quiet", "closed", "unknown"];
const BOARD = ["need", "offer", "partner"];

async function me(req: Request) {
  const u = await currentUser(req).catch(() => null);
  if (!u || !u.email) return null;
  const meta = u as { user_metadata?: { full_name?: string }; userMetadata?: { full_name?: string } };
  const email = u.email.toLowerCase();
  return { email, name: meta.user_metadata?.full_name || meta.userMetadata?.full_name || email.split("@")[0] };
}

// The public face of a row: never the study notes, contacts on record or managers' emails.
export const pub = (o: Row) => ({
  id: o.id, slug: o.slug, name: o.name, name_ta: o.name_ta, other_names: o.other_names, country: o.country, region: o.region, city: o.city,
  world: o.world, kind: o.kind, kindName: KINDS[o.kind] || "Organisation", website: o.website, facebook: o.facebook, about: o.about,
  activity: o.activity, last_seen: o.last_seen, source: o.source, source_url: o.source_url, trust: o.trust, claimed: !!o.claimed_at,
  // The collaboration line comes from the study's "offer" (a guess about what could help), shown as an opportunity, not a fact.
  opportunity: clip(o.study?.offer, 220),
});

async function orgBySlug(db: DB, slug: string) {
  return ((await db.sql<Row>`SELECT * FROM org_directory WHERE slug = ${slug} LIMIT 1`) as Row[])[0] || null;
}
async function orgById(db: DB, id: string) {
  return ((await db.sql<Row>`SELECT * FROM org_directory WHERE id = ${id} LIMIT 1`) as Row[])[0] || null;
}
const manages = (o: Row | null, email: string) => !!o && (o.managers || []).includes(email);

// ----- Import (team): rows in the research format of raavanaa-archive org-directory/data/orgs.json -----
export function fromResearch(r: Row, held = false) {
  const p: Row = r.p || {};
  const country = clip(r.country, 60);
  const name = clip(r.name, 160);
  const kind = clip(r.kind, 20) in KINDS ? clip(r.kind, 20) : "sangam";
  const activity = ACTIVITY.includes(p.status) ? p.status : "unknown";
  const study: Row = {};
  for (const k of ["does", "members", "events", "last_active", "good", "lacks", "offer", "partners", "guess", "seen", "note", "email", "phone", "instagram", "income", "cur", "fy", "size", "flag"]) if (p[k] !== undefined && p[k] !== "") study[k] = p[k];
  return {
    id: /^[0-9a-f]{10}$/.test(String(r.id)) ? String(r.id) : createHash("md5").update(name.toLowerCase() + "|" + country).digest("hex").slice(0, 10),
    name, country, region: clip(r.region, 80), city: clip(r.city, 80), world: worldOf(country), kind,
    website: url(p.web || r.web), facebook: url(p.facebook), about: clip(p.does, 300), activity, last_seen: clip(p.last_active, 20),
    source: clip(r.src, 200), source_url: url(r.srcurl), trust: r.st === "reg" ? "register" : "web", status: held || p.flag ? "held" : "listed", study,
  };
}
async function upsert(db: DB, x: ReturnType<typeof fromResearch>) {
  const have = await orgById(db, x.id);
  if (have) {
    // Never undo a claim, a "known" mark, a removal or the team's own edits of the public line.
    await db.sql`UPDATE org_directory SET country = ${x.country}, region = ${x.region}, city = ${x.city}, world = ${x.world}, kind = ${x.kind},
      website = CASE WHEN claimed_at IS NULL THEN ${x.website} ELSE website END, facebook = CASE WHEN claimed_at IS NULL THEN ${x.facebook} ELSE facebook END,
      about = CASE WHEN claimed_at IS NULL THEN ${x.about} ELSE about END, activity = ${x.activity}, last_seen = ${x.last_seen},
      source = ${x.source}, source_url = ${x.source_url}, study = ${JSON.stringify(x.study)}::jsonb, studied_at = CURRENT_DATE,
      trust = CASE WHEN trust IN ('claimed', 'known') THEN trust ELSE ${x.trust} END,
      status = CASE WHEN status = 'removed' THEN status ELSE ${x.status} END, updated_at = NOW() WHERE id = ${x.id}`;
    return "updated";
  }
  let s = slugify(x.name);
  for (let i = 2; ((await db.sql<Row>`SELECT 1 FROM org_directory WHERE slug = ${s}`) as Row[]).length; i++) s = `${slugify(x.name)}-${slugify(x.city || x.country)}${i > 2 ? "-" + i : ""}`;
  await db.sql`INSERT INTO org_directory (id, slug, name, country, region, city, world, kind, website, facebook, about, activity, last_seen, source, source_url, trust, status, study, studied_at)
    VALUES (${x.id}, ${s}, ${x.name}, ${x.country}, ${x.region}, ${x.city}, ${x.world}, ${x.kind}, ${x.website}, ${x.facebook}, ${x.about}, ${x.activity}, ${x.last_seen}, ${x.source}, ${x.source_url}, ${x.trust}, ${x.status}, ${JSON.stringify(x.study)}::jsonb, CURRENT_DATE)`;
  return "added";
}

async function teamView(db: DB) {
  const claims = (await db.sql<Row>`SELECT c.*, o.name AS org_name, o.slug, o.country, o.study->>'email' AS office_email FROM org_claims c JOIN org_directory o ON o.id = c.org_id ORDER BY c.status = 'waiting' DESC, c.created_at DESC LIMIT 200`) as Row[];
  const removals = (await db.sql<Row>`SELECT * FROM org_removals ORDER BY status = 'waiting' DESC, created_at DESC LIMIT 200`) as Row[];
  const held = (await db.sql<Row>`SELECT id, slug, name, country, kind, study->>'flag' AS flag, study->>'note' AS note FROM org_directory WHERE status = 'held' ORDER BY country, name`) as Row[];
  const outreach = (await db.sql<Row>`SELECT r.*, o.name AS org_name FROM org_outreach r JOIN org_directory o ON o.id = r.org_id ORDER BY r.created_at DESC LIMIT 200`) as Row[];
  const totals = ((await db.sql<Row>`SELECT status, COUNT(*)::int AS n FROM org_directory GROUP BY status`) as Row[]);
  return { ok: true, totals: Object.fromEntries(totals.map((t) => [t.status, t.n])), claims, removals, held, outreach };
}

export default async (req: Request) => {
  const u = new URL(req.url);
  const json = (body: unknown, status = 200, cache = "no-store") => Response.json(body, { status, headers: { "Cache-Control": cache } });
  const on = /^(draft--|localhost$|127\.0\.0\.1$)/.test(u.hostname) || Netlify.env.get("INAIPPU_ON") === "yes";
  const db = getDatabase();
  const parts = u.pathname.replace(/^\/api\/inaippu\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  let body: Row = {};
  if (req.method === "POST" || req.method === "PATCH") { try { body = await req.json(); } catch { return json({ ok: false, error: "Could not read the form." }, 400); } }

  // ----- Team -----
  if (parts[0] === "team") {
    // Claude loads the research list on the draft itself (SURESH approved 4 Dec 2026): header X-Import-Key =
    // Netlify env INAIPPU_IMPORT_KEY (branch deploys only). Draft host only, import action only; never on raavanaa.org.
    const ik = Netlify.env.get("INAIPPU_IMPORT_KEY") || "";
    const byKey = ik.length >= 24 && /^draft--/.test(u.hostname) && req.method === "POST" && req.headers.get("x-import-key") === ik && body.action === "import";
    const t = byKey ? { email: "claude-import", name: "Claude import", roles: [], admin: false, owner: false } : await teamAccess(req);
    if (!t) return json({ ok: false, error: "Team only." }, 403);
    if (req.method === "GET") return json(await teamView(db));
    if (req.method !== "POST") return json({ ok: false, error: "Not allowed" }, 405);
    const a = clip(body.action, 20);
    if (a === "import") {
      const rows: Row[] = Array.isArray(body.rows) ? body.rows.slice(0, 2000) : [];
      const held: Row[] = Array.isArray(body.held) ? body.held.slice(0, 500) : [];
      const n = { added: 0, updated: 0, skipped: 0 };
      for (const [r, h] of [...rows.map((r) => [r, false] as const), ...held.map((r) => [r, true] as const)]) {
        const x = fromResearch(r, h);
        if (!x.name || !x.country) { n.skipped++; continue; }
        n[(await upsert(db, x)) as "added" | "updated"]++;
      }
      return json({ ok: true, ...n });
    }
    if (a === "claim") {
      const c = ((await db.sql<Row>`SELECT * FROM org_claims WHERE id = ${Number(body.id)}`) as Row[])[0];
      if (!c) return json({ ok: false, error: "No such claim." }, 404);
      if (body.approve) {
        const o = await orgById(db, c.org_id);
        const m = [...new Set([...(o?.managers || []), c.email])];
        if (m.length > 2) return json({ ok: false, error: "This organisation already has two managers. Remove one first." }, 400);
        await db.sql`UPDATE org_directory SET managers = ${m}::text[], claimed_at = COALESCE(claimed_at, NOW()), trust = CASE WHEN trust = 'known' THEN trust ELSE 'claimed' END, updated_at = NOW() WHERE id = ${c.org_id}`;
        await db.sql`UPDATE org_claims SET status = 'approved', decided_by = ${t.email}, decided_at = NOW() WHERE id = ${c.id}`;
      } else await db.sql`UPDATE org_claims SET status = 'refused', decided_by = ${t.email}, decided_at = NOW() WHERE id = ${c.id}`;
      return json(await teamView(db));
    }
    if (a === "removal") {
      const st = ["done", "refused", "waiting"].includes(body.status) ? body.status : "done";
      await db.sql`UPDATE org_removals SET status = ${st}, done_by = ${t.email}, done_at = NOW() WHERE id = ${Number(body.id)}`;
      return json(await teamView(db));
    }
    if (a === "org") {
      const o = await orgById(db, clip(body.id, 10));
      if (!o) return json({ ok: false, error: "No such organisation." }, 404);
      if (["listed", "held", "removed"].includes(body.status)) await db.sql`UPDATE org_directory SET status = ${body.status}, updated_at = NOW() WHERE id = ${o.id}`;
      if (TRUST.includes(body.trust)) await db.sql`UPDATE org_directory SET trust = ${body.trust}, updated_at = NOW() WHERE id = ${o.id}`;
      if (Array.isArray(body.managers)) {
        const m = [...new Set(body.managers.map((e: unknown) => clip(e, 120).toLowerCase()).filter(emailOk))].slice(0, 2) as string[];
        await db.sql`UPDATE org_directory SET managers = ${m}::text[], claimed_at = CASE WHEN ${m.length} > 0 THEN COALESCE(claimed_at, NOW()) ELSE NULL END, updated_at = NOW() WHERE id = ${o.id}`;
      }
      if (body.about !== undefined) await db.sql`UPDATE org_directory SET about = ${clip(body.about, 300)}, updated_at = NOW() WHERE id = ${o.id}`;
      return json({ ok: true });
    }
    if (a === "outreach") {
      const o = await orgById(db, clip(body.org_id, 10));
      if (!o) return json({ ok: false, error: "No such organisation." }, 404);
      const ch = ["email", "facebook", "phone", "in_person", "umbrella", "other"].includes(body.channel) ? body.channel : "other";
      const st = ["not_contacted", "messaged", "replied", "claimed", "said_no", "remove"].includes(body.status) ? body.status : "messaged";
      await db.sql`INSERT INTO org_outreach (org_id, channel, status, note, by_email) VALUES (${o.id}, ${ch}, ${st}, ${text(body.note, 1000)}, ${t.email})`;
      return json(await teamView(db));
    }
    if (a === "post") {
      const table = body.kind === "board" ? "board" : body.kind === "event" ? "event" : "room";
      const id = Number(body.id);
      if (table === "board") await db.sql`UPDATE org_board SET status = 'hidden' WHERE id = ${id}`;
      else if (table === "event") await db.sql`UPDATE org_events SET status = 'hidden' WHERE id = ${id}`;
      else await db.sql`UPDATE org_room_posts SET status = 'hidden' WHERE id = ${id}`;
      return json({ ok: true });
    }
    if (a === "room") {
      const scope = ["service", "country", "project"].includes(body.scope) ? body.scope : "project";
      const title = clip(body.title, 80);
      if (!title) return json({ ok: false, error: "Give the room a name." }, 400);
      const key = `${scope}-${slugify(title)}`;
      const members = (Array.isArray(body.members) ? body.members : []).map((x: unknown) => clip(x, 10)).filter((x: string) => /^[0-9a-f]{10}$/.test(x)).slice(0, 20);
      await db.sql`INSERT INTO org_rooms (key, title, scope, about, members, created_by) VALUES (${key}, ${title}, ${scope}, ${clip(body.about, 300)}, ${members}::text[], ${t.email}) ON CONFLICT (key) DO NOTHING`;
      return json({ ok: true, key });
    }
    return json({ ok: false, error: "Unknown action." }, 400);
  }

  if (!on) return json({ ok: false, error: "Not open yet." }, 404);

  // ----- Correct or remove a listing (no sign-in) -----
  if (parts[0] === "removals" && req.method === "POST") {
    if (clip(body.website_hp, 10)) return json({ ok: true }); // honeypot: bots fill every field
    const name = clip(body.org_name, 160);
    const contact = clip(body.contact, 120).toLowerCase();
    if (!name || !emailOk(contact)) return json({ ok: false, error: "Give the organisation's name and your email, so we can reply." }, 400);
    const req2 = body.request === "remove" ? "remove" : "correct";
    const orgId = /^[0-9a-f]{10}$/.test(String(body.org_id || "")) ? String(body.org_id) : null;
    await db.sql`INSERT INTO org_removals (org_id, org_name, request, details, contact) VALUES (${orgId}, ${name}, ${req2}, ${text(body.details, 1500)}, ${contact})`;
    const tm = teamEmail();
    if (tm) await sendMail(tm, `Inaippu: ${req2 === "remove" ? "remove" : "correct"} "${name}"`, `${name}\n${req2}\n\n${text(body.details, 1500)}\n\nReply to: ${contact}`,
      `<p><b>${escHtml(name)}</b> (${req2})</p><p>${escHtml(text(body.details, 1500))}</p><p>Reply to: ${escHtml(contact)}</p>`, contact).catch(() => false);
    return json({ ok: true, message: "Thank you. The team will reply within a week." });
  }

  // ----- Public reads -----
  if (req.method === "GET" && parts[0] === "stats") {
    const rows = (await db.sql<Row>`SELECT world, country, kind, trust, activity, (claimed_at IS NOT NULL) AS claimed FROM org_directory WHERE status = 'listed'`) as Row[];
    const by = (k: string) => { const m: Record<string, number> = {}; rows.forEach((r) => { m[r[k]] = (m[r[k]] || 0) + 1; }); return m; };
    return json({ ok: true, total: rows.length, countries: Object.keys(by("country")).length, claimed: rows.filter((r) => r.claimed).length,
      world: by("world"), country: by("country"), kind: by("kind"), trust: by("trust"), activity: by("activity"), kinds: KINDS }, 200, "public, max-age=300");
  }
  if (req.method === "GET" && parts[0] === "directory") {
    const q = clip(u.searchParams.get("q"), 80).toLowerCase();
    const f = (k: string) => clip(u.searchParams.get(k), 80);
    const per = Math.min(50, Math.max(1, Number(u.searchParams.get("per")) || 10));
    const page = Math.max(1, Number(u.searchParams.get("page")) || 1);
    const like = `%${q}%`;
    const where = (await db.sql<Row>`SELECT * FROM org_directory WHERE status = 'listed'
      AND (${f("world")} = '' OR world = ${f("world")}) AND (${f("country")} = '' OR country = ${f("country")})
      AND (${f("region")} = '' OR region = ${f("region")}) AND (${f("city")} = '' OR city = ${f("city")})
      AND (${f("kind")} = '' OR kind = ${f("kind")}) AND (${f("trust")} = '' OR trust = ${f("trust")}) AND (${f("activity")} = '' OR activity = ${f("activity")})
      AND (${q} = '' OR lower(name || ' ' || other_names || ' ' || about || ' ' || city || ' ' || country) LIKE ${like})
      ORDER BY (claimed_at IS NOT NULL) DESC, (activity = 'active') DESC, name`) as Row[];
    return json({ ok: true, total: where.length, page, per, rows: where.slice((page - 1) * per, page * per).map(pub) }, 200, "public, max-age=60");
  }
  if (req.method === "GET" && parts[0] === "events") {
    const from = /^\d{4}-\d{2}-\d{2}$/.test(String(u.searchParams.get("from"))) ? String(u.searchParams.get("from")) : new Date().toISOString().slice(0, 10);
    const w = clip(u.searchParams.get("world"), 60), c = clip(u.searchParams.get("country"), 60);
    const ev = (await db.sql<Row>`SELECT e.*, o.name AS org_name, o.slug AS org_slug, o.city, o.country, o.world,
      (SELECT COUNT(*)::int FROM org_event_rsvps r WHERE r.event_id = e.id) AS going
      FROM org_events e JOIN org_directory o ON o.id = e.org_id WHERE e.status = 'shown' AND o.status = 'listed' AND e.starts_at >= ${from}::date
      AND (${w} = '' OR o.world = ${w}) AND (${c} = '' OR o.country = ${c}) ORDER BY e.starts_at LIMIT 200`) as Row[];
    return json({ ok: true, events: ev.map((e) => ({ id: e.id, title: e.title, about: e.about, starts_at: e.starts_at, ends_at: e.ends_at, place: e.place, online_url: e.online_url, kind: e.kind,
      going: e.going, org: { name: e.org_name, slug: e.org_slug, city: e.city, country: e.country } })) });
  }
  if (req.method === "GET" && parts[0] === "board") {
    const ty = BOARD.includes(String(u.searchParams.get("type"))) ? String(u.searchParams.get("type")) : "";
    const tp = clip(u.searchParams.get("topic"), 40), c = clip(u.searchParams.get("country"), 60);
    const b = (await db.sql<Row>`SELECT b.*, o.name AS org_name, o.slug AS org_slug, o.city, o.country FROM org_board b JOIN org_directory o ON o.id = b.org_id
      WHERE b.status = 'open' AND o.status = 'listed' AND (${ty} = '' OR b.type = ${ty}) AND (${tp} = '' OR b.topic = ${tp}) AND (${c} = '' OR o.country = ${c})
      ORDER BY b.created_at DESC LIMIT 200`) as Row[];
    return json({ ok: true, posts: b.map((p) => ({ id: p.id, type: p.type, title: p.title, body: p.body, topic: p.topic, raavanaa_slug: p.raavanaa_slug, at: p.created_at,
      org: { name: p.org_name, slug: p.org_slug, city: p.city, country: p.country } })) });
  }
  if (req.method === "GET" && parts[0] === "rooms" && !parts[1]) {
    const r = (await db.sql<Row>`SELECT r.key, r.title, r.scope, r.about, cardinality(r.members) AS private_members,
      (SELECT COUNT(*)::int FROM org_room_posts p WHERE p.room_id = r.id AND p.status = 'shown') AS posts FROM org_rooms r WHERE r.status = 'open' ORDER BY r.scope, r.title`) as Row[];
    return json({ ok: true, rooms: r });
  }
  if (req.method === "GET" && parts[0] === "org" && parts[1] && !parts[2]) {
    const o = await orgBySlug(db, parts[1]);
    const who = await me(req);
    const t = o && o.status !== "listed" ? await teamAccess(req) : null;
    if (!o || (o.status !== "listed" && !t && !manages(o, who?.email || ""))) return json({ ok: false, error: "Not found." }, 404);
    const ev = (await db.sql<Row>`SELECT e.*, (SELECT COUNT(*)::int FROM org_event_rsvps r WHERE r.event_id = e.id) AS going,
      EXISTS (SELECT 1 FROM org_event_rsvps r WHERE r.event_id = e.id AND r.email = ${who?.email || ""}) AS mine
      FROM org_events e WHERE e.org_id = ${o.id} AND e.status = 'shown' AND e.starts_at >= NOW() - INTERVAL '1 day' ORDER BY e.starts_at LIMIT 50`) as Row[];
    const b = (await db.sql<Row>`SELECT id, type, title, body, topic, raavanaa_slug, created_at FROM org_board WHERE org_id = ${o.id} AND status = 'open' ORDER BY created_at DESC LIMIT 50`) as Row[];
    const similar = (await db.sql<Row>`SELECT * FROM org_directory WHERE status = 'listed' AND id <> ${o.id} AND kind = ${o.kind}
      AND (city = ${o.city} OR region = ${o.region} OR country = ${o.country}) ORDER BY (city = ${o.city}) DESC, (region = ${o.region}) DESC, (activity = 'active') DESC, name LIMIT 6`) as Row[];
    return json({ ok: true, org: pub(o), manager: manages(o, who?.email || ""), signedIn: !!who,
      events: ev.map((e) => ({ id: e.id, title: e.title, about: e.about, starts_at: e.starts_at, ends_at: e.ends_at, place: e.place, online_url: e.online_url, kind: e.kind, going: e.going, mine: e.mine })),
      board: b, similar: similar.map(pub) });
  }

  // ----- Signed in -----
  const who = await me(req);
  if (!who) return json({ ok: false, error: "Please sign in first." }, 401);

  if (req.method === "GET" && parts[0] === "me") {
    const mine = (await db.sql<Row>`SELECT * FROM org_directory WHERE ${who.email} = ANY(managers) ORDER BY name`) as Row[];
    const claims = (await db.sql<Row>`SELECT c.id, c.status, c.method, c.created_at, o.name, o.slug FROM org_claims c JOIN org_directory o ON o.id = c.org_id WHERE c.email = ${who.email} ORDER BY c.created_at DESC`) as Row[];
    return json({ ok: true, me: who, manages: mine.map(pub), claims });
  }

  if (parts[0] === "events" && parts[1] && parts[2] === "rsvp" && req.method === "POST") {
    const id = Number(parts[1]);
    const e = ((await db.sql<Row>`SELECT id FROM org_events WHERE id = ${id} AND status = 'shown'`) as Row[])[0];
    if (!e) return json({ ok: false, error: "No such event." }, 404);
    if (body.on === false) await db.sql`DELETE FROM org_event_rsvps WHERE event_id = ${id} AND email = ${who.email}`;
    else await db.sql`INSERT INTO org_event_rsvps (event_id, email) VALUES (${id}, ${who.email}) ON CONFLICT DO NOTHING`;
    const n = ((await db.sql<Row>`SELECT COUNT(*)::int AS n FROM org_event_rsvps WHERE event_id = ${id}`) as Row[])[0].n;
    return json({ ok: true, going: n, mine: body.on !== false });
  }

  if (parts[0] === "org" && parts[1]) {
    const o = await orgBySlug(db, parts[1]);
    if (!o || o.status === "removed") return json({ ok: false, error: "Not found." }, 404);

    if (parts[2] === "claim" && !parts[3] && req.method === "POST") {
      if (manages(o, who.email)) return json({ ok: true, message: "You already manage this page." });
      if ((o.managers || []).length >= 2) return json({ ok: false, error: "This page already has two managers. Ask one of them to add you, or write to the team." }, 400);
      const open = ((await db.sql<Row>`SELECT COUNT(*)::int AS n FROM org_claims WHERE email = ${who.email} AND status = 'waiting'`) as Row[])[0].n;
      if (open >= 3) return json({ ok: false, error: "You have three claims waiting already. The team will be in touch." }, 429);
      const code = String(randomInt(100000, 1000000));
      const office = String(o.study?.email || "").toLowerCase();
      const toOrg = Netlify.env.get("INAIPPU_MAIL_ORGS") === "yes" && emailOk(office);
      await db.sql`INSERT INTO org_claims (org_id, email, name, role, method, code_hash) VALUES (${o.id}, ${who.email}, ${clip(body.name || who.name, 80)}, ${clip(body.role, 60)}, ${toOrg ? "office_email" : "team"}, ${hash(o.id + ":" + code)})`;
      const subject = `Your Raavanaa Inaippu code for ${o.name}`;
      const msg = `Someone (${who.name}, ${who.email}) asked to manage the free page of ${o.name} on Raavanaa Inaippu.\n\nIf that is right, give them this code: ${code}\n\nIf not, ignore this email. Nothing changes without the code.`;
      if (toOrg) await sendMail(office, subject, msg, `<p>${escHtml(msg).replace(/\n/g, "<br>")}</p>`).catch(() => false);
      else { const tm = teamEmail(); if (tm) await sendMail(tm, `Inaippu claim waiting: ${o.name}`, `${msg}\n\n(Team copy: office contacts are not emailed yet. Check the person, then give the code or approve in the portal.)`, `<p>${escHtml(msg).replace(/\n/g, "<br>")}</p>`).catch(() => false); }
      return json({ ok: true, method: toOrg ? "office_email" : "team",
        message: toOrg ? "We sent a 6-digit code to the organisation's office email on record. Ask whoever reads it, then enter the code here." : "Thank you. The Raavanaa team will check with the organisation and confirm you, usually within a few days." });
    }
    if (parts[2] === "claim" && parts[3] === "verify" && req.method === "POST") {
      const c = ((await db.sql<Row>`SELECT * FROM org_claims WHERE org_id = ${o.id} AND email = ${who.email} AND status = 'waiting' ORDER BY created_at DESC LIMIT 1`) as Row[])[0];
      if (!c) return json({ ok: false, error: "No claim waiting for you on this page." }, 404);
      if (c.tries >= 5) return json({ ok: false, error: "Too many tries. The team will check by hand." }, 429);
      if (hash(o.id + ":" + clip(body.code, 10)) !== c.code_hash) { await db.sql`UPDATE org_claims SET tries = tries + 1 WHERE id = ${c.id}`; return json({ ok: false, error: "That code does not match." }, 400); }
      const m = [...new Set([...(o.managers || []), who.email])];
      if (m.length > 2) return json({ ok: false, error: "This page already has two managers." }, 400);
      await db.sql`UPDATE org_directory SET managers = ${m}::text[], claimed_at = COALESCE(claimed_at, NOW()), trust = CASE WHEN trust = 'known' THEN trust ELSE 'claimed' END, updated_at = NOW() WHERE id = ${o.id}`;
      await db.sql`UPDATE org_claims SET status = 'approved', decided_by = 'code', decided_at = NOW() WHERE id = ${c.id}`;
      return json({ ok: true, message: "Done. You now manage this page." });
    }

    if (!manages(o, who.email)) return json({ ok: false, error: "Only the people who manage this page can do that." }, 403);
    if (!parts[2] && req.method === "PATCH") {
      await db.sql`UPDATE org_directory SET about = ${clip(body.about ?? o.about, 300)}, website = ${body.website !== undefined ? url(body.website) : o.website},
        facebook = ${body.facebook !== undefined ? url(body.facebook) : o.facebook}, name_ta = ${clip(body.name_ta ?? o.name_ta, 120)}, updated_at = NOW() WHERE id = ${o.id}`;
      if (Array.isArray(body.managers)) {
        const m = [...new Set([who.email, ...body.managers.map((e: unknown) => clip(e, 120).toLowerCase()).filter(emailOk)])].slice(0, 2) as string[];
        await db.sql`UPDATE org_directory SET managers = ${m}::text[] WHERE id = ${o.id}`;
      }
      return json({ ok: true, org: pub((await orgById(db, o.id))!) });
    }
    if (parts[2] === "events" && req.method === "POST") {
      if (body.remove && body.id) { await db.sql`UPDATE org_events SET status = 'hidden' WHERE id = ${Number(body.id)} AND org_id = ${o.id}`; return json({ ok: true }); }
      const title = clip(body.title, 120);
      const starts = new Date(String(body.starts_at || ""));
      if (!title || isNaN(starts.getTime())) return json({ ok: false, error: "Give the event a name and a date." }, 400);
      const ends = body.ends_at ? new Date(String(body.ends_at)) : null;
      const e = { about: text(body.about, 1500), place: clip(body.place, 160), online: url(body.online_url), kind: clip(body.kind, 30) || "event", ends: ends && !isNaN(ends.getTime()) ? ends.toISOString() : null };
      if (body.id) await db.sql`UPDATE org_events SET title = ${title}, about = ${e.about}, starts_at = ${starts.toISOString()}, ends_at = ${e.ends}, place = ${e.place}, online_url = ${e.online}, kind = ${e.kind} WHERE id = ${Number(body.id)} AND org_id = ${o.id}`;
      else await db.sql`INSERT INTO org_events (org_id, title, about, starts_at, ends_at, place, online_url, kind, added_by) VALUES (${o.id}, ${title}, ${e.about}, ${starts.toISOString()}, ${e.ends}, ${e.place}, ${e.online}, ${e.kind}, ${who.email})`;
      return json({ ok: true });
    }
    return json({ ok: false, error: "Not allowed" }, 405);
  }

  if (parts[0] === "board" && req.method === "POST") {
    if (body.id) {
      const p = ((await db.sql<Row>`SELECT b.*, o.managers FROM org_board b JOIN org_directory o ON o.id = b.org_id WHERE b.id = ${Number(body.id)}`) as Row[])[0];
      if (!p || !(p.managers || []).includes(who.email)) return json({ ok: false, error: "Only the organisation that posted this can change it." }, 403);
      await db.sql`UPDATE org_board SET status = ${body.status === "open" ? "open" : "closed"} WHERE id = ${p.id}`;
      return json({ ok: true });
    }
    const o = await orgById(db, clip(body.org_id, 10));
    if (!manages(o, who.email) || o!.status !== "listed") return json({ ok: false, error: "Post from an organisation page you manage." }, 403);
    const ty = BOARD.includes(body.type) ? body.type : "";
    const title = clip(body.title, 140);
    if (!ty || !title) return json({ ok: false, error: "Choose need, offer or partner, and give it a title." }, 400);
    await db.sql`INSERT INTO org_board (org_id, type, title, body, topic, raavanaa_slug, added_by) VALUES (${o!.id}, ${ty}, ${title}, ${text(body.body, 1500)}, ${clip(body.topic, 40)}, ${clip(body.raavanaa_slug, 80)}, ${who.email})`;
    return json({ ok: true });
  }

  if (parts[0] === "rooms" && parts[1]) {
    const room = ((await db.sql<Row>`SELECT * FROM org_rooms WHERE key = ${parts[1]} AND status = 'open'`) as Row[])[0];
    if (!room) return json({ ok: false, error: "No such room." }, 404);
    const mineOrgs = (await db.sql<Row>`SELECT id, name FROM org_directory WHERE ${who.email} = ANY(managers) AND status = 'listed'`) as Row[];
    const allowed = mineOrgs.filter((m) => !(room.members || []).length || room.members.includes(m.id));
    const t = allowed.length ? null : await teamAccess(req);
    if (!allowed.length && !t) return json({ ok: false, error: "Rooms are for organisations that have claimed their page." }, 403);
    if (req.method === "GET") {
      const posts = (await db.sql<Row>`SELECT p.id, p.body, p.created_at, o.name AS org_name, o.slug AS org_slug FROM org_room_posts p JOIN org_directory o ON o.id = p.org_id
        WHERE p.room_id = ${room.id} AND p.status = 'shown' ORDER BY p.created_at DESC LIMIT 100`) as Row[];
      return json({ ok: true, room: { key: room.key, title: room.title, about: room.about, scope: room.scope }, posts: posts.reverse(), postAs: allowed });
    }
    if (req.method === "POST") {
      const as = allowed.find((m) => m.id === clip(body.org_id, 10)) || allowed[0];
      if (!as) return json({ ok: false, error: "Post as an organisation you manage." }, 403);
      const b = text(body.body, 2000);
      if (!b) return json({ ok: false, error: "Write something first." }, 400);
      const recent = ((await db.sql<Row>`SELECT COUNT(*)::int AS n FROM org_room_posts WHERE author = ${who.email} AND created_at > NOW() - INTERVAL '1 minute'`) as Row[])[0].n;
      if (recent >= 5) return json({ ok: false, error: "Slow down a little, please." }, 429);
      await db.sql`INSERT INTO org_room_posts (room_id, org_id, author, body) VALUES (${room.id}, ${as.id}, ${who.email}, ${b})`;
      return json({ ok: true });
    }
  }
  return json({ ok: false, error: "Not found." }, 404);
};

export const config: Config = { path: ["/api/inaippu", "/api/inaippu/*"] };
