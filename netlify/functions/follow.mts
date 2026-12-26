// Public: follow a project and get each update (SURESH, 25 Nov 2026, option A).
//   POST /api/follow             { slug, name, contact (WhatsApp number or email), bot-field }  no sign-in
//   GET  /api/follow             every project's updates (newest first) and how many people follow it
//   GET  /api/follow/stop/:token the person's own "stop updates" link (short form in messages: /stop/:token)
//   POST /api/follow/change      { token, contact, name }  the follower changes their own number or email
//   POST /api/follow/stop        { token }                 the follower stops following, from the page
// Numbers and emails are for the team only and never come back from here.
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { follow, contactOf } from "../lib/follow.mts";
import data from "../../projects.json" with { type: "json" };

const json = (body: unknown, status = 200, cache = "no-store") => Response.json(body, { status, headers: { "Cache-Control": cache } });
const clip = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max).replace(/[<>]/g, "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const TITLE: Record<string, string> = Object.fromEntries(((data as { projects?: { slug?: string; title?: string }[] }).projects || []).filter((p) => p && p.slug).map((p) => [p.slug!, p.title || p.slug!]));

const page = (title: string, text: string, slug = "") => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Raavanaa</title><style>body{margin:0;background:#f6efe2;color:#2b2520;font:17px/1.55 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}
main{max-width:30rem;margin:16px;padding:28px;background:#fffaf2;border-radius:18px;box-shadow:0 8px 30px #0001}h1{font-size:1.4rem;margin:0 0 .5rem}a{color:#b4402a;font-weight:600}</style></head>
<body><main><h1>${esc(title)}</h1><p>${text}</p><p>${slug ? `<a href="/projects/${esc(slug)}">See the project</a> · ` : ""}<a href="/">raavanaa.org</a></p></main></body></html>`,
  { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });

export default async (req: Request) => {
  const db = getDatabase();
  const parts = new URL(req.url).pathname.replace(/^\/api\/follow\/?/, "").replace(/^\/(?=stop\/)/, "").split("/").filter(Boolean);

  if (parts[0] === "stop" && parts[1] && req.method === "GET") {
    const token = clip(parts[1], 64);
    const [r] = await db.sql<{ slug: string }>`UPDATE project_follows SET stopped_at = COALESCE(stopped_at, NOW()) WHERE token = ${token} RETURNING slug`;
    if (!r) return page("Link not found", "This stop link is not known. If you keep getting updates, reply to the message and we will take you off.");
    const t = TITLE[r.slug] || "this project";
    return page("Updates stopped", `You will not get any more updates about “${esc(t)}”. Thank you for following it. You can follow it again on the project page at any time.`, r.slug);
  }

  if (req.method === "GET" && !parts[0]) {
    const ups = (await db.sql<Record<string, any>>`SELECT id, slug, title, body, image, kind, amount, created_at FROM project_updates WHERE NOT hidden ORDER BY created_at DESC LIMIT 500`) as Record<string, any>[];
    const counts = (await db.sql<Record<string, any>>`SELECT slug, COUNT(*)::int AS n FROM project_follows WHERE stopped_at IS NULL GROUP BY slug`) as Record<string, any>[];
    const updates: Record<string, unknown[]> = {};
    // Live posts from the day carry a photo and the exact time; receipts go to the money page, not the news (26 Nov 2026).
    const receipts: Record<string, unknown[]> = {};
    for (const u of ups) {
      const at = new Date(u.created_at).toISOString(), image = u.image ? `/api/day/photo/${u.image}` : "";
      if (u.kind === "receipt") (receipts[u.slug] = receipts[u.slug] || []).push({ id: u.id, date: at.slice(0, 10), item: u.title, amount: Number(u.amount) || 0, receipt: image });
      else (updates[u.slug] = updates[u.slug] || []).push({ id: u.id, date: at.slice(0, 10), at, title: u.title, body: u.body, image, live: u.kind === "live" });
    }
    // A video from the phone link that the team chose for the public page (lib/day-media.mts), in "Live from the day".
    try {
      const vids = (await db.sql<Record<string, any>>`SELECT id, slug, blob, caption, created_at FROM event_materials WHERE store = 'daymedia' AND kind = 'video' AND status = 'public' ORDER BY created_at DESC LIMIT 100`) as Record<string, any>[];
      for (const v of vids) { const at = new Date(v.created_at).toISOString(), [t, ...rest] = String(v.caption || "").split(": ");
        (updates[v.slug] = updates[v.slug] || []).push({ id: `v${v.id}`, date: at.slice(0, 10), at, title: t || "From the day", body: rest.join(": "), image: "", video: `/api/media/${v.blob}?pub=1`, live: true }); }
    } catch { /* older database */ }
    return json({ updates, receipts, followers: Object.fromEntries(counts.map((c) => [c.slug, c.n])) }, 200, "public, max-age=30");
  }

  if (req.method === "POST" && !parts[0]) {
    let f: Record<string, unknown>;
    try { f = await req.json(); } catch { return json({ ok: false, error: "Could not read the form." }, 400); }
    if (clip(f["bot-field"], 10)) return json({ ok: true });
    const slug = String(f.slug || ""), name = clip(f.name, 80), contact = clip(f.contact, 120);
    if (!/^[a-z0-9-]{1,80}$/.test(slug)) return json({ ok: false, error: "Unknown project." }, 400);
    const tok = await follow(db, slug, name, contact, "page");
    if (!tok) return json({ ok: false, error: "Please add a WhatsApp number (with country code if you are abroad) or an email address." }, 400);
    return json({ ok: true, token: typeof tok === "string" ? tok : "", contact });
  }
  // The follower's own Change and Stop following (SURESH 25 Dec 2026). Only the token they got when they followed works,
  // so nobody can change or stop someone else's follow, and no contact ever comes back for another person.
  if (req.method === "POST" && (parts[0] === "change" || parts[0] === "stop") && !parts[1]) {
    let f: Record<string, unknown>;
    try { f = await req.json(); } catch { return json({ ok: false, error: "Could not read the form." }, 400); }
    const token = clip(f.token, 64);
    const [me] = token ? await db.sql<{ id: number; slug: string }>`SELECT id, slug FROM project_follows WHERE token = ${token}` : [];
    if (!me) return json({ ok: false, error: "We could not find your follow. Please follow again." }, 404);
    if (parts[0] === "stop") { await db.sql`UPDATE project_follows SET stopped_at = COALESCE(stopped_at, NOW()) WHERE id = ${me.id}`; return json({ ok: true }); }
    const contact = clip(f.contact, 120), name = clip(f.name, 80), c = contactOf(contact);
    if (!c) return json({ ok: false, error: "Please add a WhatsApp number (with country code if you are abroad) or an email address." }, 400);
    // One person stays one follower: an older row with the new contact for this project is taken away first.
    await db.sql`DELETE FROM project_follows WHERE slug = ${me.slug} AND contact_key = ${c.key} AND id <> ${me.id}`;
    await db.sql`UPDATE project_follows SET contact = ${contact}, kind = ${c.kind}, contact_key = ${c.key}, stopped_at = NULL,
      name = CASE WHEN ${name} <> '' THEN ${name} ELSE name END WHERE id = ${me.id}`;
    return json({ ok: true, contact });
  }
  return json({ ok: false, error: "Not allowed" }, 405);
};

export const config: Config = { path: ["/api/follow", "/api/follow/*", "/stop/*"] };
