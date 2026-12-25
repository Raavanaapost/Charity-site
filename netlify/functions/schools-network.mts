// Schools network (SURESH 20 Dec 2026, plan https://claude.ai/artifact/PHxYTjaaLArNbosRBKF6pR): every Tamil school,
// starting in Kandy, gets a free page (/schools/<key>) and a direct line to Raavanaa; the team runs the network here.
//   GET   /api/schools/:key                 public: staff who agreed to show their name (name + role only) and shown posts
//   POST  /api/schools/:key/register        public: principal / teacher registers {name, role, teaches, phone, email, show_name}
//   POST  /api/schools/:key/message         public: "Talk to Raavanaa" {name, reach, about, message}
//   POST  /api/schools/:key/follow          public: an old student follows the school {name, batch, country, reach, show_name}
//   POST  /api/schools/:key/entry           public: a teacher sends a photo entry to a competition {post_id, entrant, teacher, phone, note, photo (data URL)}
//   GET   /api/schools/:key/me              signed in (raavanaa.org members sign-in): my rights at this school, and its waiting items
//   GET   /api/schools/:key/me/photo/:id    principal / team: a waiting entry photo of this school's competition
//   POST  /api/schools/:key/me              signed in: { action: "claim" | "post" | "person" | "need" | "entry" | "follower", ... } (see staffAction)
//   GET   /api/schools/photo/:id            public: an entry photo, only once the team has shown it (or made it a winner)
//   GET   /api/schools/team/photo/:id       team: any entry photo (to check it before showing it)
//   GET   /api/schools/team                 team: every school with its staff, messages, posts and counts
//   POST  /api/schools/team                 team: { action: "school" | "person" | "message" | "post" | "need" | "follower", ... }
//   GET   /api/schools/team/log?school=ID   team: the change log of one school
// Rules: staff phones, emails and messages are never public. Every editable save sends the version it was read at and is
// refused (409) if someone changed the row since (hub rule 7). Every change is written to school_log; nothing is deleted
// (people are "removed", posts "hidden"). Public sends also go to Netlify Forms from the page, so the team gets an email.
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { getStore } from "@netlify/blobs";
import { currentUser } from "../lib/auth.mts";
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
const today = () => new Date().toISOString().slice(0, 10);
const iso = (d: unknown) => (d ? new Date(d as string).toISOString().slice(0, 10) : null);
// Entry photos: the live site and previews keep separate stores, like request evidence.
const photoStore = (context?: { deploy?: { context?: string } }) =>
  getStore({ name: context?.deploy?.context === "production" ? "school-entries" : "school-entries-preview", consistency: "strong" });
