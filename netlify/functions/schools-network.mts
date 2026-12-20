// Schools network (SURESH 20 Dec 2026, plan https://claude.ai/artifact/PHxYTjaaLArNbosRBKF6pR): every Tamil school,
// starting in Kandy, gets a free page (/schools/<key>) and a direct line to Raavanaa; the team runs the network here.
//   GET   /api/schools/:key                 public: staff who agreed to show their name (name + role only) and shown posts
//   POST  /api/schools/:key/register        public: principal / teacher registers {name, role, teaches, phone, email, show_name}
//   POST  /api/schools/:key/message         public: "Talk to Raavanaa" {name, reach, about, message}
//   POST  /api/schools/:key/follow          public: an old student follows the school {name, batch, country, reach, show_name}
//   GET   /api/schools/team                 team: every school with its staff, messages, posts and counts
//   POST  /api/schools/team                 team: { action: "school" | "person" | "message" | "post" | "need" | "follower", ... }
//   GET   /api/schools/team/log?school=ID   team: the change log of one school
// Rules: staff phones, emails and messages are never public. Every editable save sends the version it was read at and is
// refused (409) if someone changed the row since (hub rule 7). Every change is written to school_log; nothing is deleted
// (people are "removed", posts "hidden"). Public sends also go to Netlify Forms from the page, so the team gets an email.
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { teamAccess } from "../lib/team-access.mts";

