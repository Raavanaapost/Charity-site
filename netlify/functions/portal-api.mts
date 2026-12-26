// Team portal API. Only signed-in team members (Netlify Identity) can use it.
//   GET   /api/portal/me                          who is signed in
//   GET   /api/portal/suggestions                 all suggestions with their notes
//   PATCH /api/portal/suggestions/:ref            change status, who looks after it, visit date, visit checklist (+ optional note)
//   POST  /api/portal/suggestions/:ref/notes      add a team note
//   DELETE /api/portal/suggestions/:ref           admin only: delete a test request for good (not one that is a project)
//   GET   /api/portal/pledges                     people who asked to give ("I'd like to give")
//   PATCH /api/portal/pledges/:ref                mark one replied, received or closed (+ a team note)
//   GET    /api/portal/access                     people who can open the portal (Team & logins)
//   POST   /api/portal/access                     admin only: add someone by email {email, name, role: admin|team}
//   DELETE /api/portal/access/:email              admin only: take someone's access away
//   GET/POST/DELETE /api/portal/funders           sponsors added by hand, taken off a project (admin) or put back
//   /api/portal/followers, /api/portal/updates    Followers & updates (see below)
//   GET/PUT/DELETE /api/portal/requesters        admin only: Who sent what (names, contacts, links by hand)
//   POST  /api/portal/requesters/reply           admin only: reply to a sender by email (sent) or WhatsApp (noted)
//   /api/portal/books                             Money books: costs, hand-overs, bank fees, closing (see below)
// Access: see ../lib/team-access.mts (Identity role admin/team, PORTAL_ADMINS, or added in the portal).
import { allSwitches, setSwitches } from "../lib/project-switches.mts";
import { photoShown } from "../lib/photo-notice.mts";
import { signedUrl } from "../lib/day-media.mts";
import { linkVideo } from "../lib/smile-media.mts";
import { allSponsorPhotos, setSponsorPhotos } from "../lib/sponsor-photos.mts";
import type { Config, Context } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";
import { summary } from "../lib/traffic-core.mts";
import { teamAccess, ownerEmails, type TeamMember } from "../lib/team-access.mts";
import { makeProject, VOUCHES_NEEDED, VOUCH_NEEDS_ROLE, OPEN_VOUCH, LIVE_ON_VOUCH } from "../lib/request-project.mts";
import { peopleFor, message, notify } from "../lib/notify.mts";
import { mailOn, sendMail, escHtml } from "../lib/mail.mts";
import { follow as addFollower } from "../lib/follow.mts";
import { savePhoto, photoUrl } from "../lib/day.mts";
import { storeFor } from "../lib/materials.mts";

const STATUSES = ["new", "visit", "verified", "approved", "declined", "project"];
const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

type Member = TeamMember;
const member = teamAccess;

const evidenceStore = (context: Context) =>
  getStore({ name: context.deploy?.context === "production" ? "evidence" : "evidence-preview", consistency: "strong" });