export const MAX_PHOTO = 3 * 1024 * 1024;
// Only real JPEG, PNG or WebP pictures (checked by their first bytes, not by what the browser says).
export function photoType(b: Uint8Array) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return "";
}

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
  // Competitions: this school's own, plus any open to the whole network. Entries show once the team approved them.
  const comps = (await db.sql<Row>`SELECT p.id, p.title, p.body, p.event_date, p.link, p.open_network, p.school_id, h.name AS host FROM school_posts p
    JOIN schools h ON h.id = p.school_id WHERE p.kind = 'competition' AND p.status = 'shown' AND (p.school_id = ${s.id} OR p.open_network)
    ORDER BY p.event_date DESC NULLS LAST, p.id DESC LIMIT 20`) as Row[];
  const ids = comps.map((c) => c.id);
  const entries = ids.length ? (await db.sql<Row>`SELECT e.id, e.post_id, e.entrant, e.status, e.place, sc.name AS school FROM school_entries e JOIN schools sc ON sc.id = e.school_id
    WHERE e.post_id = ANY(${ids}::int[]) AND e.status IN ('shown','winner') ORDER BY e.place NULLS LAST, e.id`) as Row[] : [];
  return {
    key: s.key, name: s.name, status: s.status,
    competitions: comps.map((c) => ({
      id: c.id, title: c.title, body: c.body, closes: iso(c.event_date), link: c.link, network: !!c.open_network, host: c.school_id === s.id ? "" : c.host,
      open: !!c.event_date && iso(c.event_date)! >= today(),
      entries: entries.filter((e) => e.post_id === c.id).map((e) => ({ id: e.id, entrant: e.entrant, school: e.school, winner: e.status === "winner", place: e.place, photo: `/api/schools/photo/${e.id}` })),
    })),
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
  // SURESH 21 Dec 2026: WhatsApp number and email are both optional on the join form (checked only when written).
  if (phone && !phoneOk(phone)) return { error: "That WhatsApp number looks too short." };
  if (!emailOk(email)) return { error: "That email does not look right." };
  // The same person sending twice (a double tap, a slow phone) updates the first entry instead of adding another:
  // matched by phone, else by email, else by the same name and role.
  const digits = phone.replace(/\D/g, "");
  const same = (digits
    ? await db.sql<Row>`SELECT id FROM school_people WHERE school_id = ${s.id} AND status <> 'removed'
        AND regexp_replace(phone, '\\D', '', 'g') = ${digits} LIMIT 1`
    : email
    ? await db.sql<Row>`SELECT id FROM school_people WHERE school_id = ${s.id} AND status <> 'removed' AND lower(email) = ${email} LIMIT 1`
    : await db.sql<Row>`SELECT id FROM school_people WHERE school_id = ${s.id} AND status <> 'removed'
        AND lower(name) = ${name.toLowerCase()} AND role = ${role} LIMIT 1`) as Row[];
  const show = b.show_name === true || b.show_name === "yes" || b.show_name === "on";
  if (same.length) {
    await db.sql`UPDATE school_people SET name = ${name}, role = ${role}, teaches = ${clip(b.teaches, 80)}, email = COALESCE(NULLIF(${email}, ''), email),
      phone = COALESCE(NULLIF(${phone}, ''), phone), show_name = ${show},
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

export async function entry(db: DB, s: Row, b: Row, save: (key: string, bytes: Uint8Array, type: string) => Promise<void>) {
  if (clip(b["bot-field"], 10)) return { ok: true };
  const postId = Number(b.post_id) || 0;
  const [c] = (await db.sql<Row>`SELECT * FROM school_posts WHERE id = ${postId} AND kind = 'competition' AND status = 'shown'`) as Row[];
  if (!c || (c.school_id !== s.id && !c.open_network)) return { error: "Choose the competition." };
  if (!c.event_date || iso(c.event_date)! < today()) return { error: "This competition is closed." };
  const entrant = clip(b.entrant, 60), teacher = clip(b.teacher, 80), phone = clip(b.phone, 30);
  if (entrant.length < 2) return { error: "Write the class or team, not a child's full name." };
  if (teacher.length < 2) return { error: "Please write your name." };
  if (!phoneOk(phone)) return { error: "Please write your WhatsApp number." };
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.photo || ""));
  if (!m) return { error: "Please add a photo of the work." };
  const bytes = Uint8Array.from(Buffer.from(m[2], "base64"));
  if (bytes.length > MAX_PHOTO) return { error: "That photo is too big. Please choose a smaller one." };
  const type = photoType(bytes);
  if (!type) return { error: "Please add a photo (JPEG, PNG or WebP)." };
  // The same teacher sending the same class again (a double tap) is one entry: the newer photo replaces the older one.
  const same = (await db.sql<Row>`SELECT id, photo_key FROM school_entries WHERE post_id = ${postId} AND school_id = ${s.id} AND status <> 'hidden'
    AND lower(entrant) = lower(${entrant}) AND regexp_replace(phone, '\\D', '', 'g') = ${phone.replace(/\D/g, "")} LIMIT 1`) as Row[];
  const key = `${s.key}/${postId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await save(key, bytes, type);
  if (same.length) {
    await db.sql`UPDATE school_entries SET photo_key = ${key}, photo_type = ${type}, photo_size = ${bytes.length}, note = ${text(b.note, 600)}, teacher = ${teacher},
      status = 'new', version = version + 1, updated_at = NOW() WHERE id = ${same[0].id}`;
    await log(db, s.id, teacher, "entry.resent", { id: same[0].id, post: postId, old_photo: same[0].photo_key });
    return { ok: true, again: true };
  }
  const [row] = (await db.sql<Row>`INSERT INTO school_entries (post_id, school_id, entrant, teacher, phone, note, photo_key, photo_type, photo_size)
    VALUES (${postId}, ${s.id}, ${entrant}, ${teacher}, ${phone}, ${text(b.note, 600)}, ${key}, ${type}, ${bytes.length}) RETURNING id`) as Row[];
  await log(db, s.id, teacher, "entry.sent", { id: row.id, post: postId, entrant });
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
  const contacts = (await db.sql<Row>`SELECT * FROM school_contacts WHERE status <> 'removed' ORDER BY school_id, (status = 'active') DESC, id DESC`) as Row[];
  const entries = (await db.sql<Row>`SELECT e.id, e.post_id, e.school_id, e.entrant, e.teacher, e.phone, e.note, e.status, e.place, e.version, e.created_at
    FROM school_entries e WHERE e.status <> 'hidden' ORDER BY e.created_at DESC LIMIT 1000`) as Row[];
  const count = (k: string) => schools.filter((s) => s.status === k).length;
  return {
    schools, people, messages, posts, needs, followers, entries, contacts,
    totals: {
      schools: schools.length, ...Object.fromEntries(STATUSES.map((k) => [k, count(k)])),
      staff: people.filter((p) => p.status === "approved").length, waiting_people: people.filter((p) => p.status === "new").length,
      new_messages: messages.filter((m) => m.status === "new").length, waiting_followers: followers.filter((f) => f.status === "new").length,
      old_students: followers.filter((f) => f.status === "approved").length, waiting_entries: entries.filter((e) => e.status === "new").length, open_needs: needs.filter((n) => n.status === "open").length, pupils_live: schools.filter((s) => s.status === "live").reduce((a, s) => a + (s.pupils || 0), 0),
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
        const [p] = (await db.sql<Row>`INSERT INTO school_posts (school_id, kind, title, body, event_date, link, status, created_by, open_network)
          VALUES (${sid}, ${kind}, ${title}, ${body}, ${date}, ${href}, ${b.status === "draft" ? "draft" : "shown"}, ${actor}, ${kind === "competition" && !!b.open_network}) RETURNING id`) as Row[];
        await log(db, sid, actor, "post.added", { id: p.id, kind, title });
        return { ok: true };
      }
      const [old] = (await db.sql<Row>`SELECT * FROM school_posts WHERE id = ${id}`) as Row[];
      if (!old) return { error: "That post is not in the list." };
      const status = ["draft", "shown", "hidden"].includes(b.status) ? b.status : old.status;
      stale(await db.sql<Row>`UPDATE school_posts SET status = ${status}, kind = ${b.kind ? kind : old.kind}, title = ${b.title !== undefined ? title || old.title : old.title},
        body = ${b.body !== undefined ? body : old.body}, event_date = ${b.event_date !== undefined ? date : old.event_date ? new Date(old.event_date).toISOString().slice(0, 10) : null}, link = ${b.link !== undefined ? href : old.link},
        open_network = ${b.open_network !== undefined ? (b.kind || old.kind) === "competition" && !!b.open_network : old.open_network},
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
    case "contact": { // a school's email / phone from a letter or a call: team only
      if (!id) {
        const sid = Number(b.school_id) || 0; const [s] = (await db.sql<Row>`SELECT id FROM schools WHERE id = ${sid}`) as Row[];
        if (!s) return { error: "Choose the school." };
        const kind = ["email", "phone", "whatsapp", "address", "other"].includes(b.kind) ? b.kind : "other";
        const value = kind === "email" ? clip(b.value, 160).toLowerCase() : clip(b.value, 300);
        if (value.length < 3) return { error: "Write the email, number or address." };
        if (kind === "email" && !emailOk(value)) return { error: "That email does not look right." };
        if ((kind === "phone" || kind === "whatsapp") && !phoneOk(value)) return { error: "That number looks too short." };
        const same = (await db.sql<Row>`SELECT id FROM school_contacts WHERE school_id = ${sid} AND status <> 'removed' AND lower(value) = lower(${value}) LIMIT 1`) as Row[];
        if (same.length) return { error: "That contact is already saved for this school." };
        const [c] = (await db.sql<Row>`INSERT INTO school_contacts (school_id, kind, value, person, role, source, created_by)
          VALUES (${sid}, ${kind}, ${value}, ${clip(b.person, 80)}, ${clip(b.role, 60)}, ${clip(b.source, 200)}, ${actor}) RETURNING id`) as Row[];
        await log(db, sid, actor, "contact.added", { id: c.id, kind, person: clip(b.person, 80), source: clip(b.source, 200) });
        return { ok: true };
      }
      const [old] = (await db.sql<Row>`SELECT * FROM school_contacts WHERE id = ${id}`) as Row[];
      if (!old) return { error: "That contact is not in the list." };
      const status = ["active", "old", "removed"].includes(b.status) ? b.status : old.status;
      stale(await db.sql<Row>`UPDATE school_contacts SET status = ${status}, version = version + 1, updated_at = NOW() WHERE id = ${id} AND version = ${v} RETURNING id`);
      await log(db, old.school_id, actor, "contact.changed", { id, status: { from: old.status, to: status } });
      return { ok: true };
    }
    case "entry": {
      const [old] = (await db.sql<Row>`SELECT * FROM school_entries WHERE id = ${id}`) as Row[];
      if (!old) return { error: "That entry is not in the list." };
      const status = ["new", "shown", "winner", "hidden"].includes(b.status) ? b.status : old.status;
      const place = status !== "winner" ? null : [1, 2, 3].includes(Number(b.place)) ? Number(b.place) : old.place;
      const entrant = b.entrant !== undefined ? clip(b.entrant, 60) || old.entrant : old.entrant;
      stale(await db.sql<Row>`UPDATE school_entries SET status = ${status}, place = ${place}, entrant = ${entrant}, version = version + 1, updated_at = NOW()
        WHERE id = ${id} AND version = ${v} RETURNING id`);
      await log(db, old.school_id, actor, "entry.changed", { id, status: { from: old.status, to: status }, place: { from: old.place, to: place }, entrant });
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

async function sendPhoto(db: DB, context: any, id: number, team: boolean) {
  const [e] = (await db.sql<Row>`SELECT photo_key, photo_type, status FROM school_entries WHERE id = ${id}`) as Row[];
  if (!e || (!team && !["shown", "winner"].includes(e.status))) return bad("Not found.", 404);
  const buf = await photoStore(context).get(e.photo_key, { type: "arrayBuffer" });
  if (!buf) return bad("Not found.", 404);
  return new Response(buf as ArrayBuffer, { headers: { "Content-Type": e.photo_type, "Cache-Control": team ? "private, max-age=600" : "public, max-age=3600",
    "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'" } });
}

// ---------- school staff signed in (SURESH 21 Dec 2026: "if we have sign-in, then we can give some privileges to
// teachers and principal for that school") ----------
// Rights come from the team's approval, never from the sign-in alone: a signed-in person is staff of a school only when
// a school_people row of that school has their (verified sign-in) email and the team or the principal approved it.
//   Principal / Deputy principal ("head"): posts show straight away; approves the school's teachers, old students,
//     competition entries and wish list; can run a competition. A Raavanaa team member counts as head of every school.
//   Teacher / Other staff: news and events go in as drafts until the principal or the team shows them.
export const HEADS = ["Principal", "Deputy principal"];
export async function staffOf(db: DB, s: Row, email: string) {
  if (!email) return null;
  const [p] = (await db.sql<Row>`SELECT id, name, role, status FROM school_people WHERE school_id = ${s.id} AND lower(email) = ${email.toLowerCase()}
    AND status <> 'removed' ORDER BY (status IN ('approved','private')) DESC, id LIMIT 1`) as Row[];
  return p || null;
}
export async function schoolDesk(db: DB, s: Row) {
  const people = (await db.sql<Row>`SELECT id, name, role, teaches, phone, email, show_name, status, version, created_at FROM school_people
    WHERE school_id = ${s.id} AND status <> 'removed' ORDER BY (status = 'new') DESC, name`) as Row[];
  const posts = (await db.sql<Row>`SELECT id, kind, title, body, event_date, status, created_by, version FROM school_posts
    WHERE school_id = ${s.id} AND status <> 'hidden' ORDER BY (status = 'draft') DESC, id DESC LIMIT 100`) as Row[];
  const entries = (await db.sql<Row>`SELECT e.id, e.post_id, e.entrant, e.teacher, e.note, e.status, e.place, e.version, sc.name AS school, p.title AS competition
    FROM school_entries e JOIN school_posts p ON p.id = e.post_id JOIN schools sc ON sc.id = e.school_id
    WHERE p.school_id = ${s.id} AND e.status <> 'hidden' ORDER BY (e.status = 'new') DESC, e.id DESC LIMIT 200`) as Row[];
  const needs = (await db.sql<Row>`SELECT id, title, cost_lkr, status, version FROM school_needs WHERE school_id = ${s.id} AND status <> 'hidden' ORDER BY id DESC`) as Row[];
  const followers = (await db.sql<Row>`SELECT id, name, batch, country, show_name, status, version FROM school_followers
    WHERE school_id = ${s.id} AND status <> 'removed' ORDER BY (status = 'new') DESC, name`) as Row[];
  return { people, posts: posts.map((p) => ({ ...p, event_date: iso(p.event_date) })), entries, needs, followers };
}
export async function staffView(db: DB, s: Row, user: { email: string; name: string } | null, team: boolean) {
  if (!user) return { signed_in: false };
  const me = await staffOf(db, s, user.email);
  const ok = team || (me && ["approved", "private"].includes(me.status));
  const head = team || (ok && HEADS.includes(me!.role));
  const out: Row = { signed_in: true, email: user.email, name: me?.name || user.name, team, role: team ? "Raavanaa team" : me?.role || "", status: team ? "approved" : me?.status || "", head, staff: !!ok };
  if (ok) {
    const d = await schoolDesk(db, s);
    // Teachers see the school's news and their own place; contacts of other people stay with the principal and the team.
    out.desk = head ? d : { posts: d.posts, needs: d.needs };
  }
  return out;
}
export async function staffAction(db: DB, s: Row, user: { email: string; name: string }, team: boolean, b: Row) {
  const me = await staffOf(db, s, user.email);
  if (b.action === "claim") { // "I work here": the same registration as the page form, with the email they signed in with
    if (team) return { error: "You are on the Raavanaa team: you already have every school's tools." };
    if (me && me.status !== "new") return { error: "You are already on this school's staff list." };
    return register(db, s, { ...b, email: user.email, show_name: b.show_name ?? true });
  }
  const ok = team || (me && ["approved", "private"].includes(me.status));
  if (!ok) return { error: "Only this school's approved staff can do that. Ask the principal or the Raavanaa team.", status: 403 };
  const head = team || HEADS.includes(me!.role);
  const actor = team ? user.email : `${me!.name} (${me!.role}, ${s.key})`;
  const id = Number(b.id) || 0;
  const mine = async (table: string) => {
    const q: Record<string, () => Promise<unknown>> = {
      posts: () => db.sql`SELECT school_id FROM school_posts WHERE id = ${id}`,
      people: () => db.sql`SELECT school_id, role FROM school_people WHERE id = ${id}`,
      needs: () => db.sql`SELECT school_id FROM school_needs WHERE id = ${id}`,
      followers: () => db.sql`SELECT school_id FROM school_followers WHERE id = ${id}`,
      entries: () => db.sql`SELECT p.school_id FROM school_entries e JOIN school_posts p ON p.id = e.post_id WHERE e.id = ${id}`,
    };
    const [r] = (await q[table]()) as Row[];
    return r && r.school_id === s.id ? r : null;
  };
  const who = { email: actor, admin: false };
  switch (b.action) {
    case "post": {
      if (!id) { // a new post: the head's shows now; a teacher's waits as a draft
        if (b.kind === "competition" && !head) return { error: "Only the principal can start a competition." };
        return teamAction(db, who, { action: "post", school_id: s.id, kind: b.kind, title: b.title, body: b.body, event_date: b.event_date,
          link: b.link, open_network: head && !!b.open_network, status: head ? "shown" : "draft" });
      }
      if (!head) return { error: "The principal shows or takes off posts.", status: 403 };
      if (!(await mine("posts"))) return { error: "That post is not this school's.", status: 403 };
      return teamAction(db, who, { action: "post", id, version: b.version, status: b.status });
    }
    case "person": {
      if (!head) return { error: "The principal approves staff.", status: 403 };
      const r = await mine("people"); if (!r) return { error: "That person is not on this school's list.", status: 403 };
      if (!team && HEADS.includes(r.role)) return { error: "Only the Raavanaa team approves a principal (after a call).", status: 403 };
      return teamAction(db, who, { action: "person", id, version: b.version, status: b.status });
    }
    case "need": {
      if (!head) return { error: "The principal looks after the wish list.", status: 403 };
      if (!id) return teamAction(db, who, { action: "need", school_id: s.id, title: b.title, title_ta: b.title_ta, details: b.details, cost_lkr: b.cost_lkr });
      if (!(await mine("needs"))) return { error: "That need is not this school's.", status: 403 };
      return teamAction(db, who, { action: "need", id, version: b.version, status: b.status });
    }
    case "entry": case "follower": {
      if (!head) return { error: "The principal does that.", status: 403 };
      if (!(await mine(b.action === "entry" ? "entries" : "followers"))) return { error: "That is not this school's.", status: 403 };
      return teamAction(db, who, { action: b.action, id, version: b.version, status: b.status, place: b.place });
    }
  }
  return { error: "Unknown action." };
}

export default async (req: Request, context?: any) => {
  const db = getDatabase();
  const parts = new URL(req.url).pathname.replace(/^\/api\/schools\/?/, "").split("/").filter(Boolean);
  try {
    if (parts[0] === "team") {
      const who = await teamAccess(req);
      if (!who) return bad("Please sign in to the team portal.", 401);
      if (parts[1] === "log" && req.method === "GET") {
        const sid = Number(new URL(req.url).searchParams.get("school")) || 0;
        return json({ log: await db.sql`SELECT actor, action, detail, at FROM school_log WHERE school_id = ${sid} ORDER BY at DESC LIMIT 200` });
      }
      if (parts[1] === "photo" && req.method === "GET") return await sendPhoto(db, context, Number(parts[2]) || 0, true);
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
    if (parts[0] === "photo" && req.method === "GET") return await sendPhoto(db, context, Number(parts[1]) || 0, false);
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
    if (parts[1] === "me") {
      if (!s.has_page) return bad("No such school.", 404);
      const u = await currentUser(req).catch(() => null);
      const user = u && u.email ? { email: u.email.toLowerCase(), name: (u as any).user_metadata?.full_name || (u as any).userMetadata?.full_name || u.email.split("@")[0] } : null;
      const team = !!(user && (await teamAccess(req)));
      if (parts[2] === "photo" && req.method === "GET") { // a waiting entry photo, for the principal to check
        const v = await staffView(db, s, user, team);
        const [e] = (await db.sql<Row>`SELECT p.school_id FROM school_entries e JOIN school_posts p ON p.id = e.post_id WHERE e.id = ${Number(parts[3]) || 0}`) as Row[];
        if (!v.head || !e || e.school_id !== s.id) return bad("Not found.", 404);
        return await sendPhoto(db, context, Number(parts[3]) || 0, true);
      }
      if (req.method === "GET") return json(await staffView(db, s, user, team));
      if (req.method !== "POST") return bad("Not allowed.", 405);
      if (!user) return bad("Please sign in first.", 401);
      const b = await req.json().catch(() => ({}));
      try {
        const r: Row = await staffAction(db, s, user, team, b);
        if (r.error) return json({ error: r.error, ...(await staffView(db, s, user, team)) }, r.status || 400);
        return json({ ok: true, again: !!r.again, ...(await staffView(db, s, user, team)) });
      } catch (e) {
        if (e instanceof Conflict) return json({ error: e.message, ...(await staffView(db, s, user, team)) }, 409);
        throw e;
      }
    }
    if (req.method === "POST" && parts[1] === "entry") {
      if (!s.has_page) return bad("No such school.", 404);
      const b = await req.json().catch(() => ({}));
      const store = photoStore(context);
      const r = await entry(db, s, b, (k, bytes, type) => store.set(k, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, { metadata: { type } }));
      return r.error ? bad(r.error) : json(r);
    }
    return bad("Not found.", 404);
  } catch (e) {
    console.error("schools-network", e);
    return bad("Something went wrong. Please try again.", 500);
  }
};

export const config: Config = { path: ["/api/schools", "/api/schools/*"] };