type Row = Record<string, any>;
type DB = ReturnType<typeof getDatabase>;
export const clip = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max).replace(/[<>]/g, "");
export const text = (v: unknown, max: number) => String(v ?? "").replace(/[<>]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
const json = (body: unknown, status = 200, cache = "no-store") => Response.json(body, { status, headers: { "Cache-Control": cache } });
const bad = (error: string, status = 400) => json({ error }, status);
const KEY = /^[a-z0-9-]{2,60}$/;
export const ROLES = ["Principal", "Deputy principal", "Teacher", "Other staff"];
export const STATUSES = ["prospect", "contacted", "agreed", "live", "paused"];
const PERSON = ["new", "approved", "private", "removed"];
const KINDS = ["news", "event", "competition"];
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
const dateOr = (v: unknown) => { const s = clip(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) ? s : null; };
const link = (v: unknown) => { const s = clip(v, 300); return !s ? "" : s.startsWith("/") ? s.replace(/^\/\//, "/") : /^https:\/\/[\w.-]+\.\w+/.test(s) ? s : ""; };
const phoneOk = (s: string) => (s.match(/\d/g) || []).length >= 7;
const emailOk = (s: string) => !s || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

async function log(db: DB, schoolId: number | null, actor: string, action: string, detail: Row) {
  await db.sql`INSERT INTO school_log (school_id, actor, action, detail) VALUES (${schoolId}, ${actor}, ${action}, ${JSON.stringify(detail)}::jsonb)`;
}
const schoolBy = async (db: DB, key: string) => ((await db.sql<Row>`SELECT * FROM schools WHERE key = ${key} LIMIT 1`) as Row[])[0];
// What the public may see of a person: name and role only, and only once approved and they agreed.
const publicPerson = (p: Row) => ({ name: p.name, role: p.role, teaches: p.teaches || "", champion: !!p.champion });

// ---------- public ----------
async function publicSchool(db: DB, s: Row) {
  const people = (await db.sql<Row>`SELECT name, role, teaches, champion FROM school_people
    WHERE school_id = ${s.id} AND status = 'approved' AND show_name ORDER BY (role = 'Principal') DESC, (role = 'Deputy principal') DESC, name`) as Row[];
  const posts = (await db.sql<Row>`SELECT id, kind, title, body, event_date, link, created_at FROM school_posts
    WHERE school_id = ${s.id} AND status = 'shown' ORDER BY COALESCE(event_date, created_at::date) DESC, id DESC LIMIT 60`) as Row[];
  const needs = (await db.sql<Row>`SELECT id, title, title_ta, details, cost_lkr, status, project_slug FROM school_needs
    WHERE school_id = ${s.id} AND status <> 'hidden' ORDER BY (status = 'open') DESC, (status = 'promised') DESC, id DESC LIMIT 40`) as Row[];
  const fol = (await db.sql<Row>`SELECT name, batch, country, show_name FROM school_followers WHERE school_id = ${s.id} AND status = 'approved' ORDER BY batch, name`) as Row[];
  return {
    key: s.key, name: s.name, status: s.status,
    needs: needs.map((n) => ({ id: n.id, title: n.title, title_ta: n.title_ta, details: n.details, cost_lkr: n.cost_lkr, status: n.status, project: n.project_slug })),
    old_students: { count: fol.length, shown: fol.filter((f) => f.show_name).map((f) => ({ name: f.name, batch: f.batch, country: f.country })) },
    staff: people.map(publicPerson),
    posts: posts.map((p) => ({ id: p.id, kind: p.kind, title: p.title, body: p.body, date: p.event_date ? new Date(p.event_date).toISOString().slice(0, 10) : new Date(p.created_at).toISOString().slice(0, 10), link: p.link })),
  };
}

export async function register(db: DB, s: Row, b: Row) {
  if (clip(b["bot-field"], 10)) return { ok: true }; // a robot: say thanks, save nothing
  const name = clip(b.name, 80), role = ROLES.includes(clip(b.role, 30)) ? clip(b.role, 30) : "";
  const phone = clip(b.phone, 30), email = clip(b.email, 120).toLowerCase();
  if (name.length < 2) return { error: "Please write your name." };
  if (!role) return { error: "Please choose your role." };
  if (!phoneOk(phone)) return { error: "Please write your WhatsApp number." };
  if (!emailOk(email)) return { error: "That email does not look right." };
  // The same person sending twice (a double tap, a slow phone) updates the first entry instead of adding another.
  const same = (await db.sql<Row>`SELECT id FROM school_people WHERE school_id = ${s.id} AND status <> 'removed'
    AND regexp_replace(phone, '\\D', '', 'g') = ${phone.replace(/\D/g, "")} LIMIT 1`) as Row[];
  const show = b.show_name === true || b.show_name === "yes" || b.show_name === "on";
  if (same.length) {
    await db.sql`UPDATE school_people SET name = ${name}, role = ${role}, teaches = ${clip(b.teaches, 80)}, email = ${email}, show_name = ${show},
      version = version + 1, updated_at = NOW() WHERE id = ${same[0].id}`;
    await log(db, s.id, name, "person.resent", { id: same[0].id, role });
    return { ok: true, again: true };
  }
  const [row] = (await db.sql<Row>`INSERT INTO school_people (school_id, name, role, teaches, phone, email, show_name, source)
    VALUES (${s.id}, ${name}, ${role}, ${clip(b.teaches, 80)}, ${phone}, ${email}, ${show}, 'form') RETURNING id`) as Row[];
  await log(db, s.id, name, "person.registered", { id: row.id, role });
  return { ok: true };
}

export async function message(db: DB, s: Row, b: Row) {
  if (clip(b["bot-field"], 10)) return { ok: true };
  const name = clip(b.name, 80), reach = clip(b.reach, 120), msg = text(b.message, 3000);
  if (name.length < 2) return { error: "Please write your name." };
  if (!reach) return { error: "Please write a WhatsApp number or email, so we can reply." };
  if (msg.length < 2) return { error: "Please write your message." };
  const [row] = (await db.sql<Row>`INSERT INTO school_messages (school_id, name, reach, about, message)
    VALUES (${s.id}, ${name}, ${reach}, ${clip(b.about, 60)}, ${msg}) RETURNING id`) as Row[];
  await log(db, s.id, name, "message.received", { id: row.id, about: clip(b.about, 60) });
  return { ok: true };
}

export async function follow(db: DB, s: Row, b: Row) {
  if (clip(b["bot-field"], 10)) return { ok: true };
  const name = clip(b.name, 80), reach = clip(b.reach, 120);
  if (name.length < 2) return { error: "Please write your name." };
  if (!reach) return { error: "Please write a WhatsApp number or email, so we can reply." };
  const show = b.show_name === true || b.show_name === "yes" || b.show_name === "on";
  const same = (await db.sql<Row>`SELECT id FROM school_followers WHERE school_id = ${s.id} AND status <> 'removed' AND lower(reach) = lower(${reach}) LIMIT 1`) as Row[];
  if (same.length) {
    await db.sql`UPDATE school_followers SET name = ${name}, batch = ${clip(b.batch, 40)}, country = ${clip(b.country, 60)}, show_name = ${show}, version = version + 1, updated_at = NOW() WHERE id = ${same[0].id}`;
    return { ok: true, again: true };
  }
  const [row] = (await db.sql<Row>`INSERT INTO school_followers (school_id, name, batch, country, reach, show_name)
    VALUES (${s.id}, ${name}, ${clip(b.batch, 40)}, ${clip(b.country, 60)}, ${reach}, ${show}) RETURNING id`) as Row[];
  await log(db, s.id, name, "follower.joined", { id: row.id });
  return { ok: true };
}

// ---------- team ----------
export async function teamData(db: DB) {
  const schools = (await db.sql<Row>`SELECT * FROM schools ORDER BY (status = 'live') DESC, (status = 'agreed') DESC, (status = 'contacted') DESC, zone, division, name`) as Row[];
  const people = (await db.sql<Row>`SELECT * FROM school_people WHERE status <> 'removed' ORDER BY created_at DESC`) as Row[];
  const messages = (await db.sql<Row>`SELECT * FROM school_messages ORDER BY (status = 'new') DESC, created_at DESC LIMIT 500`) as Row[];
  const posts = (await db.sql<Row>`SELECT * FROM school_posts WHERE status <> 'hidden' ORDER BY COALESCE(event_date, created_at::date) DESC LIMIT 500`) as Row[];
  const needs = (await db.sql<Row>`SELECT * FROM school_needs WHERE status <> 'hidden' ORDER BY id DESC LIMIT 500`) as Row[];
  const followers = (await db.sql<Row>`SELECT * FROM school_followers WHERE status <> 'removed' ORDER BY created_at DESC LIMIT 2000`) as Row[];
  const count = (k: string) => schools.filter((s) => s.status === k).length;
  return {
    schools, people, messages, posts, needs, followers,
    totals: {
      schools: schools.length, ...Object.fromEntries(STATUSES.map((k) => [k, count(k)])),
      staff: people.filter((p) => p.status === "approved").length, waiting_people: people.filter((p) => p.status === "new").length,
      new_messages: messages.filter((m) => m.status === "new").length, waiting_followers: followers.filter((f) => f.status === "new").length,
      old_students: followers.filter((f) => f.status === "approved").length, open_needs: needs.filter((n) => n.status === "open").length, pupils_live: schools.filter((s) => s.status === "live").reduce((a, s) => a + (s.pupils || 0), 0),
    },
  };
}

class Conflict extends Error {}
// Update one row only if it is still at the version the screen showed; otherwise nothing is written.
const stale = (rows: unknown) => { if (!(rows as Row[]).length) throw new Conflict("Someone else changed this a moment ago. The screen has been refreshed: check it and try again."); return (rows as Row[])[0]; };

export async function teamAction(db: DB, who: { email: string; admin: boolean }, b: Row) {
  const actor = who.email, v = Number(b.version) || 0, id = Number(b.id) || 0;
  switch (b.action) {
    case "school": {
      if (!id) { // add a school to the network
        const name = clip(b.name, 120); if (name.length < 3) return { error: "Write the school's name." };
        const key = KEY.test(clip(b.key, 60)) ? clip(b.key, 60) : slugify(name);
        if (!KEY.test(key)) return { error: "Could not make a page address from that name." };
        if (await schoolBy(db, key)) return { error: `A school with the address ${key} is already in the list.` };
        const [s] = (await db.sql<Row>`INSERT INTO schools (key, name, name_ta, place, district, zone, division, pupils, community, organiser, notes)
          VALUES (${key}, ${name}, ${clip(b.name_ta, 120)}, ${clip(b.place, 80)}, ${clip(b.district, 60)}, ${clip(b.zone, 60)}, ${clip(b.division, 60)},
          ${Number(b.pupils) > 0 ? Math.round(Number(b.pupils)) : null}, ${b.community === "T" ? "T" : "?"}, ${clip(b.organiser, 80)}, ${text(b.notes, 2000)}) RETURNING *`) as Row[];
        await log(db, s.id, actor, "school.added", { key, name });
        return { ok: true };
      }
      const [old] = (await db.sql<Row>`SELECT * FROM schools WHERE id = ${id}`) as Row[];
      if (!old) return { error: "That school is not in the list." };
      const next = {
        status: STATUSES.includes(b.status) ? b.status : old.status,
        organiser: b.organiser !== undefined ? clip(b.organiser, 80) : old.organiser,
        champion: b.champion !== undefined ? clip(b.champion, 80) : old.champion,
        notes: b.notes !== undefined ? text(b.notes, 2000) : old.notes,
        confirmed: b.confirmed !== undefined ? !!b.confirmed : old.confirmed,
        name_ta: b.name_ta !== undefined ? clip(b.name_ta, 120) : old.name_ta,
      };
      if (next.status === "live" && !old.has_page && b.status !== old.status) return { error: "Its page is not made yet. Send the school's photos and facts to Claude to make the page, then mark it live." };
      stale(await db.sql<Row>`UPDATE schools SET status = ${next.status}, organiser = ${next.organiser}, champion = ${next.champion}, notes = ${next.notes},
        confirmed = ${next.confirmed}, name_ta = ${next.name_ta},
        contacted_at = CASE WHEN ${next.status} <> 'prospect' AND contacted_at IS NULL THEN NOW() ELSE contacted_at END,
        live_at = CASE WHEN ${next.status} = 'live' AND live_at IS NULL THEN NOW() ELSE live_at END,
        version = version + 1, updated_at = NOW() WHERE id = ${id} AND version = ${v} RETURNING id`);
      const changed = Object.fromEntries(Object.entries(next).filter(([k, val]) => old[k] !== val).map(([k, val]) => [k, { from: old[k], to: val }]));
      await log(db, id, actor, "school.changed", changed);
      return { ok: true };
    }
    case "person": {
      if (!id) { // the team adds a staff member (e.g. from a phone call)
        const sid = Number(b.school_id) || 0; const [s] = (await db.sql<Row>`SELECT * FROM schools WHERE id = ${sid}`) as Row[];
        if (!s) return { error: "Choose the school." };
        const r = await register(db, s, { ...b, show_name: b.show_name ?? true });
        if (r.error) return r;
        await db.sql`UPDATE school_people SET source = 'team' WHERE school_id = ${sid} AND regexp_replace(phone, '\\D', '', 'g') = ${clip(b.phone, 30).replace(/\D/g, "")}`;
        return { ok: true };
      }
      const [old] = (await db.sql<Row>`SELECT * FROM school_people WHERE id = ${id}`) as Row[];
      if (!old) return { error: "That person is not in the list." };
      const status = PERSON.includes(b.status) ? b.status : old.status;
      const champion = b.champion !== undefined ? !!b.champion : old.champion;
      const role = ROLES.includes(b.role) ? b.role : old.role, name = b.name !== undefined ? clip(b.name, 80) || old.name : old.name;
      stale(await db.sql<Row>`UPDATE school_people SET status = ${status}, champion = ${champion}, role = ${role}, name = ${name},
        approved_by = CASE WHEN ${status} = 'approved' THEN ${actor} ELSE approved_by END, version = version + 1, updated_at = NOW()
        WHERE id = ${id} AND version = ${v} RETURNING id`);
      if (champion && !old.champion) await db.sql`UPDATE schools SET champion = ${name}, version = version + 1, updated_at = NOW() WHERE id = ${old.school_id}`;
      await log(db, old.school_id, actor, "person.changed", { id, name, status: { from: old.status, to: status }, champion, role });
      return { ok: true };
    }
    case "message": {
      const [old] = (await db.sql<Row>`SELECT * FROM school_messages WHERE id = ${id}`) as Row[];
      if (!old) return { error: "That message is not in the list." };
      const status = ["new", "replied", "closed"].includes(b.status) ? b.status : old.status;
      stale(await db.sql<Row>`UPDATE school_messages SET status = ${status}, reply_note = ${b.reply_note !== undefined ? text(b.reply_note, 1000) : old.reply_note},
        handled_by = ${actor}, version = version + 1, updated_at = NOW() WHERE id = ${id} AND version = ${v} RETURNING id`);
      await log(db, old.school_id, actor, "message.changed", { id, status: { from: old.status, to: status } });
      return { ok: true };
    }
    case "post": {
      const kind = KINDS.includes(b.kind) ? b.kind : "news";
      const title = clip(b.title, 140), body = text(b.body, 3000), date = dateOr(b.event_date), href = link(b.link);
      if (!id) {
        const sid = Number(b.school_id) || 0; const [s] = (await db.sql<Row>`SELECT id FROM schools WHERE id = ${sid}`) as Row[];
        if (!s) return { error: "Choose the school." };
        if (title.length < 3) return { error: "Write a title." };
        if (kind !== "news" && !date) return { error: "Events and competitions need a date." };
        const [p] = (await db.sql<Row>`INSERT INTO school_posts (school_id, kind, title, body, event_date, link, status, created_by)
          VALUES (${sid}, ${kind}, ${title}, ${body}, ${date}, ${href}, ${b.status === "draft" ? "draft" : "shown"}, ${actor}) RETURNING id`) as Row[];
        await log(db, sid, actor, "post.added", { id: p.id, kind, title });
        return { ok: true };
      }
      const [old] = (await db.sql<Row>`SELECT * FROM school_posts WHERE id = ${id}`) as Row[];
      if (!old) return { error: "That post is not in the list." };
      const status = ["draft", "shown", "hidden"].includes(b.status) ? b.status : old.status;
      stale(await db.sql<Row>`UPDATE school_posts SET status = ${status}, kind = ${b.kind ? kind : old.kind}, title = ${b.title !== undefined ? title || old.title : old.title},
        body = ${b.body !== undefined ? body : old.body}, event_date = ${b.event_date !== undefined ? date : old.event_date ? new Date(old.event_date).toISOString().slice(0, 10) : null}, link = ${b.link !== undefined ? href : old.link},
        version = version + 1, updated_at = NOW() WHERE id = ${id} AND version = ${v} RETURNING id`);
      await log(db, old.school_id, actor, "post.changed", { id, status: { from: old.status, to: status } });
      return { ok: true };
    }
    case "need": {
      const title = clip(b.title, 140), cost = Number(String(b.cost_lkr ?? "").replace(/[^\d]/g, "")) || null, slug = KEY.test(clip(b.project_slug, 60)) ? clip(b.project_slug, 60) : "";
      if (!id) {
        const sid = Number(b.school_id) || 0; const [s] = (await db.sql<Row>`SELECT id FROM schools WHERE id = ${sid}`) as Row[];
        if (!s) return { error: "Choose the school." };
        if (title.length < 3) return { error: "Write what the school needs." };
        const [n] = (await db.sql<Row>`INSERT INTO school_needs (school_id, title, title_ta, details, cost_lkr, project_slug, created_by)
          VALUES (${sid}, ${title}, ${clip(b.title_ta, 140)}, ${text(b.details, 1000)}, ${cost}, ${slug}, ${actor}) RETURNING id`) as Row[];
        await log(db, sid, actor, "need.added", { id: n.id, title });
        return { ok: true };
      }
      const [old] = (await db.sql<Row>`SELECT * FROM school_needs WHERE id = ${id}`) as Row[];
      if (!old) return { error: "That need is not in the list." };
      const status = ["open", "promised", "done", "hidden"].includes(b.status) ? b.status : old.status;
      stale(await db.sql<Row>`UPDATE school_needs SET status = ${status}, project_slug = ${b.project_slug !== undefined ? slug : old.project_slug},
        version = version + 1, updated_at = NOW() WHERE id = ${id} AND version = ${v} RETURNING id`);
      await log(db, old.school_id, actor, "need.changed", { id, status: { from: old.status, to: status } });
      return { ok: true };
    }
    case "follower": {
      const [old] = (await db.sql<Row>`SELECT * FROM school_followers WHERE id = ${id}`) as Row[];
      if (!old) return { error: "That person is not in the list." };
      const status = ["new", "approved", "removed"].includes(b.status) ? b.status : old.status;
      stale(await db.sql<Row>`UPDATE school_followers SET status = ${status}, version = version + 1, updated_at = NOW() WHERE id = ${id} AND version = ${v} RETURNING id`);
      await log(db, old.school_id, actor, "follower.changed", { id, status: { from: old.status, to: status } });
      return { ok: true };
    }
  }
  return { error: "Unknown action." };
}

export default async (req: Request) => {
  const db = getDatabase();
  const parts = new URL(req.url).pathname.replace(/^\/api\/schools\/?/, "").split("/").filter(Boolean);
  try {
    if (parts[0] === "team") {
      const who = await teamAccess();
      if (!who) return bad("Please sign in to the team portal.", 401);
      if (parts[1] === "log" && req.method === "GET") {
        const sid = Number(new URL(req.url).searchParams.get("school")) || 0;
        return json({ log: await db.sql`SELECT actor, action, detail, at FROM school_log WHERE school_id = ${sid} ORDER BY at DESC LIMIT 200` });
      }
      if (req.method === "GET") return json(await teamData(db));
      if (req.method === "POST") {
        const b = await req.json().catch(() => ({}));
        try {
          const r = await teamAction(db, who, b);
          if (r.error) return json({ ...r, ...(await teamData(db)) }, 400);
          return json(await teamData(db));
        } catch (e) {
          if (e instanceof Conflict) return json({ error: e.message, ...(await teamData(db)) }, 409);
          throw e;
        }
      }
      return bad("Not allowed.", 405);
    }
    const key = parts[0] || "";
    if (!KEY.test(key)) return bad("No such school.", 404);
    const s = await schoolBy(db, key);
    if (!s) return bad("No such school.", 404);
    if (!parts[1] && req.method === "GET") {
      if (s.status !== "live" && !s.has_page) return bad("No such school.", 404);
      return json(await publicSchool(db, s), 200, "public, max-age=60");
    }
    if (req.method === "POST" && ["register", "message", "follow"].includes(parts[1])) {
      if (!s.has_page) return bad("No such school.", 404);
      const b = await req.json().catch(() => ({}));
      const r = parts[1] === "register" ? await register(db, s, b) : parts[1] === "follow" ? await follow(db, s, b) : await message(db, s, b);
      return r.error ? bad(r.error) : json(r);
    }
    return bad("Not found.", 404);
  } catch (e) {
    console.error("schools-network", e);
    return bad("Something went wrong. Please try again.", 500);
  }
};

export const config: Config = { path: ["/api/schools", "/api/schools/*"] };
