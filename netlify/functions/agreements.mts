// Organiser agreement, saved against each project (SURESH 27 Nov 2026).
//   POST   /api/agree                              a signature from /agree (public; the page also sends the Netlify form,
//                                                  so the team still gets the email)
//   GET    /api/agree/person/:token                 who a personal link is for (fills in the name and role on the page)
//   GET    /api/agree/status/:slug                  public: how many have signed (the tick on the project page; no names)
//   GET    /api/agree/crew/:slug                    public: the crew page /crew (first names + roles of adults who ticked, headcount)
//          (POST /api/agree also takes an optional email and headcount {children, parents, adults}; with kind "crew" it is a
//           volunteer or parent joining the day: saved to project_crew, not as a signature; 24 Dec 2026)
//   PATCH  /api/agreements/crew/:id                 team: {hidden: true|false}
//   GET    /api/agree/sponsor/:token               public: a sponsor's own section on /projects/<slug>/people?s=<token>
//   POST   /api/agree/sponsor/:token/claim         signed in: tie this sponsor link to their account (Keep this in my account)
//   POST   /api/agreements/:slug/sponsors          team: make a sponsor link {give_ref, to_name, in_name, note}
//   PATCH  /api/agreements/sponsors/:token         team: {hidden: true|false}
//   GET    /api/agree/organiser/:token             public: is this phone-for-the-day link live (opens the organiser's tools)
//   POST   /api/agree/own                          organiser (with that token): add {label, assigned_to} or remove {id} his own task
//   POST   /api/agree/task                          public: tick or untick a task on /consent {project, key, done, by}
//   GET    /api/agree/list/:slug                    organiser or team: the crew with waiting names; POST {role, names[]} adds, {remove: id} takes a waiting name off
//   GET    /api/agree/invited/:token                who a personal crew link is for (name and group, while it waits)
//   GET    /api/agreements                          team: every project's agreement count (dashboard, tracker list)
//   GET    /api/agreements/:slug                    team: the tracker for one project (people, signatures, steps)
//   POST   /api/agreements/:slug/people             team: add someone who must sign {name, role, contact, in_charge}
//   PATCH  /api/agreements/people/:id               team: {asked: true} notes the link was sent; {removed: true} takes them off
//   POST   /api/agreements/:slug/signatures         team: a signature that came by email {name, role, organisation, phone, signed_at, person_id}
//   PATCH  /api/agreements/signatures/:id           team: {hidden: true|false}
import { dayAlert } from "../lib/day-alert.mts";
import type { Config, Context } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { addVideo, listVideos, MAX_VIDEO, removeVideo, videoResponse } from "../lib/smile-media.mts";
import { sponsorPhotoIds } from "../lib/sponsor-photos.mts";
import { teamAccess } from "../lib/team-access.mts";
import { dayLinkHolder } from "../lib/day-signin.mts";
import { whoIs } from "../lib/whois.mts";
import data from "../../projects.json" with { type: "json" };

type Row = Record<string, any>;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const clip = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max).replace(/[<>]/g, "");
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;
const FILE_SLUGS = new Set(((data as { projects?: { slug?: string }[] }).projects || []).map((p) => p && p.slug).filter(Boolean) as string[]);

async function projectExists(db: ReturnType<typeof getDatabase>, slug: string) {
  if (!SLUG.test(slug)) return false;
  if (FILE_SLUGS.has(slug)) return true;
  const r = await db.sql`SELECT 1 FROM site_projects WHERE slug = ${slug} LIMIT 1`;
  return r.length > 0;
}
const norm = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9஀-௿]+/g, " ").trim();

// Each person on the list counts as signed when a signature is tied to their link, or carries the same name.
function matchPeople(people: Row[], sigs: Row[]) {
  return people.map((p) => {
    const s = sigs.find((x) => x.person_id === p.id) || (p.name ? sigs.find((x) => !x.person_id && norm(x.name) === norm(p.name)) : undefined);
    return { ...p, signed: s ? { id: s.id, name: s.name, at: s.signed_at, source: s.source } : null };
  });
}

// Small reads for the other tracker steps. Each one may be missing on a database that has not caught up yet.
async function safe<T>(f: () => Promise<T>, d: T): Promise<T> { try { return await f(); } catch { return d; } }

// The optional parts of the agreement (24 Dec 2026): email, the crew for the day (organisers, teachers, parents, helpers; phone and email optional) and the headcount.
async function extras(db: ReturnType<typeof getDatabase>, slug: string, b: Row, sigId: number | null, by: string) {
  const email = clip(b.email, 160);
  if (email && sigId) await safe(async () => { await db.sql`UPDATE agreement_signatures SET email = ${email} WHERE id = ${sigId}`; }, undefined);
  const crew = Array.isArray(b.crew) ? b.crew.slice(0, 40) : [];
  for (const c of crew) {
    const name = clip(c && c.name, 120);
    if (!name) continue;
    await safe(async () => { await db.sql`INSERT INTO project_crew (slug, name, role, phone, email, keep_in_touch, show_name, added_by, signature_id)
      VALUES (${slug}, ${name}, ${clip(c.role, 60)}, ${clip(c.phone, 40)}, ${clip(c.email, 160)}, ${!!c.keep_in_touch}, ${!!c.show_name}, ${by}, ${sigId})`; }, undefined);
  }
  const h = b.headcount || {};
  const num = (v: unknown) => Math.max(0, Math.min(5000, parseInt(String(v ?? ""), 10) || 0));
  const hc = { c: num(h.children), p: num(h.parents), a: num(h.adults) };
  if (hc.c || hc.p || hc.a) await safe(async () => { await db.sql`INSERT INTO project_headcount (slug, children, parents, adults, given_by) VALUES (${slug}, ${hc.c}, ${hc.p}, ${hc.a}, ${by})`; }, undefined);
}