// Like clip, but keeps line breaks (paragraphs of the story, one budget item per line).
const lines = (v: unknown, max: number) => String(v ?? "").split(/\r?\n/).map((l) => l.replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n").slice(0, max);

// The page people see, as the team wrote it in the portal boxes.
const cleanProfile = (v: unknown) => {
  const p = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return {
    title: clip(p.title, 120), tagline: clip(p.tagline, 200), summary: lines(p.summary, 4000), impact: lines(p.impact, 1200), place: clip(p.place, 120), children: clip(p.children, 60),
    when: clip(p.when, 80), activity: clip(p.activity, 300), budget: lines(p.budget, 1000), budget_total: clip(p.budget_total, 60),
  };
};

const day = (v: unknown) => (v ? new Date(v as string).toISOString().slice(0, 10) : "");
const amount = (v: unknown) => Math.max(0, Math.round(Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0));
const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "project";

// The drawing for a new project, picked from what the day is (never a photo of the children). Same list as endorse.js.
const ART: [RegExp, string][] = [[/kandy|temple of the tooth|perahera|dalada/i, "kandy"], [/beach|sea|ocean|casuarina/i, "beach"], [/bowl/i, "bowling"], [/zoo|animal|dehiwala/i, "zoo"],
  [/arcade|games|play ?zone|fun ?zone/i, "arcade"], [/mum|mother|women/i, "mums"], [/hill|mountain|waterfall|kovil|picnic|park|garden|trip|bus|excursion/i, "hills"]];
const artFor = (t: string) => { for (const [re, n] of ART) if (re.test(t)) return `/img/project-${n}.svg`; return "/img/hero-initiated.svg"; };

// A check still "running" after 16 minutes has died (background functions stop at 15), so it can be run again.
const stuck = (r: Record<string, any>) => r.ai_status === "running" && r.ai_at && Date.now() - new Date(r.ai_at).getTime() > 16 * 60e3;

// Every file is sorted into one of four kinds for the request dashboard.
const kindOf = (type: string) => type.startsWith("image/") ? "image" : type.startsWith("video/") ? "video" : type.startsWith("audio/") ? "audio" : "document";

async function filesFor(db: ReturnType<typeof getDatabase>, ids: number[]) {
  const by = new Map<number, unknown[]>();
  if (!ids.length) return by;
  const rows = await db.sql`SELECT id, suggestion_id, name, type, size FROM suggestion_files WHERE complete AND suggestion_id = ANY(${ids}::int[]) ORDER BY id`;
  for (const f of rows as { id: number; suggestion_id: number; name: string; type: string; size: number }[]) {
    const list = by.get(f.suggestion_id) || [];
    list.push({ id: f.id, name: f.name, type: f.type, size: f.size, kind: kindOf(f.type) });
    by.set(f.suggestion_id, list);
  }
  return by;
}

// Who vouched for each request through its endorse link (/e/<link>). Phone numbers are for the team only.
async function endorsementsFor(db: ReturnType<typeof getDatabase>, ids: number[]) {
  const by = new Map<number, unknown[]>();
  if (!ids.length) return by;
  const rows = await db.sql`SELECT suggestion_id, name, relation, role, phone, member_email, created_at FROM endorsements
    WHERE NOT hidden AND suggestion_id = ANY(${ids}::int[]) ORDER BY created_at`;
  for (const e of rows as Record<string, any>[]) {
    const list = by.get(e.suggestion_id) || [];
    list.push({ name: e.name, relation: e.relation, role: e.role, phone: e.phone, email: e.member_email || "", at: e.created_at });
    by.set(e.suggestion_id, list);
  }
  return by;
}

async function allSuggestions(db: ReturnType<typeof getDatabase>) {
  const rows = await db.sql`SELECT * FROM suggestions ORDER BY received_at DESC LIMIT 500`;
  const notes = await db.sql`SELECT suggestion_id, by_name, body, created_at FROM suggestion_notes ORDER BY created_at`;
  const bySid = new Map<number, unknown[]>();
  for (const n of notes as { suggestion_id: number; by_name: string; body: string; created_at: string }[]) {
    const list = bySid.get(n.suggestion_id) || [];
    list.push({ by: n.by_name, at: n.created_at, text: n.body });
    bySid.set(n.suggestion_id, list);
  }
  const ids = (rows as { id: number }[]).map((r) => r.id);
  const files = await filesFor(db, ids);
  const endorsed = await endorsementsFor(db, ids);
  return (rows as Record<string, any>[]).map((r) => shape(r, bySid.get(r.id) || [], files.get(r.id) || [], endorsed.get(r.id) || []));
}

function shape(r: Record<string, any>, notes: unknown[], files: unknown[] = [], endorsements: unknown[] = []) {
  return {
    id: r.ref, received: r.received_at, status: r.status, assigned: r.assigned,
    visit: r.visit_date ? new Date(r.visit_date).toISOString().slice(0, 10) : "",
    title: r.title, category: r.category, focus: r.focus || [], description: r.description, location: r.location, city: r.city || "", village: r.village || "",
    children: r.children, contact: r.contact, reach: r.reach, trusted: r.trusted, additional: r.additional,
    onboard: r.onboard || {}, project: r.project_slug, notes, files, noEvidence: !!r.no_evidence,
    details: r.details || {}, called: day(r.called), takenAt: r.taken_at || "", verifiedBy: r.verified_by || "", verifiedAt: r.verified_at || "",
    champion: r.champion_id || null,
    approvedBy: r.approved_by || "", approvedAt: r.approved_at || "", approvedOverride: !!r.approved_override, plan: { lines: [], expect: [], ...(r.plan || {}) },
    memberEmail: r.member_email || "",
    endorseLink: r.endorse_token ? `/e/${r.endorse_token}` : "", endorsements,
    ai: stuck(r)
      ? { status: "failed", error: "The AI check stopped without an answer. Press Run the AI check again.", at: r.ai_at, draft: r.ai_draft || {} }
      : { status: r.ai_status || "", error: r.ai_error || "", at: r.ai_at, draft: r.ai_draft || {} },
    profile: r.profile || {}, requestType: r.request_type || "open", incharge: { name: r.incharge_name || "", phone: r.incharge_phone || "", email: r.incharge_email || "" },
    projectSlug: r.project_slug || "", vouchesNeeded: VOUCHES_NEEDED, vouchNeedsRole: VOUCH_NEEDS_ROLE, openVouch: OPEN_VOUCH, liveOnVouch: LIVE_ON_VOUCH,
    // The two messages to the people behind the request, so a volunteer can send them on WhatsApp (SURESH 21 Nov 2026).
    messages: {
      emailOn: mailOn(),
      received: peopleFor(r, [], "received").map((p) => message("received", r, p)),
      reviewing: r.reviewing_at ? peopleFor(r, [], "reviewing").map((p) => message("reviewing", r, p)) : [],
      listed: r.project_slug ? peopleFor(r, endorsements as Record<string, any>[], "listed").map((p) => message("listed", r, p, r.project_slug)) : [],
    },
    reviewingAt: r.reviewing_at || null, reviewingBy: r.reviewing_by || "",
    vouchOkBy: r.vouch_ok_by || "", vouchOkAt: r.vouch_ok_at || null, shareOk: !!r.share_ok, shareOkBy: r.share_ok_by || "", shareOkAt: r.share_ok_at,
  };
}

// One evidence file, streamed part by part from Netlify Blobs.
async function sendFile(db: ReturnType<typeof getDatabase>, context: Context, id: string) {
  const [f] = await db.sql<{ file_key: string; type: string; parts: number; name: string }>`
    SELECT file_key, type, parts, name FROM suggestion_files WHERE id = ${Number(id) || 0} AND complete`;
  if (!f) return json({ error: "Not found" }, 404);
  const store = evidenceStore(context);
  const stream = new ReadableStream({
    async start(controller) {
      for (let i = 0; i < f.parts; i++) {
        const chunk = await store.get(`${f.file_key}/${i}`, { type: "arrayBuffer" });
        if (chunk) controller.enqueue(new Uint8Array(chunk as ArrayBuffer));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": f.type, "Cache-Control": "private, max-age=3600", "Content-Disposition": `inline; filename="${f.name.replace(/"/g, "")}"`,
    // Never let the browser treat a file as something else, and never let it run scripts from it.
    "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'" } });
}

// Send thank you (23 Dec 2026): the thanked columns come from migration 20261223130000_follower_thanks.sql. In case a
// deploy did not run it, add them here once per start (IF NOT EXISTS: does nothing when they are already there).
let thankColsOk = false;
async function thankCols(db: ReturnType<typeof getDatabase>) {
  if (thankColsOk) return;
  try {
    await db.sql`ALTER TABLE project_follows ADD COLUMN IF NOT EXISTS thanked_at TIMESTAMPTZ`;
    await db.sql`ALTER TABLE project_follows ADD COLUMN IF NOT EXISTS thanked_by TEXT NOT NULL DEFAULT ''`;
  } catch { /* the migration is the main way; the screen still tries to load */ }
  thankColsOk = true;
}

// Claude's read-only key (SURESH 2 Dec 2026: "Claude should read request attachments on its own").
// The key lives ONLY in the Netlify environment variable CLAUDE_READER_KEY (functions only, never in the repo).
// A request carrying it in the "X-Reader-Key" header may only READ: the request list without contact details,
// and the evidence files. Nothing can be changed with it. Delete the variable in Netlify to switch this off.
const readerOk = (req: Request) => {
  const want = Netlify.env.get("CLAUDE_READER_KEY") || "";
  const got = req.headers.get("x-reader-key") || "";
  if (want.length < 32 || !got) return false;
  const h = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(h(want), h(got));
};

async function readerApi(req: Request, context: Context, parts: string[]) {
  if (req.method !== "GET") return json({ error: "Read only" }, 405);
  const db = getDatabase();
  if (parts[0] === "files" && parts[1]) {
    try { await db.sql`INSERT INTO audit_log (actor, action, target) VALUES ('claude-reader', 'file.read', ${clip(parts[1], 20)})`; } catch { /* the log is a nice-to-have */ }
    return sendFile(db, context, parts[1]);
  }
  if (parts[0] === "suggestions" && parts.length === 1) {
    const rows = await db.sql`SELECT * FROM suggestions ORDER BY received_at DESC LIMIT 500`;
    const files = await filesFor(db, (rows as { id: number }[]).map((r) => r.id));
    return json({ suggestions: (rows as Record<string, any>[]).map((r) => ({
      id: r.ref, received: r.received_at, status: r.status, title: r.title, category: r.category, focus: r.focus || [],
      description: r.description, location: r.location, city: r.city || "", village: r.village || "", children: r.children,
      additional: r.additional, details: r.details || {}, profile: r.profile || {}, projectSlug: r.project_slug || "",
      files: files.get(r.id) || [], ai: { status: r.ai_status || "", error: r.ai_error || "", at: r.ai_at, draft: r.ai_draft || {} },
    })) });
  }
  // Photos the schools and organisers send through their private album link (children's drawings, the teacher's
  // note, photos of the day). The morning run reads them, checks faces and names, and drafts them onto the page.
  if (parts[0] === "materials" && parts.length === 1) {
    const since = clip(new URL(req.url).searchParams.get("since") || "2000-01-01", 30);
    const rows = (await db.sql`SELECT id, slug, source, sender, kind, mime, size, name, caption, status, reason, ai, ai_status, created_at
      FROM event_materials WHERE created_at >= ${since}::timestamptz AND blob <> '' ORDER BY created_at DESC LIMIT 1000`) as Record<string, any>[];
    return json({ materials: rows.map((r) => ({ id: r.id, slug: r.slug, source: r.source, sender: r.sender, kind: r.kind, mime: r.mime, size: r.size,
      name: r.name, caption: r.caption, status: r.status, reason: r.reason, ai: r.ai || {}, aiStatus: r.ai_status, at: r.created_at })) });
  }
  if (parts[0] === "materials" && /^\d+$/.test(parts[1] || "") && parts.length === 2) {
    const [m] = (await db.sql`SELECT * FROM event_materials WHERE id = ${Number(parts[1])}`) as Record<string, any>[];
    if (!m || !m.blob) return json({ error: "Not found" }, 404);
    try { await db.sql`INSERT INTO audit_log (actor, action, target) VALUES ('claude-reader', 'material.read', ${String(m.id)})`; } catch { /* the log is a nice-to-have */ }
    const r = await storeFor(context, m.store).getWithMetadata(m.blob, { type: "arrayBuffer" });
    if (!r) return json({ error: "Not found" }, 404);
    return new Response(r.data as ArrayBuffer, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  }
  return json({ error: "Not allowed with the reader key" }, 403);
}

export default async (req: Request, context: Context) => {
  if (req.headers.has("x-reader-key")) {
    if (!readerOk(req)) return json({ error: "Wrong key" }, 401);
    return readerApi(req, context, new URL(req.url).pathname.replace(/^\/api\/portal\/?/, "").split("/").filter(Boolean));
  }
  const me = await member(req);
  if (!me) return json({ error: "Please sign in with a team account." }, 401);
  const db = getDatabase();
  const parts = new URL(req.url).pathname.replace(/^\/api\/portal\/?/, "").split("/").filter(Boolean);

  if (parts[0] === "me" && req.method === "GET") return json({ email: me.email, name: me.name, roles: me.roles, admin: me.admin, owner: me.owner });

  // Team & logins (SURESH, 20 Nov 2026): admins add cousins and friends by email, so they can see the dashboard.
  if (parts[0] === "access") {
    if (req.method === "GET") {
      const rows = await db.sql<Record<string, any>>`SELECT email, name, role, added_by, added_at FROM portal_access ORDER BY added_at`;
      const owners = ownerEmails().map((email) => ({ email, name: "", role: "admin", owner: true }));
      const listed = (rows as Record<string, any>[]).filter((r) => !ownerEmails().includes(r.email))
        .map((r) => ({ email: r.email, name: r.name, role: r.role, addedBy: r.added_by, addedAt: r.added_at, owner: false }));
      return json({ people: [...owners, ...listed], me: me.email, canEdit: me.admin });
    }
    if (!me.admin) return json({ error: "Only an admin can add or remove people." }, 403);
    if (req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const email = clip(b.email, 200).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "That email does not look right." }, 400);
      const role = b.role === "team" ? "team" : "admin";
      const name = clip(b.name, 80);
      await db.sql`INSERT INTO portal_access (email, name, role, added_by) VALUES (${email}, ${name}, ${role}, ${me.email})
        ON CONFLICT (email) DO UPDATE SET name = COALESCE(NULLIF(EXCLUDED.name, ''), portal_access.name), role = EXCLUDED.role`;
      await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'access.add', ${email}, ${JSON.stringify({ role })}::jsonb)`;
      return json({ ok: true });
    }
    if (req.method === "DELETE" && parts[1]) {
      const email = decodeURIComponent(parts[1]).toLowerCase();
      if (ownerEmails().includes(email)) return json({ error: "The owner cannot be removed here." }, 400);
      if (email === me.email) return json({ error: "You cannot remove yourself. Ask another admin." }, 400);
      await db.sql`DELETE FROM portal_access WHERE email = ${email}`;
      await db.sql`INSERT INTO audit_log (actor, action, target) VALUES (${me.email}, 'access.remove', ${email})`;
      return json({ ok: true });
    }
  }

  // Traffic (16 Nov 2026): totals from the site's own visit counter for a period, with the period before it to compare.
  //   GET /api/portal/traffic?from=YYYY-MM-DD&to=YYYY-MM-DD&tz=America/Toronto   (to is included)
  // Vouches and ratings from project pages (SURESH 22 Nov 2026). The team reads written words before they show, and can
  // hide anything false or unkind. Phones are here so a volunteer can call and check.
  if (parts[0] === "voices") {
    const list = async () => ((await db.sql`
      SELECT id, slug, kind, name, relation, role, stars, comment, comment_ok, phone, member_email, hidden, checked_by, created_at, updated_at
      FROM project_voices ORDER BY updated_at DESC LIMIT 500`) as Record<string, any>[]).map((r) => ({
      id: r.id, slug: r.slug, kind: r.kind, name: r.name, relation: r.relation, role: r.role, stars: r.stars, comment: r.comment, commentOk: r.comment_ok,
      phone: r.phone, email: r.member_email, hidden: r.hidden, checkedBy: r.checked_by, at: r.updated_at || r.created_at,
    }));
    if (req.method === "GET") return json({ voices: await list() });
    if (req.method === "PATCH" && parts[1]) {
      let b: Record<string, any> = {};
      try { b = await req.json(); } catch { /* empty */ }
      const id = Number(parts[1]);
      if (!Number.isInteger(id)) return json({ error: "Not found" }, 404);
      if (b.hidden !== undefined) await db.sql`UPDATE project_voices SET hidden = ${b.hidden === true}, checked_by = ${me.name} WHERE id = ${id}`;
      if (b.commentOk !== undefined) await db.sql`UPDATE project_voices SET comment_ok = ${b.commentOk === true}, checked_by = ${me.name} WHERE id = ${id}`;
      if (typeof b.comment === "string") await db.sql`UPDATE project_voices SET comment = ${String(b.comment).trim().slice(0, 1000)}, checked_by = ${me.name} WHERE id = ${id}`;
      await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'voice.update', ${String(id)}, ${JSON.stringify({ hidden: b.hidden, commentOk: b.commentOk, edited: typeof b.comment === "string" })}::jsonb)`;
      return json({ voices: await list() });
    }
    return json({ error: "Not allowed" }, 405);
  }

  // Who sent what (SURESH 17 Dec 2026): names, phones and emails an admin adds to a requester, and which requests
  // (s:S-1015) and projects (p:<slug>) belong to them. Admins only: contact details are private.
  if (parts[0] === "requesters") {
    if (!me.admin) return json({ error: "Only admins can see who sent what." }, 403);
    const cleanMembers = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map((m) => clip(m, 120)).filter((m) => /^(s:S-\d{3,6}|p:[a-z0-9-]{2,100})$/.test(m)))].slice(0, 200);
    // Reply to a sender (SURESH 18 Dec 2026), e.g. "please send more details". Email goes out from Raavanaa
    // (request@raavanaa.org); WhatsApp opens on the admin's phone and is only written down here. Either way a team
    // note goes on each request it is about, so everyone sees what was asked and when.
    if (parts[1] === "reply" && req.method === "POST") {
      let b: Record<string, unknown> = {};
      try { b = await req.json(); } catch { /* empty */ }
      const channel = b.channel === "email" ? "email" : "whatsapp";
      const to = clip(b.to, 160), subject = clip(b.subject, 160) || "Your request to Raavanaa", text = clip(b.text, 4000);
      const refs = [...new Set((Array.isArray(b.refs) ? b.refs : []).map((r) => clip(r, 12)).filter((r) => /^S-\d{3,6}$/.test(r)))].slice(0, 50);
      if (!text) return json({ error: "Write the message first." }, 400);
      if (channel === "email") {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return json({ error: "That email does not look right." }, 400);
        if (!mailOn()) return json({ error: "Email sending is not switched on for this site." }, 503);
        const html = `<div style="font-family:Georgia,serif;font-size:16px;line-height:1.55;color:#1f2a24;max-width:560px">${escHtml(text).replace(/\n/g, "<br>")}</div>`;
        const ok = await sendMail(to, subject, text, html, "request@raavanaa.org", "Raavanaa <request@raavanaa.org>");
        if (!ok) return json({ error: "The email could not be sent. Try WhatsApp, or try again later." }, 502);
      }
      const body = `Reply sent by ${channel === "email" ? "email to " + to : "WhatsApp" + (to ? " to " + to : "")}:\n${text}`;
      for (const ref of refs) {
        const [row] = (await db.sql`SELECT id FROM suggestions WHERE ref = ${ref}`) as { id: number }[];
        // Tapping Send on WhatsApp twice must not write the same note twice (SURESH 18 Dec 2026, Pradeep's request).
        if (row) await db.sql`INSERT INTO suggestion_notes (suggestion_id, by_email, by_name, body)
          SELECT ${row.id}, ${me.email}, ${me.name}, ${body} WHERE NOT EXISTS (SELECT 1 FROM suggestion_notes
            WHERE suggestion_id = ${row.id} AND body = ${body} AND created_at > NOW() - INTERVAL '30 minutes')`;
      }
      try { await db.sql`INSERT INTO audit_log (actor, action, target) VALUES (${me.email}, ${"requester.reply." + channel}, ${refs.join(" ").slice(0, 200)})`; } catch { /* nice-to-have */ }
      return json({ ok: true, sent: channel === "email" });
    }
    if (req.method === "GET") {
      const rows = await db.sql`SELECT id, name, phone, email, note, members, updated_by, updated_at FROM requester_people ORDER BY id`;
      return json({ people: rows });
    }
    if (req.method === "PUT") {
      let b: Record<string, unknown> = {};
      try { b = await req.json(); } catch { /* empty */ }
      const name = clip(b.name, 120), phone = clip(b.phone, 60), email = clip(b.email, 160).toLowerCase(), note = clip(b.note, 1000);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "That email does not look right." }, 400);
      const members = cleanMembers(b.members);
      if (!members.length) return json({ error: "Nothing to save this person to." }, 400);
      // One row per person: rows that share a request or project with this one are folded into it.
      const old = (await db.sql`SELECT id, members FROM requester_people WHERE members && ${members}::text[] ORDER BY id`) as { id: number; members: string[] }[];
      const all = cleanMembers([...members, ...(b.merge === false ? [] : old.flatMap((r) => r.members))]);
      const keep = old.length ? old[0].id : 0;
      if (keep) {
        await db.sql`UPDATE requester_people SET name = ${name}, phone = ${phone}, email = ${email}, note = ${note}, members = ${all}::text[], updated_by = ${me.name}, updated_at = NOW() WHERE id = ${keep}`;
        const drop = old.slice(1).map((r) => r.id);
        if (drop.length) await db.sql`DELETE FROM requester_people WHERE id = ANY(${drop}::int[])`;
      } else {
        await db.sql`INSERT INTO requester_people (name, phone, email, note, members, updated_by) VALUES (${name}, ${phone}, ${email}, ${note}, ${all}::text[], ${me.name})`;
      }
      try { await db.sql`INSERT INTO audit_log (actor, action, target) VALUES (${me.email}, 'requester.save', ${clip(name || members[0], 120)})`; } catch { /* nice-to-have */ }
      return json({ ok: true });
    }
    // Take one request or project away from the person it was put with by hand.
    if (req.method === "DELETE" && parts[1]) {
      const m = clip(decodeURIComponent(parts[1]), 120);
      await db.sql`UPDATE requester_people SET members = array_remove(members, ${m}), updated_by = ${me.name}, updated_at = NOW() WHERE ${m} = ANY(members)`;
      return json({ ok: true });
    }
    return json({ error: "Not found" }, 404);
  }

  if (parts[0] === "traffic" && req.method === "GET") {
    const q = new URL(req.url).searchParams;
    const dayOk = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
    const to = dayOk(q.get("to")) ? new Date(dayOk(q.get("to")) + "T00:00:00Z") : new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
    const end = new Date(to.getTime() + 864e5);
    const from = dayOk(q.get("from")) ? new Date(dayOk(q.get("from")) + "T00:00:00Z") : new Date(end.getTime() - 7 * 864e5);
    if (!(from < end) || end.getTime() - from.getTime() > 800 * 864e5) return json({ error: "Pick a period of up to two years." }, 400);
    try { return json(await summary(db, from, end, q.get("tz") || "UTC")); }
    catch (e) { console.log("traffic:", (e as Error).message); return json({ error: "Could not read the traffic record." }, 500); }
  }

  // Evidence files, streamed part by part from Netlify Blobs (team only).
  if (parts[0] === "files" && parts[1] && req.method === "GET") return sendFile(db, context, parts[1]);

  // Champions: trusted local volunteers who visit requests (SURESH, 10 Nov 2026).
  if (parts[0] === "champions") {
    const DISTRICTS = ["Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota", "Jaffna", "Kalutara",
      "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara", "Monaragala", "Mullaitivu", "Nuwara Eliya",
      "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya"];
    const read = (b: Record<string, any>) => ({
      name: clip(b.name, 80), phone: clip(b.phone, 40), email: clip(b.email, 120).toLowerCase(),
      district: DISTRICTS.includes(b.district) ? b.district : "", areas: clip(b.areas, 300), note: clip(b.note, 500),
    });
    const list = async () => db.sql`
      SELECT c.*, (SELECT COUNT(*)::int FROM suggestions s WHERE s.champion_id = c.id) AS visits
      FROM champions c ORDER BY c.active DESC, c.district, c.name`;
    if (req.method === "GET" && !parts[1]) return json({ champions: await list(), districts: DISTRICTS });
    let b: Record<string, any> = {};
    try { b = await req.json(); } catch { /* empty */ }
    if (req.method === "POST" && !parts[1]) {
      const c = read(b);
      if (!c.name || !c.phone || !c.district) return json({ error: "Add a name, a phone number and a district." }, 400);
      await db.sql`INSERT INTO champions (name, phone, email, district, areas, note, added_by) VALUES (${c.name}, ${c.phone}, ${c.email}, ${c.district}, ${c.areas}, ${c.note}, ${me.email})`;
      await db.sql`INSERT INTO audit_log (actor, action, target) VALUES (${me.email}, 'champion.add', ${c.name})`;
      return json({ champions: await list() });
    }
    if (req.method === "PATCH" && parts[1]) {
      const id = Number(parts[1]) || 0;
      if (b.active !== undefined) await db.sql`UPDATE champions SET active = ${!!b.active} WHERE id = ${id}`;
      if (b.name !== undefined) {
        const c = read(b);
        if (!c.name || !c.phone || !c.district) return json({ error: "Add a name, a phone number and a district." }, 400);
        await db.sql`UPDATE champions SET name = ${c.name}, phone = ${c.phone}, email = ${c.email}, district = ${c.district}, areas = ${c.areas}, note = ${c.note} WHERE id = ${id}`;
      }
      await db.sql`INSERT INTO audit_log (actor, action, target) VALUES (${me.email}, 'champion.update', ${String(id)})`;
      return json({ champions: await list() });
    }
    return json({ error: "Not allowed" }, 405);
  }

  // "I'd like to give" (SURESH, 12 Nov 2026): people who asked to give. A volunteer replies to each one personally.
  //   GET   /api/portal/pledges        the list, newest first, the unanswered ones on top
  //   PATCH /api/portal/pledges/:ref   { status: new | replied | received | closed, note, country }
  if (parts[0] === "pledges") {
    const PSTATUS = ["new", "replied", "received", "closed"];
    const list = async () => ((await db.sql`
      SELECT * FROM give_requests ORDER BY (status = 'new') DESC, (status = 'replied') DESC, received_at DESC LIMIT 500`) as Record<string, any>[]).map((r) => ({
      id: r.ref, at: r.received_at, name: r.name, contact: r.contact, amount: r.amount, kind: r.kind, project: r.project_slug, moment: r.moment_code,
      tribute: r.tribute || null, amountValue: Number(r.amount_value) || 0, message: r.message, lang: r.lang, status: r.status, note: r.team_note, by: r.handled_by, handledAt: r.handled_at,
      listing: r.listing || "both", listAs: r.listing_words || "",
      country: r.country || "", currency: r.currency || "", receivedOn: r.received_on ? new Date(r.received_on).toISOString().slice(0, 10) : "",
    }));
    if (req.method === "GET" && !parts[1]) return json({ pledges: await list() });
    if (req.method === "PATCH" && parts[1]) {
      let b: Record<string, any> = {};
      try { b = await req.json(); } catch { /* empty */ }
      const ref = clip(parts[1], 20);
      const [row] = await db.sql<{ id: number }>`SELECT id FROM give_requests WHERE ref = ${ref}`;
      if (!row) return json({ error: "Not found" }, 404);
      if (b.status !== undefined) {
        if (!PSTATUS.includes(b.status)) return json({ error: "Unknown status" }, 400);
        await db.sql`UPDATE give_requests SET status = ${b.status}, handled_by = ${me.name}, handled_at = NOW() WHERE id = ${row.id}`;
        // Open Books: "Gift received" keeps the day it came (Received on /money); Reopen takes it back to Promised.
        if (b.status === "received") await db.sql`UPDATE give_requests SET received_on = COALESCE(received_on, CURRENT_DATE) WHERE id = ${row.id}`;
        // Project Smile (SURESH 25 Dec 2026): once a gift for a project is received, the giver's private page exists at once.
        // One link per gift; the team finds it at the top of the dashboard with Copy and Send on WhatsApp.
        if (b.status === "received") {
          try {
            const [gr] = await db.sql<Record<string, any>>`SELECT ref, name, project_slug, tribute FROM give_requests WHERE id = ${row.id}`;
            const tr = gr && gr.tribute ? (typeof gr.tribute === "string" ? JSON.parse(gr.tribute) : gr.tribute) : null;
            if (gr && gr.project_slug) await db.sql`INSERT INTO project_sponsor_links (slug, give_ref, to_name, in_name, created_by)
              SELECT ${gr.project_slug}, ${gr.ref}, ${clip(gr.name || "Our sponsor", 120)}, ${clip((tr && tr.name) || "", 120)}, ${me.email}
              WHERE NOT EXISTS (SELECT 1 FROM project_sponsor_links WHERE give_ref = ${gr.ref})`;
          } catch { /* the gift is saved either way; the link can still be made by hand */ }
        }
        if (b.status === "new" || b.status === "replied") await db.sql`UPDATE give_requests SET received_on = NULL WHERE id = ${row.id}`;
      }
      // Where the giver gives from (Open Books), set or corrected by the team; a country name only.
      if (b.country !== undefined) await db.sql`UPDATE give_requests SET country = ${clip(b.country, 40).replace(/[^\p{L} .'()-]/gu, "")} WHERE id = ${row.id}`;
      if (b.note !== undefined) await db.sql`UPDATE give_requests SET team_note = ${clip(b.note, 1000)} WHERE id = ${row.id}`;
      await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'give_request.update', ${ref}, ${JSON.stringify({ status: b.status, note: b.note !== undefined, country: b.country })}::jsonb)`;
      return json({ pledges: await list() });
    }
    return json({ error: "Not allowed" }, 405);
  }

  // Money books (Follow every rupee, SURESH 26 Nov 2026, option B). Every cost and every hand-over to an organiser is
  // checked by a second team member (never the one who entered it) before it shows on the project's money page.
  //   GET    /api/portal/books                      every cost (checked or not), hand-over, received gift and closed book
  //   POST   /api/portal/books/costs                { slug, item, line, amount, date, note, image }   a cost the team enters
  //   PATCH  /api/portal/books/costs/:id            { check } | { hidden } | { item, line, amount, date } (a change clears the check)
  //   POST   /api/portal/books/handovers            { slug, amount, date, method, to_name, to_role, note }
  //   PATCH  /api/portal/books/handovers/:id        { check } | { hidden }
  //   PATCH  /api/portal/books/gifts/:ref           { sent, arrived, fee }  what the giver sent, what reached the bank, the fee
  //   POST   /api/portal/books/close                { slug, leftover, leftover_to }   close the books (nothing waiting)
  //   DELETE /api/portal/books/close/:slug          admin: open them again
  if (parts[0] === "books") {
    const all = async () => {
      const costs = ((await db.sql`SELECT id, slug, title, body, image, amount, line, spent_on, posted_by, entered_email, checked_by, checked_email, checked_at, hidden, created_at FROM project_updates WHERE kind = 'receipt' ORDER BY created_at DESC LIMIT 1000`) as Record<string, any>[])
        .map((c) => ({ id: c.id, slug: c.slug, item: c.title, note: c.body, image: photoUrl(c.image), amount: Number(c.amount) || 0, line: c.line, date: day(c.spent_on || c.created_at),
          by: String(c.posted_by || "").startsWith("day:") ? "the organiser (phone link)" : c.posted_by, mine: !!c.entered_email && c.entered_email === me.email,
          checkedBy: c.checked_by, checkedAt: c.checked_at, hidden: c.hidden }));
      const handovers = ((await db.sql`SELECT * FROM money_handovers ORDER BY created_at DESC`) as Record<string, any>[])
        .map((h) => ({ id: h.id, slug: h.slug, amount: Number(h.amount) || 0, date: day(h.handed_on), method: h.method, to: h.to_name, role: h.to_role, note: h.note, token: h.token,
          confirmed: h.confirmed_at, confirmedName: h.confirmed_name, by: h.entered_by, mine: h.entered_email === me.email, checkedBy: h.checked_by, checkedAt: h.checked_at, hidden: h.hidden }));
      const gifts = ((await db.sql`SELECT ref, name, project_slug, amount, amount_value, currency, country, sent_value, arrived_lkr, fee_lkr, received_on, status FROM give_requests WHERE project_slug <> '' AND status IN ('new', 'replied', 'received') ORDER BY received_at`) as Record<string, any>[])
        .map((g) => ({ ref: g.ref, name: g.name, slug: g.project_slug, said: g.amount, counted: Number(g.amount_value) || 0, currency: g.currency, country: g.country,
          sent: Number(g.sent_value) || 0, arrived: Number(g.arrived_lkr) || 0, fee: Number(g.fee_lkr) || 0, receivedOn: day(g.received_on), status: g.status }));
      const closed = ((await db.sql`SELECT * FROM money_books`) as Record<string, any>[])
        .map((c) => ({ slug: c.slug, leftover: Number(c.leftover_amount) || 0, to: c.leftover_to, by: c.closed_by, at: c.closed_at }));
      return json({ costs, handovers, gifts, closed, me: { email: me.email, name: me.name, admin: me.admin } });
    };
    let b: Record<string, any> = {};
    if (req.method !== "GET") { try { b = await req.json(); } catch { /* empty */ } }
    const slugOk = (v: unknown) => /^[a-z0-9-]{1,80}$/.test(String(v || ""));
    const date = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : null);
    const who = me.name || me.email;
    const log = (action: string, target: string, details: unknown) => db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, ${action}, ${target}, ${JSON.stringify(details)}::jsonb)`;
    const isClosed = async (slug: string) => ((await db.sql`SELECT 1 FROM money_books WHERE slug = ${slug} AND closed_at IS NOT NULL`) as unknown[]).length > 0;
    const SECOND = "A second team member has to check this: you entered it. Ask someone else on the team to press Check.";
    if (req.method === "GET" && !parts[1]) return all();
    if (parts[1] === "costs") {
      const id = Number(parts[2]) || 0;
      if (req.method === "POST" && !id) {
        const item = clip(b.item, 120), amt = amount(b.amount);
        if (!slugOk(b.slug) || !item || !amt) return json({ error: "Pick a project, write what was paid for and the amount" }, 400);
        if (await isClosed(String(b.slug))) return json({ error: "The books of this project are closed." }, 409);
        const image = await savePhoto(context, String(b.slug), b.image);
        if (image === null) return json({ error: "That photo could not be saved. Try another one." }, 400);
        await db.sql`INSERT INTO project_updates (slug, title, body, posted_by, image, kind, amount, line, spent_on, entered_email)
          VALUES (${String(b.slug)}, ${item}, ${lines(b.note, 600)}, ${who}, ${image}, 'receipt', ${amt}, ${clip(b.line, 200)}, ${date(b.date)}, ${me.email})`;
        await log("books.cost.add", String(b.slug), { item, amount: amt });
        return all();
      }
      if (req.method === "PATCH" && id) {
        const [c] = (await db.sql`SELECT slug, entered_email, image FROM project_updates WHERE id = ${id} AND kind = 'receipt'`) as Record<string, any>[];
        if (!c) return json({ error: "Not found" }, 404);
        if (await isClosed(c.slug)) return json({ error: "The books of this project are closed." }, 409);
        if (b.check === true) {
          if (c.entered_email && c.entered_email === me.email) return json({ error: SECOND }, 403);
          if (!c.image) return json({ error: "Add a photo of the receipt first: every cost needs one." }, 400);
          await db.sql`UPDATE project_updates SET checked_by = ${who}, checked_email = ${me.email}, checked_at = NOW() WHERE id = ${id}`;
        } else if (b.check === false) {
          await db.sql`UPDATE project_updates SET checked_by = '', checked_email = '', checked_at = NULL WHERE id = ${id}`;
        } else if (b.hidden !== undefined) {
          await db.sql`UPDATE project_updates SET hidden = ${b.hidden === true} WHERE id = ${id}`;
        } else {
          // Any change to a cost takes its check away: the second person checks the new figures.
          const image = b.image ? await savePhoto(context, c.slug, b.image) : "";
          if (image === null) return json({ error: "That photo could not be saved. Try another one." }, 400);
          await db.sql`UPDATE project_updates SET title = COALESCE(NULLIF(${clip(b.item, 120)}, ''), title), amount = ${amount(b.amount)}, line = ${clip(b.line, 200)},
            spent_on = COALESCE(${date(b.date)}, spent_on), image = COALESCE(NULLIF(${image}, ''), image), entered_email = CASE WHEN entered_email = '' THEN entered_email ELSE ${me.email} END,
            checked_by = '', checked_email = '', checked_at = NULL WHERE id = ${id}`;
        }
        await log("books.cost.update", String(id), { check: b.check, hidden: b.hidden });
        return all();
      }
    }
    if (parts[1] === "handovers") {
      const id = Number(parts[2]) || 0;
      if (req.method === "POST" && !id) {
        const amt = amount(b.amount), to = clip(b.to_name, 80);
        if (!slugOk(b.slug) || !amt || !to) return json({ error: "Pick a project and write the amount and who received it" }, 400);
        const method = ["bank", "cash", "other"].includes(String(b.method)) ? String(b.method) : "";
        await db.sql`INSERT INTO money_handovers (slug, amount, handed_on, method, to_name, to_role, note, entered_by, entered_email)
          VALUES (${String(b.slug)}, ${amt}, ${date(b.date)}, ${method}, ${to}, ${clip(b.to_role, 80)}, ${lines(b.note, 600)}, ${who}, ${me.email})`;
        await log("books.handover.add", String(b.slug), { amount: amt, to });
        return all();
      }
      if (req.method === "PATCH" && id) {
        const [h] = (await db.sql`SELECT slug, entered_email FROM money_handovers WHERE id = ${id}`) as Record<string, any>[];
        if (!h) return json({ error: "Not found" }, 404);
        if (b.check === true) {
          if (h.entered_email === me.email) return json({ error: SECOND }, 403);
          await db.sql`UPDATE money_handovers SET checked_by = ${who}, checked_email = ${me.email}, checked_at = NOW() WHERE id = ${id}`;
        } else if (b.check === false) await db.sql`UPDATE money_handovers SET checked_by = '', checked_email = '', checked_at = NULL WHERE id = ${id}`;
        else if (b.hidden !== undefined) await db.sql`UPDATE money_handovers SET hidden = ${b.hidden === true} WHERE id = ${id}`;
        await log("books.handover.update", String(id), { check: b.check, hidden: b.hidden });
        return all();
      }
    }
    if (parts[1] === "gifts" && parts[2] && req.method === "PATCH") {
      const ref = clip(parts[2], 20), num2 = (v: unknown) => Math.max(0, Math.round((Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0) * 100) / 100);
      await db.sql`UPDATE give_requests SET sent_value = ${num2(b.sent)}, arrived_lkr = ${num2(b.arrived)}, fee_lkr = ${num2(b.fee)} WHERE ref = ${ref}`;
      await log("books.gift.bank", ref, { sent: num2(b.sent), arrived: num2(b.arrived), fee: num2(b.fee) });
      return all();
    }
    if (parts[1] === "close") {
      if (req.method === "POST" && !parts[2]) {
        const slug = String(b.slug || "");
        if (!slugOk(slug)) return json({ error: "Pick a project" }, 400);
        const [w] = (await db.sql`SELECT
          (SELECT COUNT(*) FROM project_updates WHERE slug = ${slug} AND kind = 'receipt' AND NOT hidden AND checked_at IS NULL)::int AS costs,
          (SELECT COUNT(*) FROM money_handovers WHERE slug = ${slug} AND NOT hidden AND checked_at IS NULL)::int AS hands`) as Record<string, any>[];
        if (w.costs || w.hands) return json({ error: "Everything has to be checked by a second team member before the books can close." }, 409);
        const left = Math.max(0, amount(b.leftover)), to = clip(b.leftover_to, 200);
        if (left > 0 && !to) return json({ error: "Write where the money left over went." }, 400);
        await db.sql`INSERT INTO money_books (slug, leftover_amount, leftover_to, closed_by, closed_email, closed_at) VALUES (${slug}, ${left}, ${to}, ${who}, ${me.email}, NOW())
          ON CONFLICT (slug) DO UPDATE SET leftover_amount = EXCLUDED.leftover_amount, leftover_to = EXCLUDED.leftover_to, closed_by = EXCLUDED.closed_by, closed_email = EXCLUDED.closed_email, closed_at = NOW()`;
        await log("books.close", slug, { leftover: left, to });
        return all();
      }
      if (req.method === "DELETE" && parts[2]) {
        if (!me.admin) return json({ error: "Only an admin can open closed books again." }, 403);
        await db.sql`UPDATE money_books SET closed_at = NULL WHERE slug = ${clip(parts[2], 80)}`;
        await log("books.reopen", clip(parts[2], 80), {});
        return all();
      }
    }
    return json({ error: "Not allowed" }, 405);
  }

  // Followers & updates (SURESH, 25 Nov 2026, option A: free, WhatsApp by tap).
  //   GET    /api/portal/followers              every follower (with their private number or email) and every update
  //   POST   /api/portal/followers              { slug, name, contact }  add someone by hand (asked on WhatsApp)
  //   DELETE /api/portal/followers/:id          take someone off (no more updates)
  //   POST   /api/portal/followers/:id/thanked  { on }                   tick (or untick) that the team sent them a thank-you
  //   POST   /api/portal/updates                { slug, title, body }    post news: shows on the project page at once
  //   PATCH  /api/portal/updates/:id            { hidden }               hide or show it again
  //   POST   /api/portal/updates/:id/sent       { follow, on }           tick who has been sent it
  // The project day (26 Nov 2026): phone links for the organiser and private thank-you pages for each sponsor.
  //   POST   /api/portal/daylinks         { slug, label }              a new phone link (/day/<token>)
  //   DELETE /api/portal/daylinks/:token                                stop it
  //   POST   /api/portal/thanks           { slug, ref, to, message, from, video, image, letter }   a sponsor's thank-you page
  //   PATCH  /api/portal/thanks/:token    same fields (photos only when sent again), or { hidden }
  if (parts[0] === "daylinks" || parts[0] === "thanks") {
    let b: Record<string, any> = {};
    if (req.method !== "GET") { try { b = await req.json(); } catch { /* empty */ } }
    const slug = String(b.slug || "");
    if (parts[0] === "daylinks") {
      if (req.method === "POST" && !parts[1]) {
        if (!/^[a-z0-9-]{1,80}$/.test(slug)) return json({ error: "Pick a project" }, 400);
        const [l] = (await db.sql`INSERT INTO day_links (slug, label, created_by) VALUES (${slug}, ${clip(b.label, 80)}, ${me.name || me.email}) RETURNING token`) as Record<string, any>[];
        await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'daylink.add', ${slug}, ${JSON.stringify({ label: clip(b.label, 80) })}::jsonb)`;
        return json({ ok: true, token: l.token });
      }
      if (req.method === "DELETE" && parts[1]) {
        await db.sql`UPDATE day_links SET stopped_at = COALESCE(stopped_at, NOW()) WHERE token = ${clip(parts[1], 64)}`;
        await db.sql`INSERT INTO audit_log (actor, action, target) VALUES (${me.email}, 'daylink.stop', ${clip(parts[1], 64)})`;
        return json({ ok: true });
      }
    } else {
      const fields = async () => {
        const image = await savePhoto(context, slug || "thanks", b.image), letter = await savePhoto(context, slug || "thanks", b.letter);
        if (image === null || letter === null) return null;
        return { image, letter, to: clip(b.to, 80), message: lines(b.message, 4000), from: clip(b.from, 200), video: /^https:\/\//.test(String(b.video || "")) ? clip(b.video, 300) : "", ref: clip(b.ref, 20) };
      };
      if (req.method === "POST" && !parts[1]) {
        if (!/^[a-z0-9-]{1,80}$/.test(slug)) return json({ error: "Pick a project" }, 400);
        const f = await fields(); if (!f) return json({ error: "A photo could not be saved. Try another one." }, 400);
        if (!f.to) return json({ error: "Write the sponsor's name" }, 400);
        const [t] = (await db.sql`INSERT INTO sponsor_thanks (slug, give_ref, to_name, message, from_line, image, letter, video, created_by)
          VALUES (${slug}, ${f.ref}, ${f.to}, ${f.message}, ${f.from}, ${f.image}, ${f.letter}, ${f.video}, ${me.name || me.email}) RETURNING token`) as Record<string, any>[];
        await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'thanks.add', ${slug}, ${JSON.stringify({ to: f.to, ref: f.ref })}::jsonb)`;
        return json({ ok: true, token: t.token });
      }
      if (req.method === "PATCH" && parts[1]) {
        const token = clip(parts[1], 64);
        if (b.hidden !== undefined) { await db.sql`UPDATE sponsor_thanks SET hidden = ${b.hidden === true} WHERE token = ${token}`; return json({ ok: true }); }
        const f = await fields(); if (!f) return json({ error: "A photo could not be saved. Try another one." }, 400);
        await db.sql`UPDATE sponsor_thanks SET to_name = COALESCE(NULLIF(${f.to}, ''), to_name), message = ${f.message}, from_line = ${f.from}, video = ${f.video},
          image = COALESCE(NULLIF(${f.image}, ''), image), letter = COALESCE(NULLIF(${f.letter}, ''), letter) WHERE token = ${token}`;
        return json({ ok: true, token });
      }
    }
    return json({ error: "Not allowed" }, 405);
  }

  if (parts[0] === "followers" || parts[0] === "updates") {
    const all = async () => {
      await thankCols(db);
      const followers = ((await db.sql`SELECT id, slug, name, contact, kind, source, token, created_at, stopped_at, thanked_at, thanked_by FROM project_follows ORDER BY created_at`) as Record<string, any>[])
        .map((r) => ({ id: r.id, slug: r.slug, name: r.name, contact: r.contact, kind: r.kind, source: r.source, token: r.token, at: r.created_at, stopped: !!r.stopped_at,
          thanked: r.thanked_at || null, thankedBy: r.thanked_by || "" }));
      const sends = (await db.sql`SELECT update_id, follow_id FROM update_sends`) as Record<string, any>[];
      const links = ((await db.sql`SELECT token, slug, label, created_by, created_at, stopped_at FROM day_links ORDER BY created_at DESC`) as Record<string, any>[])
        .map((l) => ({ token: l.token, slug: l.slug, label: l.label, by: l.created_by, at: l.created_at, stopped: !!l.stopped_at }));
      const linkName = (by: string) => { const l = links.find((x) => `day:${x.token}` === by); return l ? `${l.label || "the organiser"} (phone link)` : by; };
      const updates = ((await db.sql`SELECT id, slug, title, body, posted_by, hidden, image, kind, amount, created_at, waiting FROM project_updates ORDER BY created_at DESC LIMIT 500`) as Record<string, any>[])
        .map((u) => ({ id: u.id, slug: u.slug, title: u.title, body: u.body, by: linkName(u.posted_by), hidden: u.hidden, waiting: !!u.waiting, at: u.created_at, image: photoUrl(u.image), kind: u.kind, amount: Number(u.amount) || 0,
          sent: sends.filter((x) => x.update_id === u.id).map((x) => x.follow_id) }));
      const thanks = ((await db.sql`SELECT token, slug, give_ref, to_name, message, from_line, image, letter, video, created_at, opened_at, hidden FROM sponsor_thanks ORDER BY created_at DESC`) as Record<string, any>[])
        .map((t) => ({ token: t.token, slug: t.slug, ref: t.give_ref, to: t.to_name, message: t.message, from: t.from_line, image: photoUrl(t.image), letter: photoUrl(t.letter), video: t.video, at: t.created_at, opened: t.opened_at, hidden: t.hidden }));
      const givers = ((await db.sql`SELECT ref, name, contact, amount_value, project_slug, tribute, listing FROM give_requests WHERE status <> 'closed' AND project_slug <> '' ORDER BY received_at`) as Record<string, any>[])
        .map((g) => ({ ref: g.ref, name: g.name, contact: g.contact, amount: Number(g.amount_value) || 0, slug: g.project_slug, tribute: g.tribute || null, listing: g.listing || "both" }));
      const switches = await allSwitches(context.deploy?.context === "production");
      // Videos and documents from the phone link (lib/day-media.mts): waiting, public, sponsor's page only. Documents: team only.
      let media: Record<string, unknown>[] = [];
      try {
        const prod = context.deploy?.context === "production";
        const rows = (await db.sql`SELECT id, slug, kind, mime, size, name, blob, caption, status, sender, created_at, decided_by FROM event_materials WHERE store = 'daymedia' AND status <> 'hidden' ORDER BY created_at DESC LIMIT 200`) as Record<string, any>[];
        media = await Promise.all(rows.map(async (r) => ({ id: r.id, slug: r.slug, kind: r.kind, mime: r.mime, size: Number(r.size) || 0, name: r.name, caption: r.caption, status: r.status,
          by: String(r.sender || "").replace(/^day:/, ""), at: r.created_at, decidedBy: r.decided_by, url: await signedUrl(prod, r.blob) })));
      } catch (e) { console.log("portal: phone-link media", e); }
      // Photos shown to the sponsor only (SURESH 26 Dec 2026: "show only to Elankes first").
      const sponsorPhotos = await allSponsorPhotos(context.deploy?.context === "production");
      for (const u of updates as Record<string, any>[]) u.sponsor = (sponsorPhotos[u.slug] || []).includes(u.id);
      return json({ followers, updates, links, thanks, givers, switches, media, sponsorPhotos });
    };
    let b: Record<string, any> = {};
    if (req.method !== "GET") { try { b = await req.json(); } catch { /* empty */ } }
    const slugOk = (v: unknown) => /^[a-z0-9-]{1,80}$/.test(String(v || ""));
    if (parts[0] === "followers") {
      if (req.method === "GET" && !parts[1]) return all();
      // Photos from the day, several at once: the sponsor's page only (first), the public page, or back to hidden.
      if (req.method === "POST" && parts[1] === "photos") {
        const to = ["sponsor", "public", "hidden"].includes(String(b.to)) ? String(b.to) : "";
        const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0).slice(0, 200);
        if (!slugOk(b.slug) || !to || !ids.length) return json({ error: "Pick the photos" }, 400);
        const prod = context.deploy?.context === "production", slug = String(b.slug);
        const rows = (await db.sql`SELECT id, hidden, image, kind FROM project_updates WHERE slug = ${slug} AND id = ANY(${ids}) AND image <> '' AND kind <> 'receipt'`) as Record<string, any>[];
        const got = rows.map((r) => Number(r.id));
        if (to === "sponsor") {
          await db.sql`UPDATE project_updates SET waiting = FALSE WHERE id = ANY(${got})`;
          await setSponsorPhotos(slug, prod, got, []);
          for (const id of got) await photoShown(db, context, slug, id, true);
        } else if (to === "public") {
          await db.sql`UPDATE project_updates SET hidden = FALSE, waiting = FALSE WHERE id = ANY(${got})`;
          for (const r of rows) if (r.hidden) await photoShown(db, context, slug, Number(r.id));
        } else {
          await db.sql`UPDATE project_updates SET hidden = TRUE, waiting = FALSE WHERE id = ANY(${got})`;
          await setSponsorPhotos(slug, prod, [], got);
        }
        await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'photos.set', ${slug}, ${JSON.stringify({ ids: got, to })}::jsonb)`;
        return all();
      }
      // A video from the phone link: public page, the sponsor's page only, or left out (SURESH 26 Dec 2026).
      if (req.method === "POST" && parts[1] === "media") {
        const to = ["public", "sponsor", "hidden", "new"].includes(String(b.to)) ? String(b.to) : "";
        const [it] = (await db.sql`SELECT id, slug, kind, mime, size, name, blob, caption, status FROM event_materials WHERE id = ${Number(b.id) || 0} AND store = 'daymedia'`) as Record<string, any>[];
        if (!it || !to) return json({ error: "Not found" }, 404);
        if (it.kind === "document" && (to === "public" || to === "sponsor")) return json({ error: "Documents stay with the team." }, 400);
        const prod = context.deploy?.context === "production";
        if (it.kind === "video") await linkVideo(it.slug, prod, it.blob, String(it.caption || "").split(": ")[0] || "From the day", it.mime, Number(it.size) || 0, to === "sponsor");
        await db.sql`UPDATE event_materials SET status = ${to}, decided_by = ${me.name || me.email}, decided_at = NOW() WHERE id = ${it.id}`;
        await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'day-media.set', ${String(it.slug)}, ${JSON.stringify({ id: it.id, to })}::jsonb)`;
        return all();
      }
      // The project's two notice switches (SURESH 26 Dec 2026): email me / tell the sponsor and followers.
      if (req.method === "POST" && parts[1] === "switches") {
        if (!slugOk(b.slug)) return json({ error: "Pick a project" }, 400);
        const v = await setSwitches(String(b.slug), context.deploy?.context === "production", { alert_me: typeof b.alert_me === "boolean" ? b.alert_me : undefined, tell_people: typeof b.tell_people === "boolean" ? b.tell_people : undefined });
        await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'switches.set', ${String(b.slug)}, ${JSON.stringify(v)}::jsonb)`;
        return all();
      }
      if (req.method === "POST" && !parts[1]) {
        if (!slugOk(b.slug)) return json({ error: "Pick a project" }, 400);
        if (!(await addFollower(db, String(b.slug), clip(b.name, 80), clip(b.contact, 120), "team"))) return json({ error: "Add a WhatsApp number or an email" }, 400);
        await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'follower.add', ${String(b.slug)}, ${JSON.stringify({ name: clip(b.name, 80) })}::jsonb)`;
        return all();
      }
      // Send thank you (23 Dec 2026): tick a follower as thanked after the team's WhatsApp or email opened, or untick.
      if (req.method === "POST" && parts[1] && parts[2] === "thanked") {
        const fid = Number(parts[1]) || 0;
        await thankCols(db);
        if (b.on === false) await db.sql`UPDATE project_follows SET thanked_at = NULL, thanked_by = '' WHERE id = ${fid}`;
        else await db.sql`UPDATE project_follows SET thanked_at = NOW(), thanked_by = ${me.name || me.email} WHERE id = ${fid}`;
        await db.sql`INSERT INTO audit_log (actor, action, target) VALUES (${me.email}, ${b.on === false ? "follower.unthank" : "follower.thank"}, ${String(fid)})`;
        return all();
      }
      if (req.method === "DELETE" && parts[1]) {
        await db.sql`UPDATE project_follows SET stopped_at = COALESCE(stopped_at, NOW()) WHERE id = ${Number(parts[1]) || 0}`;
        await db.sql`INSERT INTO audit_log (actor, action, target) VALUES (${me.email}, 'follower.remove', ${String(Number(parts[1]) || 0)})`;
        return all();
      }
    } else {
      if (req.method === "POST" && !parts[1]) {
        const title = clip(b.title, 140), body = lines(b.body, 3000);
        if (!slugOk(b.slug) || !title) return json({ error: "Pick a project and write a short title" }, 400);
        const image = await savePhoto(context, String(b.slug), b.image);
        if (image === null) return json({ error: "That photo could not be saved. Try another one." }, 400);
        await db.sql`INSERT INTO project_updates (slug, title, body, posted_by, image, kind) VALUES (${String(b.slug)}, ${title}, ${body}, ${me.name || me.email}, ${image}, ${b.live ? "live" : "news"})`;
        await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'update.post', ${String(b.slug)}, ${JSON.stringify({ title })}::jsonb)`;
        return all();
      }
      const id = Number(parts[1]) || 0;
      if (req.method === "PATCH" && id && !parts[2]) {
        const [before] = b.hidden === false ? (await db.sql`SELECT slug, hidden, image, kind FROM project_updates WHERE id = ${id}`) as Record<string, any>[] : [];
        if (b.hidden !== undefined) await db.sql`UPDATE project_updates SET hidden = ${b.hidden === true}, waiting = FALSE WHERE id = ${id}`;
        if (b.hidden === true) { const [r] = (await db.sql`SELECT slug FROM project_updates WHERE id = ${id}`) as Record<string, any>[]; if (r) await setSponsorPhotos(r.slug, context.deploy?.context === "production", [], [id]); }
        // A photo of the day just shown: tell the sponsor and followers if the project's switch is on (grouped, best effort).
        if (before && before.hidden && before.image && before.kind !== "receipt") await photoShown(db, context, before.slug, id);
        if (typeof b.title === "string" && clip(b.title, 140)) await db.sql`UPDATE project_updates SET title = ${clip(b.title, 140)}, body = ${lines(b.body, 3000)} WHERE id = ${id}`;
        return all();
      }
      if (req.method === "POST" && id && parts[2] === "sent") {
        const fid = Number(b.follow) || 0;
        if (b.on === false) await db.sql`DELETE FROM update_sends WHERE update_id = ${id} AND follow_id = ${fid}`;
        else await db.sql`INSERT INTO update_sends (update_id, follow_id, sent_by) VALUES (${id}, ${fid}, ${me.name || me.email}) ON CONFLICT DO NOTHING`;
        return all();
      }
    }
    return json({ error: "Not allowed" }, 405);
  }

  // Sponsors added by hand (projects.json "funders") taken off a project (SURESH, 22 Nov 2026).
  //   GET    /api/portal/funders           the ones taken off
  //   POST   /api/portal/funders           { slug, name, amount }  take one off (admin)
  //   DELETE /api/portal/funders/:id       put it back (admin)
  if (parts[0] === "funders") {
    const list = async () => ((await db.sql`SELECT id, slug, name, amount, removed_by, removed_at FROM funder_removals ORDER BY removed_at DESC`) as Record<string, any>[])
      .map((r) => ({ id: r.id, slug: r.slug, name: r.name, amount: Number(r.amount), by: r.removed_by, at: r.removed_at }));
    if (req.method === "GET" && !parts[1]) return json({ removed: await list() });
    if (!me.admin) return json({ error: "Only an admin can change sponsors." }, 403);
    if (req.method === "POST" && !parts[1]) {
      let b: Record<string, any> = {};
      try { b = await req.json(); } catch { /* empty */ }
      const slug = clip(b.slug, 80), name = clip(b.name, 120), amt = Number(b.amount) || 0;
      if (!slug || !name) return json({ error: "Missing project or name" }, 400);
      await db.sql`INSERT INTO funder_removals (slug, name, amount, removed_by) VALUES (${slug}, ${name}, ${amt}, ${me.name || me.email}) ON CONFLICT (slug, name, amount) DO NOTHING`;
      await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'funder.remove', ${slug}, ${JSON.stringify({ name, amount: amt })}::jsonb)`;
      return json({ removed: await list() });
    }
    if (req.method === "DELETE" && parts[1]) {
      const id = Number(parts[1]) || 0;
      const [r] = await db.sql<{ slug: string; name: string; amount: number }>`DELETE FROM funder_removals WHERE id = ${id} RETURNING slug, name, amount`;
      if (r) await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'funder.restore', ${r.slug}, ${JSON.stringify({ name: r.name, amount: Number(r.amount) })}::jsonb)`;
      return json({ removed: await list() });
    }
    return json({ error: "Not allowed" }, 405);
  }

  // Add a need by hand (SURESH 28 Nov 2026): a need that came by WhatsApp, email, a photo of a paper sheet or a phone
  // call becomes a request in the same list, with its own S-number. Files (voice notes, photos) go up afterwards through
  // /api/suggest/evidence with the upload code returned here. Anything not known yet says "To ask on the call".
  if (parts[0] === "suggestions" && parts.length === 1 && req.method === "POST") {
    let b: Record<string, any> = {};
    try { b = await req.json(); } catch { /* empty */ }
    const SOURCES = ["WhatsApp", "Email", "Paper sheet", "Phone call", "In person", "Other"];
    const source = SOURCES.includes(b.source) ? b.source : "Other";
    const ASK = "To ask on the call";
    const contact = clip(b.contact, 120), reach = clip(b.reach, 120);
    const description = lines(b.description, 1000);
    const files = Math.max(0, Math.min(4, Number(b.files) || 0));
    if (!contact) return json({ error: "Add their name." }, 400);
    if (!reach) return json({ error: "Add their phone, WhatsApp or email, so someone can call them back." }, 400);
    if (!description && !files) return json({ error: "Write what they asked for, or add their voice note or photo." }, 400);
    const city = clip(b.city, 60) || ASK, village = clip(b.village, 80) || ASK, children = clip(b.children, 30) || ASK;
    const place = [village, city].filter((x) => x !== ASK).join(", ");
    const first = description.split(/[.!?\n]/)[0];
    const title = clip(b.title, 120) || (first ? clip(first, 70) + (first.length > 70 ? "…" : "") : `Need sent by ${contact}${place ? ` from ${place}` : ""}`);
    const inName = clip(b.incharge_name, 120), inPhone = clip(b.incharge_phone, 40);
    const requestType = inName && inPhone ? "referred" : "open";
    const additional = `Came in by: ${source} (added by hand by ${me.name})`;
    const nonce = files ? crypto.randomUUID() : "";
    const ALPHA = "abcdefghjkmnpqrstuvwxyz23456789";
    const endorse = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => ALPHA[x % ALPHA.length]).join("");
    const [row] = await db.sql<{ id: number; ref: string }>`
      INSERT INTO suggestions (ref, title, category, focus, description, city, village, location, children, contact, reach, trusted, additional, upload_nonce, no_evidence, endorse_token, member_email, request_type, incharge_name, incharge_phone, incharge_email)
      VALUES ('S-' || nextval('suggestion_ref_seq'), ${title}, ${"Other"}, ${[] as string[]}, ${description || `Sent as a ${source} voice note or photo. Listen to or look at the files, then call them back.`},
              ${city}, ${village}, ${place}, ${children}, ${contact}, ${reach}, ${""}, ${additional}, ${nonce}, ${!files}, ${endorse}, ${""}, ${requestType}, ${requestType === "referred" ? inName : ""}, ${requestType === "referred" ? inPhone : ""}, ${""})
      RETURNING id, ref`;
    await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'suggestion.added_by_hand', ${row.ref}, ${JSON.stringify({ source })}::jsonb)`;
    return json({ ok: true, ref: row.ref, upload: nonce });
  }

  if (parts[0] === "suggestions" && parts.length === 1 && req.method === "GET") {
    return json({ suggestions: await allSuggestions(db) });
  }

  if (parts[0] === "suggestions" && parts[1]) {
    const ref = clip(parts[1], 20);
    const [row] = await db.sql<{ id: number }>`SELECT id FROM suggestions WHERE ref = ${ref}`;
    if (!row) return json({ error: "Not found" }, 404);
    let body: Record<string, any> = {};
    try { body = await req.json(); } catch { /* empty body */ }

    if (parts[2] === "analyse" && req.method === "POST") {
      // Start the AI check: mark it running here, where the team sign-in is checked, then hand it to the background
      // function with a one-time job code.
      if (!Netlify.env.get("GEMINI_API_KEY")) {
        await db.sql`UPDATE suggestions SET ai_status = 'failed', ai_error = 'GEMINI_API_KEY is not set in Netlify for this site yet.', ai_at = NOW() WHERE id = ${row.id}`;
        return json({ error: "GEMINI_API_KEY is not set in Netlify for this site yet." }, 503);
      }
      const job = crypto.randomUUID();
      await db.sql`UPDATE suggestions SET ai_status = 'running', ai_error = '', ai_job = ${job}, ai_by = ${me.email}, ai_at = NOW() WHERE id = ${row.id}`;
      const res = await fetch(new URL("/.netlify/functions/analyse-background", req.url), {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref, job }),
      }).catch((e) => ({ ok: false, status: 0, statusText: String(e) }) as Response);
      if (!res.ok) {
        const msg = `The AI check could not start (${res.status || "no answer"}).`;
        await db.sql`UPDATE suggestions SET ai_status = 'failed', ai_error = ${msg}, ai_job = '' WHERE id = ${row.id}`;
        return json({ error: msg }, 502);
      }
      return json({ ok: true, started: true }, 202);
    }

    // Approve and post (SURESH 22 Nov 2026: "Give me the approval directly from now. So I can customize and create the
    // page and post it."). An admin sends the page as written in the portal boxes ({ profile }); it is saved, approved
    // for sharing and put live on Projects in one go. Pressed again on a live project, it updates the live page.
    // Without a profile it works as the old Publish now (page already approved for sharing).
    if (parts[2] === "publish" && req.method === "POST") {
      if (!me.admin) return json({ error: "Only an admin can approve and post." }, 403);
      if (body.profile) {
        const profile = cleanProfile(body.profile);
        if (!profile.title) return json({ error: "Give the page a title first." }, 400);
        await db.sql`UPDATE suggestions SET share_ok = TRUE, share_ok_by = CASE WHEN share_ok THEN share_ok_by ELSE ${me.name} END,
          share_ok_at = COALESCE(share_ok_at, NOW()), profile = ${JSON.stringify(profile)}::jsonb, updated_at = NOW() WHERE id = ${row.id}`;
      }
      const [r] = await db.sql<Record<string, any>>`SELECT status, project_slug, share_ok, profile FROM suggestions WHERE id = ${row.id}`;
      const live = r.status === "project" && r.project_slug;
      if (live && !body.profile) return json({ ok: true, slug: r.project_slug });
      if (!r.share_ok || !(r.profile || {}).title) return json({ error: "Make the page first (Approve page for sharing)." }, 400);
      // A page made by hand in projects.json for this request (from_request) is already live: never make a second one.
      if (!live) {
        try {
          const pj = await (await fetch(new URL("/projects.json", req.url))).json();
          const [{ ref }] = (await db.sql`SELECT ref FROM suggestions WHERE id = ${row.id}`) as { ref: string }[];
          const hand = (pj.projects || []).find((p: any) => p.from_request === ref && !p.hidden && !p.review);
          if (hand) return json({ error: `Already live as "${hand.title}" (/projects/${hand.slug}). Nothing new was posted.` }, 409);
        } catch { /* projects.json not readable: carry on */ }
      }
      if (!live) await db.sql`UPDATE suggestions SET approved_by = ${me.name}, approved_at = NOW(), updated_at = NOW() WHERE id = ${row.id}`;
      const slug = await makeProject(db, row.id, { email: me.email, name: me.name }, live ? "update" : "publish");
      return json({ ok: true, slug, updated: !!live });
    }

    // Step 6: create the Initiated project from the request. It shows on the website straight away (next to projects.json).
    if (parts[2] === "project" && req.method === "POST") {
      const [r] = await db.sql<Record<string, any>>`SELECT * FROM suggestions WHERE id = ${row.id}`;
      if (r.status === "project" && r.project_slug) return json({ ok: true, slug: r.project_slug });
      if (r.status !== "approved") return json({ error: "It needs to be approved first." }, 400);
      const q = r.plan || {};
      const budget = (q.lines || []).filter((x: any) => x.item && x.amount > 0);
      if (!budget.length || !(q.expect || []).length) return json({ error: "Add the budget and what the organisers hope for first." }, 400);
      const slug = await makeProject(db, row.id, { email: me.email, name: me.name }, "portal");
      return json({ ok: true, slug });
    }

    // Delete a test request for good (SURESH 7 Dec 2026: "We have to delete all the tests."). Admins only, and never one
    // that is already a project. Its notes, vouches and files go with it; the action is kept in the audit log.
    if (!parts[2] && req.method === "DELETE") {
      if (!me.admin) return json({ error: "Only an admin can delete a request." }, 403);
      const [r] = await db.sql<Record<string, any>>`SELECT ref, title, status, project_slug FROM suggestions WHERE id = ${row.id}`;
      if (r.status === "project" || r.project_slug) return json({ error: "This request is already a project. It cannot be deleted here." }, 400);
      const files = (await db.sql<{ file_key: string; parts: number }>`SELECT file_key, parts FROM suggestion_files WHERE suggestion_id = ${row.id}`) as { file_key: string; parts: number }[];
      const store = evidenceStore(context);
      for (const f of files) for (let n = 0; n < Math.max(1, f.parts || 1); n++) await store.delete(`${f.file_key}/${n}`).catch(() => {});
      await db.sql`DELETE FROM suggestions WHERE id = ${row.id}`;
      await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'suggestion.deleted', ${ref}, ${JSON.stringify({ title: r.title, files: files.length })}::jsonb)`;
      return json({ ok: true, deleted: ref });
    }

    if (parts[2] === "notes" && req.method === "POST") {
      const text = clip(body.text, 2000);
      if (!text) return json({ error: "Write a note first." }, 400);
      await db.sql`INSERT INTO suggestion_notes (suggestion_id, by_email, by_name, body) VALUES (${row.id}, ${me.email}, ${me.name}, ${text})`;
      await db.sql`INSERT INTO audit_log (actor, action, target) VALUES (${me.email}, 'suggestion.note', ${ref})`;
    } else if (!parts[2] && req.method === "PATCH") {
      const changes: Record<string, unknown> = {};
      if (body.status !== undefined && !STATUSES.includes(body.status)) return json({ error: "Unknown status" }, 400);
      if (body.assigned !== undefined) {
        changes.assigned = clip(body.assigned, 80);
        await db.sql`UPDATE suggestions SET assigned = ${changes.assigned as string}, updated_at = NOW() WHERE id = ${row.id}`;
      }
      if (body.visit !== undefined) {
        const v = /^\d{4}-\d{2}-\d{2}$/.test(String(body.visit)) ? String(body.visit) : null;
        changes.visit = v;
        await db.sql`UPDATE suggestions SET visit_date = ${v}, updated_at = NOW() WHERE id = ${row.id}`;
      }
      if (body.onboard !== undefined && typeof body.onboard === "object") {
        const o = body.onboard;
        const clean = {
          explained: !!o.explained, showed: !!o.showed, safety: !!o.safety, test: !!o.test,
          contact: o.contact === "trusted" ? "trusted" : "self",
          trusted: { name: clip(o.trusted?.name, 80), relation: clip(o.trusted?.relation, 60), phone: clip(o.trusted?.phone, 40) },
        };
        changes.onboard = clean;
        await db.sql`UPDATE suggestions SET onboard = ${JSON.stringify(clean)}::jsonb, updated_at = NOW() WHERE id = ${row.id}`;
      }
      // Step 1: who takes it (and when).
      if (body.assigned !== undefined) await db.sql`UPDATE suggestions SET taken_at = ${changes.assigned ? new Date().toISOString() : null} WHERE id = ${row.id}`;
      // Step 3: which Champion visits.
      if (body.champion !== undefined) {
        const cid = Number(body.champion) || null;
        changes.champion = cid;
        await db.sql`UPDATE suggestions SET champion_id = ${cid}, updated_at = NOW() WHERE id = ${row.id}`;
      }
      // Step 2: the first call and the details it collects. The exact place stays private to the team.
      if (body.details !== undefined && typeof body.details === "object") {
        const d = body.details;
        const clean = { title: clip(d.title, 120), story: lines(d.story, 4000), org: clip(d.org, 120), place: clip(d.place, 200), evidenceSeen: !!d.evidenceSeen };
        changes.details = { title: clean.title };
        await db.sql`UPDATE suggestions SET details = ${JSON.stringify(clean)}::jsonb, updated_at = NOW() WHERE id = ${row.id}`;
      }
      if (body.called !== undefined) {
        const c = /^\d{4}-\d{2}-\d{2}$/.test(String(body.called)) ? String(body.called) : null;
        changes.called = c;
        await db.sql`UPDATE suggestions SET called = ${c}, updated_at = NOW() WHERE id = ${row.id}`;
      }
      // Step 5: the budget, line by line, and what the organisers hope for.
      if (body.plan !== undefined && typeof body.plan === "object") {
        const q = body.plan;
        const clean = {
          lines: (Array.isArray(q.lines) ? q.lines : []).slice(0, 30).map((x: any) => ({ item: clip(x?.item, 160), amount: amount(x?.amount) })).filter((x: any) => x.item || x.amount),
          expect: (Array.isArray(q.expect) ? q.expect : []).slice(0, 6).map((x: unknown) => clip(x, 200)).filter(Boolean),
        };
        changes.plan = { lines: clean.lines.length, total: clean.lines.reduce((a: number, x: any) => a + x.amount, 0) };
        await db.sql`UPDATE suggestions SET plan = ${JSON.stringify(clean)}::jsonb, updated_at = NOW() WHERE id = ${row.id}`;
      }
      if (body.status !== undefined) {
        const [cur0] = await db.sql<Record<string, any>>`SELECT status, verified_by FROM suggestions WHERE id = ${row.id}`;
        // Step 4: only an admin approves, and not the person who visited (unless they say they did both).
        if (body.status === "approved") {
          if (!me.admin) return json({ error: "Only an admin can approve." }, 403);
          if (cur0.status !== "verified") return json({ error: "It needs the visit first." }, 400);
          const own = !!cur0.verified_by && cur0.verified_by === me.name;
          if (own && body.override !== true) return json({ error: "You verified this visit, so another admin should approve it." }, 403);
          await db.sql`UPDATE suggestions SET approved_by = ${me.name}, approved_at = NOW(), approved_override = ${own} WHERE id = ${row.id}`;
        }
        if (body.status === "project") return json({ error: "Use Create the Initiated project." }, 400);
      }
      if (body.status !== undefined) {
        // Verifying needs the full visit checklist (the same rule as the portal screen).
        if (body.status === "verified") {
          const [cur] = await db.sql<{ onboard: any }>`SELECT onboard FROM suggestions WHERE id = ${row.id}`;
          const o = cur.onboard || {};
          const ok = o.explained && o.showed && o.safety && o.test && (o.contact !== "trusted" || (o.trusted?.name && o.trusted?.phone));
          if (!ok) return json({ error: "Finish the visit checklist first." }, 400);
          await db.sql`UPDATE suggestions SET verified_by = ${me.name}, verified_at = NOW() WHERE id = ${row.id}`;
        }
        changes.status = body.status;
        await db.sql`UPDATE suggestions SET status = ${body.status}, updated_at = NOW() WHERE id = ${row.id}`;
      }
      // "Being reviewed by Raavanaa" (SURESH 30 Nov 2026): an admin marks a request worth taking forward; the sender
      // (and the person in charge) are told by email at once, and the portal shows a WhatsApp button for phones.
      if (body.reviewing !== undefined) {
        if (!me.admin) return json({ error: "Only an admin can mark a request as being reviewed." }, 403);
        const [cur] = await db.sql<Record<string, any>>`SELECT reviewing_at FROM suggestions WHERE id = ${row.id}`;
        if (body.reviewing === true && !cur.reviewing_at) {
          await db.sql`UPDATE suggestions SET reviewing_at = NOW(), reviewing_by = ${me.name}, updated_at = NOW() WHERE id = ${row.id}`;
          await notify(db, row.id, "reviewing");
        } else if (body.reviewing === false) {
          await db.sql`UPDATE suggestions SET reviewing_at = NULL, reviewing_by = '', updated_at = NOW() WHERE id = ${row.id}`;
        }
        changes.reviewing = body.reviewing === true;
      }
      // Send the "we received your request" email again (admins), e.g. for requests from before email was on.
      if (body.resendReceived === true) {
        if (!me.admin) return json({ error: "Only an admin can send it." }, 403);
        await notify(db, row.id, "received", "", undefined, "requester");
        changes.resendReceived = true;
      }
      // One vouch is enough: admins only, and only once someone has vouched (SURESH 20 Nov 2026).
      if (body.vouchOk !== undefined) {
        if (!me.admin) return json({ error: "Only an admin can say one vouch is enough." }, 403);
        if (body.vouchOk === true) {
          const [c] = await db.sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM endorsements WHERE suggestion_id = ${row.id} AND NOT hidden`;
          if (!c || c.n < 1) return json({ error: "Someone needs to vouch first." }, 400);
          await db.sql`UPDATE suggestions SET vouch_ok_by = ${me.name}, vouch_ok_at = NOW(), updated_at = NOW() WHERE id = ${row.id}`;
        } else {
          await db.sql`UPDATE suggestions SET vouch_ok_by = '', vouch_ok_at = NULL, updated_at = NOW() WHERE id = ${row.id}`;
        }
        changes.vouchOk = body.vouchOk === true;
      }
      // Approve the request's page for sharing and vouching, with the profile the team checked.
      if (body.share !== undefined) {
        const ok = body.share === true;
        const profile = cleanProfile(body.profile);
        if (ok && !profile.title) return json({ error: "Give the page a title first." }, 400);
        changes.share = ok;
        if (ok) await db.sql`UPDATE suggestions SET share_ok = TRUE, share_ok_by = ${me.name}, share_ok_at = NOW(), profile = ${JSON.stringify(profile)}::jsonb, updated_at = NOW() WHERE id = ${row.id}`;
        else await db.sql`UPDATE suggestions SET share_ok = FALSE, updated_at = NOW() WHERE id = ${row.id}`;
      }
      const note = clip(body.note, 2000);
      if (note) await db.sql`INSERT INTO suggestion_notes (suggestion_id, by_email, by_name, body) VALUES (${row.id}, ${me.email}, ${me.name}, ${note})`;
      await db.sql`INSERT INTO audit_log (actor, action, target, details) VALUES (${me.email}, 'suggestion.update', ${ref}, ${JSON.stringify(changes)}::jsonb)`;
    } else {
      return json({ error: "Not allowed" }, 405);
    }

    const [r] = await db.sql`SELECT * FROM suggestions WHERE id = ${row.id}`;
    const notes = await db.sql`SELECT by_name, body, created_at FROM suggestion_notes WHERE suggestion_id = ${row.id} ORDER BY created_at`;
    const files = await filesFor(db, [row.id]);
    const endorsed = await endorsementsFor(db, [row.id]);
    return json({ suggestion: shape(r as Record<string, any>, (notes as any[]).map((n) => ({ by: n.by_name, at: n.created_at, text: n.body })), files.get(row.id) || [], endorsed.get(row.id) || []) });
  }

  return json({ error: "Not found" }, 404);
};

export const config: Config = { path: "/api/portal/*" };
