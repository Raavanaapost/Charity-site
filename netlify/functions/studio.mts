// Campaign kits: the Raavanaa Social Media Studio pilot (SURESH 21 Dec 2026, "Kit, then Muse posts").
// One kit per project and stage: the project's poster + English and Tamil words + a tracked link + safety ticks.
// The team writes it, an admin (SURESH) approves it, Muse posts it to the Raavanaa Facebook Page by hand-approved tap,
// and the post link is recorded here so nothing is posted twice. Team only; nothing here is public.
//   GET  /api/studio                       kits + the last 200 log lines
//   POST /api/studio {action:"save", slug, stage, en, ta, checks, ta_checked_by, id?, version?}
//   POST /api/studio {action:"approve", id, version}          admins only; every tick, a Tamil reader and clean words
//   POST /api/studio {action:"reopen",  id, version}          back to draft (words can change again)
//   POST /api/studio {action:"shared",  id, version, channel, url, post_id}   once per channel
// Every change carries the version it was read at; an older one is refused (hub rule 7).
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { teamAccess } from "../lib/team-access.mts";
import { allProgress } from "../lib/share-progress.mts";

type Row = Record<string, any>;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;
const STAGES = ["initiated", "activated", "impact"];
const CHANNELS = ["facebook", "whatsapp", "instagram"];
const CHECKS = ["children", "numbers", "donors"];
const text = (v: unknown, max: number) => String(v ?? "").replace(/\r/g, "").replace(/[<>]/g, "").trim().slice(0, max);
const line = (v: unknown, max: number) => text(v, max).replace(/\s+/g, " ");
const httpsUrl = (v: unknown) => { const s = line(v, 400); try { const u = new URL(s); return u.protocol === "https:" ? u.href : ""; } catch { return ""; } };

// Words that must never go out: phone numbers, email addresses, and money amounts that are not on the project page.
export function problems(words: string, allowed: number[], currency: string) {
  const out: string[] = [];
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(words)) out.push("an email address");
  if (/(?:\+?\d[\d\s-]{8,}\d)/.test(words.replace(/(?:Rs\.?|LKR|\$|CAD|USD)\s?[\d,]+(?:\.\d+)?/gi, ""))) out.push("a phone number");
  const amounts = [...words.matchAll(/(?:Rs\.?|LKR|\$|CAD|USD|ரூ\.?)\s?([\d,]+(?:\.\d+)?)/gi)].map((m) => Math.round(parseFloat(m[1].replace(/,/g, ""))));
  for (const a of amounts) if (!allowed.some((x) => Math.round(x) === a)) out.push(`the amount ${currency}${a.toLocaleString("en-US")}, which is not on the project page`);
  return [...new Set(out)];
}

async function log(db: ReturnType<typeof getDatabase>, id: number, who: string, action: string, detail = "") {
  await db.sql`INSERT INTO campaign_kit_log (kit_id, who, action, detail) VALUES (${id}, ${who}, ${action}, ${detail})`;
}
async function list(db: ReturnType<typeof getDatabase>) {
  const kits = await db.sql<Row>`SELECT * FROM campaign_kits ORDER BY updated_at DESC, id DESC`;
  const lg = await db.sql<Row>`SELECT * FROM campaign_kit_log ORDER BY id DESC LIMIT 200`;
  return { kits, log: lg };
}