async function tracker(db: ReturnType<typeof getDatabase>, slug: string) {
  const people = (await db.sql`SELECT id, name, role, contact, in_charge, token, added_by, created_at, asked_at FROM agreement_people
    WHERE slug = ${slug} AND NOT removed ORDER BY in_charge DESC, created_at`) as Row[];
  const sigs = (await db.sql`SELECT id, person_id, name, role, organisation, phone, language, version, source, added_by, signed_at, hidden
    FROM agreement_signatures WHERE slug = ${slug} ORDER BY signed_at`) as Row[];
  const live = sigs.filter((s) => !s.hidden);
  const site = await safe(async () => ((await db.sql`SELECT suggestion_id, created_by, created_at FROM site_projects WHERE slug = ${slug}`) as Row[])[0] || null, null as Row | null);
  const sug = site?.suggestion_id ? await safe(async () => ((await db.sql`SELECT id, ref, contact, reach, request_type, incharge_name, incharge_phone, incharge_email, received_at
    FROM suggestions WHERE id = ${site.suggestion_id}`) as Row[])[0] || null, null as Row | null) : null;
  const vouches = sug ? await safe(async () => (await db.sql`SELECT name, role, created_at FROM endorsements WHERE suggestion_id = ${sug.id} AND NOT hidden ORDER BY created_at`) as Row[], [] as Row[]) : [];
  const receipts = await safe(async () => ((await db.sql`SELECT COUNT(*)::int AS n, COALESCE(SUM(amount), 0)::float AS total FROM project_updates WHERE slug = ${slug} AND kind = 'receipt' AND NOT hidden`) as Row[])[0], { n: 0, total: 0 });
  const thanks = await safe(async () => ((await db.sql`SELECT COUNT(*)::int AS n, COUNT(opened_at)::int AS opened FROM sponsor_thanks WHERE slug = ${slug} AND NOT hidden`) as Row[])[0], { n: 0, opened: 0 });
  const handed = await safe(async () => ((await db.sql`SELECT COUNT(*)::int AS n, COALESCE(SUM(amount), 0)::float AS total FROM money_handovers WHERE slug = ${slug}`) as Row[])[0], null as Row | null);
  const crew = (await safe(async () => (await db.sql`SELECT id, name, role, phone, email, keep_in_touch, show_name, added_by, created_at, hidden, (signed_at IS NULL) AS waiting FROM project_crew WHERE slug = ${slug} ORDER BY hidden, created_at`) as Row[], null as Row[] | null))
    ?? await safe(async () => (await db.sql`SELECT id, name, role, phone, email, keep_in_touch, show_name, added_by, created_at, hidden FROM project_crew WHERE slug = ${slug} ORDER BY hidden, created_at`) as Row[], [] as Row[]);
  const headcount = await safe(async () => ((await db.sql`SELECT children, parents, adults, given_by, created_at FROM project_headcount WHERE slug = ${slug} ORDER BY created_at DESC LIMIT 1`) as Row[])[0] || null, null as Row | null);
  const tasks = await safe(async () => (await db.sql`SELECT task_key, done, done_by, done_at FROM project_tasks WHERE slug = ${slug}`) as Row[], [] as Row[]);
  const sponsors = await safe(async () => (await db.sql`SELECT token, give_ref, to_name, in_name, note, created_by, created_at, opened_at, hidden, claimed_email, claimed_at FROM project_sponsor_links WHERE slug = ${slug} ORDER BY created_at`) as Row[], [] as Row[]);
  const gifts = await safe(async () => (await db.sql`SELECT ref, name, amount, status, tribute FROM give_requests WHERE project_slug = ${slug} AND status <> 'closed' ORDER BY received_at`) as Row[], [] as Row[]);
  return {
    slug,
    crew, headcount, tasks, sponsors, videos: await listVideos(slug, PROD), gifts: gifts.map((g) => ({ ref: g.ref, name: g.name, amount: g.amount, status: g.status, in_name: (g.tribute && (typeof g.tribute === "string" ? JSON.parse(g.tribute) : g.tribute).name) || "" })),
    people: matchPeople(people, live),
    signatures: sigs,
    request: sug ? { ref: sug.ref, by: String(sug.contact || "").split(/[,(]/)[0].trim(), at: sug.received_at, type: sug.request_type,
      in_charge: sug.incharge_name ? { name: sug.incharge_name, phone: sug.incharge_phone, email: sug.incharge_email } : null } : null,
    approved: site ? { by: site.created_by, at: site.created_at } : null,
    vouches: vouches.map((v) => ({ name: v.name, role: v.role, at: v.created_at })),
    receipts, thanks, handed,
  };
}

// Who runs a day on the site (one rule for everything, SURESH 25 Dec 2026): the Raavanaa team; the account that holds the
// organiser's link for the day (the team makes it in the portal); or the FIRST account that signed as organiser or as
// requester. A later signature from another account gets nothing, and the team can hide a wrong one in the portal.
// The stops of the day's plan the organiser marked as reached (task keys stop-0, stop-1 ...). Never in the public answers:
// it says where the children are right now. Only the organiser, the team and the signed-in sponsor get it.
// What the sponsor's private page shows (own link or a shared family link).
async function sponsorPayload(db: ReturnType<typeof getDatabase>, l: Row, preview: boolean) {
  // Live may not have the Open Books columns (currency, arrived_lkr) yet: then read the basic ones, so the page never loses the gift.
  const [g] = l.give_ref ? (await safe(async () => (await db.sql`SELECT status, received_at, handled_at, tribute, amount, amount_value, currency, arrived_lkr FROM give_requests WHERE ref = ${l.give_ref}`) as Row[], [] as Row[])).concat(
    await safe(async () => (await db.sql`SELECT status, received_at, handled_at, tribute, amount, amount_value FROM give_requests WHERE ref = ${l.give_ref}`) as Row[], [] as Row[])) : [];
  const [t] = await safe(async () => (await db.sql`SELECT token FROM sponsor_thanks WHERE slug = ${l.slug} AND NOT hidden AND (give_ref = ${l.give_ref} OR lower(to_name) = ${String(l.to_name).toLowerCase()})
    ORDER BY created_at DESC LIMIT 1`) as Row[], [] as Row[]);
  const tr = g && g.tribute ? (typeof g.tribute === "string" ? JSON.parse(g.tribute) : g.tribute) : null;
  // Only for this sponsor: every thank-you the team made for this gift (photo, letter, video or note). Never on the public pages.
  const own = await safe(async () => (await db.sql`SELECT token, message, image, video, letter, created_at FROM sponsor_thanks WHERE slug = ${l.slug} AND NOT hidden
    AND (give_ref = ${l.give_ref} OR lower(to_name) = ${String(l.to_name).toLowerCase()}) ORDER BY created_at`) as Row[], [] as Row[]);
  // Viewing together: the family this sponsor shared with, by the name the sponsor gave, once each has signed in. No emails.
  const fam = await safe(async () => (await db.sql`SELECT label FROM project_sponsor_shares WHERE sponsor_token = ${l.token} AND claimed_at IS NOT NULL AND stopped_at IS NULL ORDER BY claimed_at`) as Row[], [] as Row[]);
  // Photos of the day this sponsor may see: the ones the team showed to the sponsor first, and the public ones.
  const spIds = await sponsorPhotoIds(l.slug, PROD);
  const photos = await safe(async () => ((await db.sql`SELECT id, title, image, created_at, hidden FROM project_updates WHERE slug = ${l.slug} AND image <> '' AND kind <> 'receipt'
    AND (NOT hidden OR id = ANY(${spIds})) ORDER BY created_at DESC LIMIT 80`) as Row[]).map((u) => ({ image: `/api/day/photo/${u.image}`, title: u.title, at: u.created_at, mine: !!u.hidden })), [] as Row[]);
  return { photos, videos: (await listVideos(l.slug, PROD)).map((v) => ({ id: v.id, title: v.title })), private: own.map((x) => ({ url: `/thanks/${x.token}`, image: x.image, message: String(x.message || "").slice(0, 200), video: !!x.video, letter: !!x.letter, at: x.created_at })),
    // The gift in rupees: what arrived, or what was given in rupees (SURESH 25 Dec 2026: the sponsor sees their own gift).
    amount: g ? (Number(g.arrived_lkr) || (/^(lkr|rs|)$/i.test(String(g.currency || "").trim()) ? Number(g.amount_value) || (/^\s*(rs|lkr)/i.test(String(g.amount || "")) ? Number(String(g.amount).replace(/[^0-9.]/g, "")) || 0 : 0) : 0)) : 0,
    // Money handed over to the organiser (portal Money books); the page also reads the "funds" tick, so both agree.
    handed: !!(await safe(async () => ((await db.sql`SELECT 1 FROM money_handovers WHERE slug = ${l.slug} LIMIT 1`) as Row[]).length, 0)),
    together: fam.map((x) => x.label || "Family"), slug: l.slug, to_name: l.to_name, in_name: l.in_name || (tr && tr.name) || "", tribute_words: (tr && tr.words) || "", note: l.note, give_ref: l.give_ref,
    preview, stops: await stopsReached(db, l.slug), claimed: !!l.claimed_email, received: g ? g.status === "received" : false, given_at: g ? g.received_at : null, thanks: t ? `/thanks/${t.token}` : "" };
}

async function stopsReached(db: ReturnType<typeof getDatabase>, slug: string) {
  const r = await safe(async () => (await db.sql`SELECT task_key, done_at FROM project_tasks WHERE slug = ${slug} AND done AND task_key LIKE 'stop-%'`) as Row[], [] as Row[]);
  return r.map((x) => ({ i: parseInt(String(x.task_key).slice(5), 10) || 0, at: x.done_at }));
}
async function powers(db: ReturnType<typeof getDatabase>, req: Request, slug: string): Promise<{ can: boolean; team: boolean; email: string }> {
  const who = await whoIs(req);
  if (!who || !who.email) return { can: false, team: false, email: "" };
  const em = String(who.email).toLowerCase();
  if (await safe(async () => await (teamAccess as any)(req), null)) return { can: true, team: true, email: em };
  const link = await safe(async () => (await db.sql`SELECT 1 FROM day_links WHERE slug = ${slug} AND stopped_at IS NULL AND lower(claimed_email) = ${em} LIMIT 1`) as Row[], [] as Row[]);
  if (link.length) return { can: true, team: false, email: em };
  const firsts = await safe(async () => (await db.sql`SELECT DISTINCT ON (lower(left(role, 7))) lower(email) AS email FROM agreement_signatures
    WHERE slug = ${slug} AND NOT hidden AND email <> '' AND (role ILIKE 'organis%' OR role ILIKE 'request%') ORDER BY lower(left(role, 7)), signed_at`) as Row[], [] as Row[]);
  return { can: firsts.some((x) => x.email === em), team: false, email: em };
}
const CREW_ROLES = ["Teacher", "Parent", "Volunteer", "Helper"];

let PROD = false; // the published site keeps its own videos (smile-media), the draft its own
export default async (req: Request, context: Context) => {
  PROD = context?.deploy?.context === "production";
  const url = new URL(req.url);
  const parts = url.pathname.replace(/\/+$/, "").split("/").filter(Boolean); // ["api","agree",...] or ["api","agreements",...]
  const db = getDatabase();
  const m = req.method;

  // ---------- Public: the /agree page ----------
  if (parts[1] === "agree") {
    if (m === "POST" && parts.length === 2) {
      let b: Row = {}; try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
      if (b["bot-field"]) return json({ ok: true });
      const slug = clip(b.project, 100), name = clip(b.name, 120), sign = clip(b.signature, 120);
      // A volunteer or parent joining the day's crew: name, optional phone and email, one tick. Not an organiser signature.
      if (b.kind === "crew") {
        if (!name || !/yes/i.test(String(b.agreed || ""))) return json({ error: "Please add your name and tick." }, 400);
        // Signing in is optional for the crew (SURESH 25 Dec 2026); when they did, keep the account's email.
        const who = await whoIs(req);
        if (who && !clip(b.email, 160)) b.email = who.email;
        if (!(await projectExists(db, slug))) return json({ error: "Unknown project" }, 400);
        const role = clip(b.role, 60), phone = clip(b.phone, 40), email = clip(b.email, 160), keep = !!b.keep_in_touch;
        // Someone the organiser added signs with their own link (&c=<code>): their waiting line becomes Signed.
        const ctok = clip(b.c, 64).replace(/[^a-f0-9]/g, "");
        if (ctok) {
          const [inv] = await safe(async () => (await db.sql`SELECT id, signed_at FROM project_crew WHERE token = ${ctok} AND slug = ${slug} AND NOT hidden`) as Row[], [] as Row[]);
          if (inv && inv.signed_at) return json({ ok: true, again: true });
          if (inv) { await db.sql`UPDATE project_crew SET name = ${name}, phone = ${phone}, email = ${email}, keep_in_touch = ${keep}, signed_at = NOW() WHERE id = ${inv.id}`; return json({ ok: true }); }
        }
        // One person may sign in two groups, e.g. Teacher and Parent (25 Dec 2026: the second one used to be dropped silently).
        // A name the organiser added that signs from the group link also turns its waiting line into Signed.
        const rows = await safe(async () => (await db.sql`SELECT id, signed_at FROM project_crew WHERE slug = ${slug} AND lower(name) = ${name.toLowerCase()} AND role = ${role} AND NOT hidden`) as Row[], null as Row[] | null);
        if (rows && rows[0]) {
          if (rows[0].signed_at) return json({ ok: true, again: true });
          await db.sql`UPDATE project_crew SET phone = ${phone}, email = ${email}, keep_in_touch = ${keep}, signed_at = NOW() WHERE id = ${rows[0].id}`;
          return json({ ok: true });
        }
        if (!rows) { // the database has not caught up yet: as before
          const [had] = (await db.sql`SELECT id FROM project_crew WHERE slug = ${slug} AND lower(name) = ${name.toLowerCase()} AND role = ${role} AND NOT hidden`) as Row[];
          if (had) return json({ ok: true, again: true });
        }
        await db.sql`INSERT INTO project_crew (slug, name, role, phone, email, keep_in_touch, show_name, added_by)
          VALUES (${slug}, ${name}, ${role}, ${phone}, ${email}, ${keep}, ${!!b.show_name}, 'self')`;
        return json({ ok: true });
      }
      if (!name || !sign || !/yes/i.test(String(b.agreed || ""))) return json({ error: "Please add your name, tick and sign." }, 400);
      // The organiser signs in first (SURESH 25 Dec 2026): the signature is tied to a signed-in account (standard sign-in, whoIs).
      // Only the /consent page asks for it; the older /agree page keeps working as before.
      if (/via \/consent/.test(String(b.agreement_version || ""))) {
        const signer = await whoIs(req);
        if (!signer) return json({ error: "Please sign in first.", signin: true }, 401);
        if (!clip(b.email, 160)) b.email = signer.email;
      }
      if (!(await projectExists(db, slug))) return json({ error: "Unknown project" }, 400);
      let personId: number | null = null;
      const t = clip(b.t, 40);
      if (t) { const [p] = (await db.sql`SELECT id FROM agreement_people WHERE token = ${t} AND slug = ${slug} AND NOT removed`) as Row[]; if (p) personId = p.id; }
      // The same person signing twice from the same link keeps one record.
      if (personId) {
        const [had] = (await db.sql`SELECT id FROM agreement_signatures WHERE person_id = ${personId} AND NOT hidden`) as Row[];
        if (had) return json({ ok: true, again: true });
      }
      const [sig] = (await db.sql`INSERT INTO agreement_signatures (slug, person_id, name, role, organisation, phone, language, version, source)
        VALUES (${slug}, ${personId}, ${name}, ${clip(b.role, 60)}, ${clip(b.organisation, 160)}, ${clip(b.phone, 40)}, ${clip(b.language, 20) || "English"}, ${clip(b.agreement_version, 60)}, 'page')
        RETURNING id`) as Row[];
      await extras(db, slug, b, sig?.id || null, name);
      return json({ ok: true });
    }
    if (m === "POST" && parts[2] === "sponsor" && parts[3] && parts[4] === "claim") {
      const who = await whoIs(req);
      if (!who) return json({ error: "Please sign in first." }, 401);
      const tok = clip(parts[3], 40);
      const [l] = (await db.sql`UPDATE project_sponsor_links SET claimed_email = ${who.email}, claimed_at = COALESCE(claimed_at, NOW())
        WHERE token = ${tok} AND NOT hidden AND (claimed_email = '' OR claimed_email = ${who.email}) RETURNING slug`) as Row[];
      return l ? json({ ok: true, email: who.email }) : json({ error: "This page is already kept in another account." }, 409);
    }
    // Shared family links (SURESH 25 Dec 2026): /people-b?p=<slug>&f=<token>. Sign-in needed; kept to the first account; view only.
    if (parts[2] === "sponsor-share" && parts[3]) {
      const ftok = clip(parts[3], 40);
      const viewer = await whoIs(req);
      if (!viewer) return json({ error: "Please sign in first.", signin: true }, 401);
      const team = !!(await safe(async () => await (teamAccess as any)(req), null));
      const [sh] = await safe(async () => (await db.sql`SELECT s.token, s.sponsor_token, s.label, s.claimed_email, s.stopped_at, l.claimed_email AS owner
        FROM project_sponsor_shares s JOIN project_sponsor_links l ON l.token = s.sponsor_token WHERE s.token = ${ftok} AND NOT l.hidden`) as Row[], [] as Row[]);
      if (!sh) return json({ error: "This link could not be found." }, 404);
      const em = String(viewer.email).toLowerCase(), owner = String(sh.owner || "").toLowerCase() === em;
      if (m === "POST" && parts[4] === "stop") {
        if (!owner && !team) return json({ error: "Only the sponsor or the team can stop this link." }, 403);
        await db.sql`UPDATE project_sponsor_shares SET stopped_at = COALESCE(stopped_at, NOW()) WHERE token = ${ftok}`;
        return json({ ok: true });
      }
      if (m !== "GET") return json({ error: "Not found" }, 404);
      if (sh.stopped_at && !team) return json({ error: "This shared link has been stopped. Please ask the person who sent it." }, 410);
      const mine = String(sh.claimed_email || "").toLowerCase() === em;
      if (!mine && sh.claimed_email && !team && !owner) return json({ error: "This link is kept in another Raavanaa account. Please sign in with that one.", other: true }, 403);
      if (!sh.claimed_email && !team && !owner) await db.sql`UPDATE project_sponsor_shares SET claimed_email = ${viewer.email}, claimed_at = NOW() WHERE token = ${ftok} AND claimed_email = ''`;
      const [l] = (await db.sql`SELECT token, slug, give_ref, to_name, in_name, note, claimed_email FROM project_sponsor_links WHERE token = ${sh.sponsor_token}`) as Row[];
      if (parts[4] === "video" && parts[5]) return videoResponse(l.slug, PROD, clip(parts[5], 40));
      return json({ ...(await sponsorPayload(db, l, !mine && (team || owner))), shared: true, can_share: false });
    }
    if (parts[2] === "sponsor" && parts[3] && parts[4] === "shares") {
      const tok = clip(parts[3], 40);
      const viewer = await whoIs(req);
      if (!viewer) return json({ error: "Please sign in first." }, 401);
      const [l] = await safe(async () => (await db.sql`SELECT slug, claimed_email FROM project_sponsor_links WHERE token = ${tok} AND NOT hidden`) as Row[], [] as Row[]);
      if (!l) return json({ error: "Not found" }, 404);
      const owner = !!l.claimed_email && String(l.claimed_email).toLowerCase() === String(viewer.email).toLowerCase();
      const team = !owner && !!(await safe(async () => await (teamAccess as any)(req), null));
      if (!owner && !team) return json({ error: "Only the sponsor or the team can share this page." }, 403);
      if (m === "POST") {
        const b = await req.json().catch(() => ({} as any));
        const [n] = (await db.sql`SELECT COUNT(*)::int AS n FROM project_sponsor_shares WHERE sponsor_token = ${tok} AND stopped_at IS NULL`) as Row[];
        if ((n?.n || 0) >= 20) return json({ error: "You have 20 links open. Please stop one first." }, 429);
        const [s2] = (await db.sql`INSERT INTO project_sponsor_shares (sponsor_token, label, created_by) VALUES (${tok}, ${clip(b.label, 60)}, ${viewer.email}) RETURNING token`) as Row[];
        return json({ ok: true, token: s2.token, url: `/people-b?p=${l.slug}&f=${s2.token}` });
      }
      const rows = (await db.sql`SELECT token, label, created_at, claimed_at, stopped_at FROM project_sponsor_shares WHERE sponsor_token = ${tok} ORDER BY created_at DESC LIMIT 50`) as Row[];
      return json({ shares: rows.map((r) => ({ token: r.token, label: r.label, created_at: r.created_at, opened: !!r.claimed_at, stopped: !!r.stopped_at, url: `/people-b?p=${l.slug}&f=${r.token}` })) });
    }
    if (m === "GET" && parts[2] === "sponsor" && parts[3]) {
      const tok = clip(parts[3], 40);
      const [l] = await safe(async () => (await db.sql`UPDATE project_sponsor_links SET opened_at = COALESCE(opened_at, NOW()) WHERE token = ${tok} AND NOT hidden
        RETURNING token, slug, give_ref, to_name, in_name, note, claimed_email`) as Row[], [] as Row[]);
      if (!l) return json({ error: "Not found" }, 404);
      // The sponsor signs in to see their page (SURESH 25 Dec 2026); once kept in an account, only that account opens it.
      const viewer = await whoIs(req);
      if (!viewer) return json({ error: "Please sign in first.", signin: true, to_name: l.to_name }, 401);
      // The team may open any sponsor's page to see what the sponsor sees (SURESH 25 Dec 2026); it is marked as a preview and cannot be kept.
      const mineToo = !!l.claimed_email && String(l.claimed_email).toLowerCase() === String(viewer.email).toLowerCase();
      const preview = !mineToo && !!(await safe(async () => await (teamAccess as any)(req), null));
      if (!preview && l.claimed_email && !mineToo)
        return json({ error: "This page is kept in another Raavanaa account. Please sign in with that one.", other: true }, 403);
      // The first account that opens it keeps it (SURESH 25 Dec 2026), so a forwarded copy of this link opens for nobody else.
      if (!preview && !l.claimed_email) {
        await db.sql`UPDATE project_sponsor_links SET claimed_email = ${viewer.email}, claimed_at = COALESCE(claimed_at, NOW()) WHERE token = ${tok} AND claimed_email = ''`;
        l.claimed_email = viewer.email;
      }
      if (parts[4] === "video" && parts[5]) return videoResponse(l.slug, PROD, clip(parts[5], 40));
      return json({ ...(await sponsorPayload(db, l, preview)), can_share: true });
    }
    if (m === "GET" && parts[2] === "organiser" && parts[3]) {
      const [l] = await safe(async () => (await db.sql`SELECT slug, label FROM day_links WHERE token = ${clip(parts[3], 64)} AND stopped_at IS NULL`) as Row[], [] as Row[]);
      return l ? json({ ok: true, slug: l.slug, label: l.label }) : json({ error: "Not found" }, 404);
    }
    if (m === "POST" && parts[2] === "own") {
      let b: Row = {}; try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
      const slug = clip(b.project, 100);
      const [l] = await safe(async () => (await db.sql`SELECT slug, label FROM day_links WHERE token = ${clip(b.d, 64)} AND stopped_at IS NULL`) as Row[], [] as Row[]);
      if (!l || l.slug !== slug) return json({ error: "This organiser link is not active. Please ask the Raavanaa team." }, 403);
      // Login review (25 Dec 2026): the organiser's tools need a Netlify Identity sign-in too; the first account keeps the link.
      const h = await dayLinkHolder(db, req, clip(b.d, 64));
      if (!h.ok) return json({ error: h.error, signin: !!h.signin }, h.status);
      if (b.id) { await db.sql`UPDATE project_own_tasks SET removed = TRUE WHERE id = ${parseInt(b.id, 10) || 0} AND slug = ${slug}`; return json({ ok: true }); }
      const label = clip(b.label, 160);
      if (!label) return json({ error: "Please write the task." }, 400);
      const [r] = (await db.sql`INSERT INTO project_own_tasks (slug, label, assigned_to, added_by) VALUES (${slug}, ${label}, ${clip(b.assigned_to, 80)}, ${clip(l.label, 80) || "organiser"}) RETURNING id`) as Row[];
      return json({ ok: true, id: r.id });
    }
    if (m === "POST" && parts[2] === "task") {
      let b: Row = {}; try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
      const slug = clip(b.project, 100), key = clip(b.key, 60).replace(/[^a-z0-9-]/g, "");
      let by = clip(b.by, 120);
      if (!key || !by) return json({ error: "Please add your name." }, 400);
      if (!(await projectExists(db, slug))) return json({ error: "Unknown project" }, 400);
      // Only people of this day may tick (baseline review, 24 Dec 2026): the organiser's day link (?d=), a personal agreement
      // link (?t=), or a name already on this project's crew or signatures. A stranger with only the address cannot.
      const dTok = clip(b.d, 64), tTok = clip(b.t, 40), who = by.toLowerCase();
      const okD = dTok ? (await safe(async () => (await db.sql`SELECT 1 FROM day_links WHERE token = ${dTok} AND slug = ${slug} AND stopped_at IS NULL LIMIT 1`) as Row[], [] as Row[])).length > 0 : false;
      const okT = !okD && tTok ? (await safe(async () => (await db.sql`SELECT 1 FROM agreement_people WHERE token = ${tTok} AND slug = ${slug} AND NOT removed LIMIT 1`) as Row[], [] as Row[])).length > 0 : false;
      // Only the organiser ticks (SURESH 25 Dec 2026): their own tools link, or signed in with the account that signed as
      // organiser, or a signed-in team member. The crew no longer ticks by typing a name.
      const pw = !okD && !okT ? await powers(db, req, slug) : { can: false, team: false, email: "" }, okAcct = pw.can;
      if (!okD && !okT && !okAcct) return json({ error: "Only the organiser can tick these. Please sign in with the account you signed with." }, 403);
      const done = b.done !== false;
      // A team member ticking for the organiser shows as the organiser's tick (SURESH 25 Dec 2026: nothing official added).
      // A quick second tap (SURESH 25 Dec 2026: Funds received was ticked at 14:09:54 and unticked at 14:09:58 from one phone)
      // never takes a tick off within 10 seconds, and ticking again keeps who ticked it first and when.
      const [cur] = await safe(async () => (await db.sql`SELECT done, done_at FROM project_tasks WHERE slug = ${slug} AND task_key = ${key}`) as Row[], [] as Row[]);
      if (cur && cur.done && (done || Date.now() - new Date(cur.done_at).getTime() < 10000)) return json({ ok: true, done: true, kept: true });
      await db.sql`INSERT INTO project_tasks (slug, task_key, done, done_by) VALUES (${slug}, ${key}, ${done}, ${by})
        ON CONFLICT (slug, task_key) DO UPDATE SET done = ${done}, done_by = ${by}, done_at = NOW()`;
      { const job = dayAlert(db, context, slug); if (typeof (context as any)?.waitUntil === "function") (context as any).waitUntil(job); else await job; }
      return json({ ok: true, done, by });
    }
    // The organiser's list (SURESH 25 Dec 2026): only the organiser or the team adds names to the crew, from the people page.
    // A name waits (seen only by them) until that person signs with their own link. Visitors cannot add anyone.
    if (parts[2] === "list" && parts[3] && (m === "GET" || m === "POST")) {
      const slug = clip(parts[3], 100);
      if (!SLUG.test(slug)) return json({ error: "Not found" }, 404);
      const me = await powers(db, req, slug);
      if (!me.can) return json({ error: me.email ? "Only the organiser can do this. Please sign in with the account you signed with." : "Please sign in first.", signin: !me.email }, me.email ? 403 : 401);
      if (m === "POST") {
        let b: Row = {}; try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
        if (!(await projectExists(db, slug))) return json({ error: "Unknown project" }, 400);
        if (b.remove) {
          // Only a waiting name can be taken off here; it is kept, hidden. A signed name stays (the team can hide it in the portal).
          await db.sql`UPDATE project_crew SET hidden = TRUE WHERE id = ${parseInt(b.remove, 10) || 0} AND slug = ${slug} AND signed_at IS NULL`;
        } else {
          const role = CREW_ROLES.find((r) => r === clip(b.role, 60));
          const names = (Array.isArray(b.names) ? b.names : []).map((x: unknown) => clip(x, 120)).filter(Boolean).slice(0, 60);
          if (!role || !names.length) return json({ error: "Please write at least one name." }, 400);
          for (const name of names) {
            const [had] = (await db.sql`SELECT id FROM project_crew WHERE slug = ${slug} AND lower(name) = ${name.toLowerCase()} AND role = ${role} AND NOT hidden`) as Row[];
            if (!had) await db.sql`INSERT INTO project_crew (slug, name, role, show_name, added_by, signed_at) VALUES (${slug}, ${name}, ${role}, TRUE, ${me.email}, NULL)`;
          }
        }
      }
      const rows = (await db.sql`SELECT id, name, role, token, signed_at FROM project_crew WHERE slug = ${slug} AND NOT hidden ORDER BY created_at`) as Row[];
      return json({ ok: true, stops: await stopsReached(db, slug), list: rows.map((x) => ({ id: x.id, name: String(x.name).trim(), role: x.role, signed: !!x.signed_at, token: x.signed_at ? "" : x.token })) });
    }
    // Who a personal crew link is for (fills in the name on /consent). Only while it is still waiting.
    if (m === "GET" && parts[2] === "invited" && parts[3]) {
      const [c] = await safe(async () => (await db.sql`SELECT slug, name, role FROM project_crew WHERE token = ${clip(parts[3], 64).replace(/[^a-f0-9]/g, "")} AND NOT hidden AND signed_at IS NULL`) as Row[], [] as Row[]);
      return c ? json(c) : json({ error: "Not found" }, 404);
    }
    if (m === "GET" && parts[2] === "cantick" && parts[3]) {
      const pw = await powers(db, req, clip(parts[3], 100));
      return json({ can: pw.can, team: pw.team });
    }
    if (m === "GET" && parts[2] === "person" && parts[3]) {
      const [p] = (await db.sql`SELECT slug, name, role FROM agreement_people WHERE token = ${clip(parts[3], 40)} AND NOT removed`) as Row[];
      return p ? json(p) : json({ error: "Not found" }, 404);
    }
    if (m === "GET" && parts[2] === "status" && parts[3]) {
      const slug = clip(parts[3], 100);
      const [r] = (await db.sql`SELECT COUNT(*)::int AS n FROM agreement_signatures WHERE slug = ${slug} AND NOT hidden`) as Row[];
      const [need] = (await db.sql`SELECT COUNT(*)::int AS n FROM agreement_people WHERE slug = ${slug} AND NOT removed`) as Row[];
      return Response.json({ signed: r?.n || 0, people: need?.n || 0 }, { headers: { "Cache-Control": "public, max-age=60" } });
    }
    if (m === "GET" && parts[2] === "crew" && parts[3]) {
      const slug = clip(parts[3], 100);
      if (!SLUG.test(slug)) return json({ error: "Not found" }, 404);
      // Only people who signed show in public; names the organiser added and that still wait do not.
      const crew = (await safe(async () => (await db.sql`SELECT name, role FROM project_crew WHERE slug = ${slug} AND NOT hidden AND signed_at IS NOT NULL ORDER BY created_at`) as Row[], null as Row[] | null))
        ?? await safe(async () => (await db.sql`SELECT name, role FROM project_crew WHERE slug = ${slug} AND NOT hidden ORDER BY created_at`) as Row[], [] as Row[]);
      const all = new Set(crew.map((c) => String(c.name).trim().toLowerCase())).size;
      const [hc] = await safe(async () => (await db.sql`SELECT children, parents, adults FROM project_headcount WHERE slug = ${slug} ORDER BY created_at DESC LIMIT 1`) as Row[], [] as Row[]);
      const sigs = await safe(async () => (await db.sql`SELECT name, role, signed_at FROM agreement_signatures WHERE slug = ${slug} AND NOT hidden ORDER BY signed_at`) as Row[], [] as Row[]);
      const roleCount: Record<string, number> = {};
      for (const c of crew) roleCount[c.role || "Other"] = (roleCount[c.role || "Other"] || 0) + 1;
      // Names as signed show on the public page (SURESH 25 Dec 2026: "just say name"); never contacts, never children.
      const tasks = await safe(async () => (await db.sql`SELECT task_key, done, done_by, done_at FROM project_tasks WHERE slug = ${slug} AND task_key NOT LIKE 'stop-%'`) as Row[], [] as Row[]);
      const own = await safe(async () => (await db.sql`SELECT id, label, assigned_to FROM project_own_tasks WHERE slug = ${slug} AND NOT removed ORDER BY created_at`) as Row[], [] as Row[]);
      return Response.json({ own: own.map((x) => ({ id: x.id, label: x.label, to: String(x.assigned_to).split(/\s+/)[0] })), tasks: tasks.map((x) => ({ key: x.task_key, done: x.done, by: String(x.done_by || ""), at: x.done_at })) /* name in full, as signed (SURESH 25 Dec 2026: never "K.") */, crew: crew.map((c) => ({ name: String(c.name).trim(), role: c.role })), crew_total: all, crew_roles: roleCount, headcount: hc || null,
        signed: sigs.map((x) => ({ name: String(x.name).split(/\s+/)[0], role: x.role, at: x.signed_at })) },
        { headers: { "Cache-Control": "no-store" } }); // a tick shows straight away, also after a refresh
    }
    return json({ error: "Not found" }, 404);
  }

  // ---------- Team only ----------
  const me = await teamAccess(req);
  if (!me) return json({ error: "Please sign in to the portal." }, 401);
  const who = me.name || me.email;

  // Project Smile videos (SURESH 26 Dec 2026): POST /api/agreements/:slug/videos?title= with the file as the body;
  // DELETE /api/agreements/:slug/videos/:id. Shown only on that project's sponsor pages.
  if (parts[3] === "videos" && parts[2]) {
    const slug = clip(parts[2], 100);
    if (!(await projectExists(db, slug))) return json({ error: "Unknown project" }, 400);
    if (m === "POST" && !parts[4]) {
      const mime = String(req.headers.get("content-type") || "").split(";")[0].trim();
      if (!/^video\/(mp4|quicktime|webm|3gpp)$/.test(mime)) return json({ error: "Please choose a video (mp4)." }, 400);
      const data = await req.arrayBuffer();
      if (!data.byteLength) return json({ error: "The video did not arrive. Please try again." }, 400);
      if (data.byteLength > MAX_VIDEO) return json({ error: "That video is too big (over 5.5 MB). Please send a shorter one." }, 413);
      const list = await addVideo(slug, PROD, clip(url.searchParams.get("title"), 120) || "A video from the day", mime, data);
      await safe(async () => { await db.sql`INSERT INTO audit_log (actor, action, target) VALUES (${me.email}, 'smile.video.add', ${slug})`; }, undefined);
      return json({ ok: true, videos: list });
    }
    if (m === "DELETE" && parts[4]) return json({ ok: true, videos: await removeVideo(slug, PROD, clip(parts[4], 40)) });
    if (m === "GET") return json({ videos: await listVideos(slug, PROD) });
  }
  // Every Project Smile link, newest first, for the top of the portal (SURESH 25 Dec 2026: "give me the link", no digging).
  if (m === "GET" && parts[2] === "smile-links") {
    const rows = (await db.sql`SELECT token, slug, give_ref, to_name, in_name, created_at, opened_at, claimed_at, hidden FROM project_sponsor_links
      WHERE NOT hidden ORDER BY created_at DESC LIMIT 100`) as Row[];
    const titles: Record<string, string> = {};
    for (const pr of ((data as any).projects || [])) titles[pr.slug] = pr.title;
    return json({ links: rows.map((r) => ({ token: r.token, slug: r.slug, title: titles[r.slug] || r.slug, give_ref: r.give_ref, to_name: r.to_name, in_name: r.in_name,
      created_at: r.created_at, opened: !!r.opened_at, signed_in: !!r.claimed_at })) });
  }
  if (m === "GET" && parts.length === 2) {
    const sig = (await db.sql`SELECT slug, COUNT(*)::int AS n FROM agreement_signatures WHERE NOT hidden GROUP BY slug`) as Row[];
    const ppl = (await db.sql`SELECT slug, COUNT(*)::int AS n FROM agreement_people WHERE NOT removed GROUP BY slug`) as Row[];
    const out: Record<string, { signed: number; people: number }> = {};
    for (const r of sig) out[r.slug] = { signed: r.n, people: 0 };
    for (const r of ppl) out[r.slug] = { signed: out[r.slug]?.signed || 0, people: r.n };
    return json({ projects: out });
  }
  if (m === "GET" && parts.length === 3) {
    const slug = clip(parts[2], 100);
    if (!SLUG.test(slug)) return json({ error: "Not found" }, 404);
    return json(await tracker(db, slug));
  }
  if (m === "POST" && parts[3] === "people") {
    const slug = clip(parts[2], 100);
    if (!(await projectExists(db, slug))) return json({ error: "Unknown project" }, 400);
    let b: Row = {}; try { b = await req.json(); } catch { /* empty */ }
    const role = clip(b.role, 60);
    if (!role) return json({ error: "Please choose their role." }, 400);
    await db.sql`INSERT INTO agreement_people (slug, name, role, contact, in_charge, added_by)
      VALUES (${slug}, ${clip(b.name, 120)}, ${role}, ${clip(b.contact, 120)}, ${!!b.in_charge}, ${who})`;
    return json(await tracker(db, slug));
  }
  if (m === "PATCH" && parts[2] === "people" && parts[3]) {
    const id = parseInt(parts[3], 10);
    let b: Row = {}; try { b = await req.json(); } catch { /* empty */ }
    const [p] = (await db.sql`SELECT slug FROM agreement_people WHERE id = ${id}`) as Row[];
    if (!p) return json({ error: "Not found" }, 404);
    if (b.asked) await db.sql`UPDATE agreement_people SET asked_at = NOW() WHERE id = ${id}`;
    if (b.removed === true) await db.sql`UPDATE agreement_people SET removed = TRUE WHERE id = ${id}`;
    if (typeof b.in_charge === "boolean") await db.sql`UPDATE agreement_people SET in_charge = ${b.in_charge} WHERE id = ${id}`;
    if (typeof b.name === "string") await db.sql`UPDATE agreement_people SET name = ${clip(b.name, 120)} WHERE id = ${id}`;
    if (typeof b.contact === "string") await db.sql`UPDATE agreement_people SET contact = ${clip(b.contact, 120)} WHERE id = ${id}`;
    return json(await tracker(db, p.slug));
  }
  if (m === "POST" && parts[3] === "signatures") {
    const slug = clip(parts[2], 100);
    if (!(await projectExists(db, slug))) return json({ error: "Unknown project" }, 400);
    let b: Row = {}; try { b = await req.json(); } catch { /* empty */ }
    const name = clip(b.name, 120);
    if (!name) return json({ error: "Please add their name." }, 400);
    const at = b.signed_at && !isNaN(Date.parse(b.signed_at)) ? new Date(b.signed_at).toISOString() : new Date().toISOString();
    const pid = b.person_id ? parseInt(b.person_id, 10) || null : null;
    await db.sql`INSERT INTO agreement_signatures (slug, person_id, name, role, organisation, phone, language, version, source, added_by, signed_at)
      VALUES (${slug}, ${pid}, ${name}, ${clip(b.role, 60)}, ${clip(b.organisation, 160)}, ${clip(b.phone, 40)}, ${clip(b.language, 20) || "English"}, ${clip(b.version, 60) || "v1 26 Nov 2026 (9 points)"}, 'email', ${who}, ${at})`;
    return json(await tracker(db, slug));
  }
  if (m === "POST" && parts[3] === "sponsors") {
    const slug = clip(parts[2], 100);
    if (!(await projectExists(db, slug))) return json({ error: "Unknown project" }, 400);
    let b: Row = {}; try { b = await req.json(); } catch { /* empty */ }
    const to = clip(b.to_name, 120);
    if (!to) return json({ error: "Please add who the link is for." }, 400);
    await db.sql`INSERT INTO project_sponsor_links (slug, give_ref, to_name, in_name, note, created_by)
      VALUES (${slug}, ${clip(b.give_ref, 20)}, ${to}, ${clip(b.in_name, 120)}, ${clip(b.note, 400)}, ${who})`;
    return json(await tracker(db, slug));
  }
  if (m === "PATCH" && parts[2] === "sponsors" && parts[3]) {
    let b: Row = {}; try { b = await req.json(); } catch { /* empty */ }
    const [l] = (await db.sql`SELECT slug FROM project_sponsor_links WHERE token = ${clip(parts[3], 40)}`) as Row[];
    if (!l) return json({ error: "Not found" }, 404);
    if (typeof b.hidden === "boolean") await db.sql`UPDATE project_sponsor_links SET hidden = ${b.hidden} WHERE token = ${clip(parts[3], 40)}`;
    return json(await tracker(db, l.slug));
  }
  if (m === "PATCH" && parts[2] === "crew" && parts[3]) {
    const id = parseInt(parts[3], 10);
    let b: Row = {}; try { b = await req.json(); } catch { /* empty */ }
    const [c] = (await db.sql`SELECT slug FROM project_crew WHERE id = ${id}`) as Row[];
    if (!c) return json({ error: "Not found" }, 404);
    if (typeof b.hidden === "boolean") await db.sql`UPDATE project_crew SET hidden = ${b.hidden} WHERE id = ${id}`;
    return json(await tracker(db, c.slug));
  }
  if (m === "PATCH" && parts[2] === "signatures" && parts[3]) {
    const id = parseInt(parts[3], 10);
    let b: Row = {}; try { b = await req.json(); } catch { /* empty */ }
    const [s] = (await db.sql`SELECT slug FROM agreement_signatures WHERE id = ${id}`) as Row[];
    if (!s) return json({ error: "Not found" }, 404);
    if (typeof b.hidden === "boolean") await db.sql`UPDATE agreement_signatures SET hidden = ${b.hidden} WHERE id = ${id}`;
    return json(await tracker(db, s.slug));
  }
  return json({ error: "Not found" }, 404);
};

// Speed limit (baseline review, 24 Dec 2026): stops a flood of fake crew names or ticks; a person or the portal stays far below it.
export const config: Config = {
  path: ["/api/agree", "/api/agree/*", "/api/agreements", "/api/agreements/*"],
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 40 },
};
