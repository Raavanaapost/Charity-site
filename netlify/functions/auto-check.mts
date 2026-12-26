// Every new request gets its AI check by itself (SURESH 2 Dec 2026: "maximum automation").
// Every 15 minutes: a request that came in more than 10 minutes ago (time for its files to finish uploading), in the
// last 3 days, never checked, gets the same AI check the portal button starts (analyse-background: Gemini reads the
// words, photos, PDFs and voice notes, writes a draft page, transcripts and the list of what is missing).
// A check that failed is not retried here; the portal button can run it again.
// Scheduled functions only run on the published site (raavanaa.org), not on the draft preview.
import type { Config, Context } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { flushDayAlerts } from "../lib/day-alert.mts";
import { flushPhotoNotices } from "../lib/photo-notice.mts";

export default async (_req: Request, context: Context) => {
  // The organiser's updates that waited for the 10-minute gap go out by email (SURESH 26 Dec 2026).
  await flushDayAlerts(getDatabase(), context);
  await flushPhotoNotices(getDatabase(), context);
  if (!Netlify.env.get("GEMINI_API_KEY")) return;
  const site = Netlify.env.get("URL") || "https://raavanaa.org";
  const db = getDatabase();
  const rows = (await db.sql`
    SELECT id, ref FROM suggestions
    WHERE COALESCE(ai_status, '') = '' AND received_at < NOW() - INTERVAL '10 minutes' AND received_at > NOW() - INTERVAL '3 days'
    ORDER BY received_at LIMIT 3`) as { id: number; ref: string }[];
  for (const r of rows) {
    const job = crypto.randomUUID();
    await db.sql`UPDATE suggestions SET ai_status = 'running', ai_error = '', ai_job = ${job}, ai_by = 'auto', ai_at = NOW() WHERE id = ${r.id}`;
    const res = await fetch(new URL("/.netlify/functions/analyse-background", site), {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: r.ref, job }),
    }).catch(() => null);
    if (!res || !res.ok) await db.sql`UPDATE suggestions SET ai_status = 'failed', ai_error = 'The automatic AI check could not start.', ai_job = '' WHERE id = ${r.id}`;
    console.log(`auto-check: ${r.ref} ${res?.ok ? "started" : "could not start"}`);
  }
};

export const config: Config = { schedule: "*/15 * * * *" };