export default async (req: Request) => {
  const me = await teamAccess(req);
  if (!me) return json({ error: "Sign in with a team account." }, 401);
  const db = getDatabase();
  if (req.method === "GET") return json(await list(db));
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);
  let b: Row = {}; try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const who = me.name || me.email;
  const get = async (id: unknown) => (await db.sql<Row>`SELECT * FROM campaign_kits WHERE id = ${Number(id) || 0}`)[0];
  const stale = (k: Row) => Number(b.version) !== Number(k.version);
  const refused = async () => json({ error: "Someone else changed this kit. It has been refreshed: look again and repeat.", ...(await list(db)) }, 409);

  if (b.action === "save") {
    const slug = line(b.slug, 100), stage = line(b.stage, 20);
    if (!SLUG.test(slug) || !STAGES.includes(stage)) return json({ error: "Pick a project and a stage." }, 400);
    const en = text(b.en, 2000), ta = text(b.ta, 3000), taBy = line(b.ta_checked_by, 80);
    const checks: Row = {}; for (const c of CHECKS) checks[c] = b.checks && b.checks[c] === true;
    if (!en) return json({ error: "Write the English words first." }, 400);
    const old = b.id ? await get(b.id) : (await db.sql<Row>`SELECT * FROM campaign_kits WHERE slug = ${slug} AND stage = ${stage}`)[0];
    if (old) {
      if (stale(old)) return refused();
      if (old.status === "shared") return json({ error: "This kit is already posted. Its words stay as posted." }, 400);
      // Changing the words of an approved kit sends it back to draft, so what is posted is always what was approved.
      const changed = old.en !== en || old.ta !== ta;
      const status = old.status === "approved" && changed ? "draft" : old.status;
      await db.sql`UPDATE campaign_kits SET en = ${en}, ta = ${ta}, checks = ${JSON.stringify(checks)}::jsonb, ta_checked_by = ${taBy},
        status = ${status}, approved_by = ${status === "draft" ? "" : old.approved_by}, approved_at = ${status === "draft" ? null : old.approved_at},
        version = version + 1, updated_at = NOW() WHERE id = ${old.id}`;
      await log(db, old.id, who, "saved", status !== old.status ? "words changed, back to draft" : "");
    } else {
      const r = await db.sql<Row>`INSERT INTO campaign_kits (slug, stage, en, ta, checks, ta_checked_by, created_by)
        VALUES (${slug}, ${stage}, ${en}, ${ta}, ${JSON.stringify(checks)}::jsonb, ${taBy}, ${who}) RETURNING id`;
      await log(db, r[0].id, who, "made", `${slug} · ${stage}`);
    }
    return json({ ok: true, ...(await list(db)) });
  }

  const k = await get(b.id);
  if (!k) return json({ error: "Kit not found." }, 404);
  if (stale(k)) return refused();

  if (b.action === "approve") {
    if (!me.admin) return json({ error: "Only an admin can approve a kit." }, 403);
    if (k.status !== "draft") return json({ error: "This kit is already approved." }, 400);
    const miss = CHECKS.filter((c) => !(k.checks && k.checks[c] === true));
    if (miss.length) return json({ error: "Tick every safety check first." }, 400);
    if (k.ta && !k.ta_checked_by) return json({ error: "A Tamil speaker must read the Tamil words first. Type their name." }, 400);
    const origin = new URL(req.url).origin;
    const pr = (await allProgress(origin))[k.slug];
    if (!pr) return json({ error: "This project is not on the public site, so it cannot be shared." }, 400);
    const allowed = [pr.goal, pr.raised, Math.max(0, pr.goal - pr.raised)].filter((n) => n > 0);
    const bad = problems(`${k.en}\n${k.ta}`, allowed, pr.currency);
    if (bad.length) return json({ error: `The words have ${bad.join(" and ")}. Change them, then approve.` }, 400);
    await db.sql`UPDATE campaign_kits SET status = 'approved', approved_by = ${who}, approved_at = NOW(), version = version + 1, updated_at = NOW() WHERE id = ${k.id}`;
    await log(db, k.id, who, "approved");
    return json({ ok: true, ...(await list(db)) });
  }

  if (b.action === "reopen") {
    if (k.status !== "approved") return json({ error: "Only an approved kit that is not posted yet can go back to draft." }, 400);
    await db.sql`UPDATE campaign_kits SET status = 'draft', approved_by = '', approved_at = NULL, version = version + 1, updated_at = NOW() WHERE id = ${k.id}`;
    await log(db, k.id, who, "back to draft");
    return json({ ok: true, ...(await list(db)) });
  }

  if (b.action === "shared") {
    const channel = line(b.channel, 20), url = httpsUrl(b.url), postId = line(b.post_id, 120);
    if (!CHANNELS.includes(channel)) return json({ error: "Pick where it was posted." }, 400);
    if (k.status === "draft") return json({ error: "Approve the kit before it is posted." }, 400);
    if (channel !== "whatsapp" && !url) return json({ error: "Paste the link of the post (it starts with https://)." }, 400);
    const shared: Row[] = Array.isArray(k.shared) ? k.shared : [];
    if (channel !== "whatsapp" && shared.some((s) => s.channel === channel)) return json({ error: `Already posted on ${channel}. Posting it twice is not allowed.` }, 400);
    shared.push({ channel, url, post_id: postId, at: new Date().toISOString(), by: who });
    await db.sql`UPDATE campaign_kits SET shared = ${JSON.stringify(shared)}::jsonb, status = 'shared', version = version + 1, updated_at = NOW() WHERE id = ${k.id}`;
    await log(db, k.id, who, `posted on ${channel}`, url);
    return json({ ok: true, ...(await list(db)) });
  }
  return json({ error: "Unknown action" }, 400);
};

export const config: Config = { path: ["/api/studio"] };
