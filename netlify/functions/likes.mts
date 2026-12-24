// Public: likes (hearts) on a project (SURESH 24 Dec 2026, the social-post project page /projects/<slug>/post).
//   GET  /api/likes/:slug?d=<device id>   { count, mine }
//   POST /api/likes/:slug  { d: <device id>, on: true|false }   one tap, no sign-in -> { count, mine }
// The device id is a random string the browser keeps; nothing personal is stored. One like per device per project.
import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const devOf = (v: unknown) => { const s = String(v ?? ""); return /^[a-z0-9]{12,40}$/i.test(s) ? "dev:" + s.toLowerCase() : ""; };

async function view(slug: string, who: string) {
  const db = getDatabase();
  const [c] = await db.sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM project_likes WHERE slug = ${slug}`;
  let mine = false;
  if (who) { const [m] = await db.sql<{ x: number }>`SELECT 1 AS x FROM project_likes WHERE slug = ${slug} AND who = ${who}`; mine = !!m; }
  return { ok: true, count: c ? c.n : 0, mine };
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const slug = decodeURIComponent(url.pathname.replace(/^\/api\/likes\/?/, "").split("/")[0] || "").toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,90}$/.test(slug)) return json({ ok: false, error: "Unknown project." }, 404);
  if (req.method === "GET") return json(await view(slug, devOf(url.searchParams.get("d"))));
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  let f: Record<string, unknown>;
  try { f = await req.json(); } catch { return json({ ok: false, error: "Could not read." }, 400); }
  const who = devOf(f.d);
  if (!who) return json({ ok: false, error: "Could not read." }, 400);
  const db = getDatabase();
  if (f.on === false) await db.sql`DELETE FROM project_likes WHERE slug = ${slug} AND who = ${who}`;
  else await db.sql`INSERT INTO project_likes (slug, who) VALUES (${slug}, ${who}) ON CONFLICT DO NOTHING`;
  return json(await view(slug, who));
};

export const config: Config = {
  path: "/api/likes/*",
  method: ["GET", "POST"],
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 40 },
};
