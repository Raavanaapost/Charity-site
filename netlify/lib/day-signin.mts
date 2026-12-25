// The organiser's phone link for the day (/day/<token>, and the organiser's tools on /consent with &d=<token>).
// Login review (SURESH 25 Dec 2026, "all logins on a standard, proven system"): the link alone used to be enough to post
// photos and receipts to the public project page. Now the person must also be signed in with Netlify Identity
// (Google or an emailed link). The first person who signs in on the link keeps it: from then on only their account
// (or a Raavanaa team member) can post with it. The team can see who holds it in the portal and stop the link as before.
import type { getDatabase } from "@netlify/database";
import { whoIs } from "./whois.mts";
import { teamAccess } from "./team-access.mts";

export type DayHolder = { ok: true; email: string } | { ok: false; status: number; error: string; signin?: boolean };

export async function dayLinkHolder(db: ReturnType<typeof getDatabase>, req: Request, token: string): Promise<DayHolder> {
  const who = await whoIs(req);
  if (!who) return { ok: false, status: 401, signin: true, error: "Please sign in first (Google or an emailed link). It takes one tap, and keeps this link yours." };
  const [l] = (await db.sql`SELECT claimed_email FROM day_links WHERE token = ${token} AND stopped_at IS NULL`) as Record<string, any>[];
  if (!l) return { ok: false, status: 403, error: "This link has been stopped. Please ask the team for a new one." };
  const holder = String(l.claimed_email || "");
  if (holder === who.email) return { ok: true, email: who.email };
  if (!holder) {
    const won = (await db.sql`UPDATE day_links SET claimed_email = ${who.email}, claimed_at = NOW()
      WHERE token = ${token} AND claimed_email = '' RETURNING token`) as Record<string, any>[];
    if (won.length) return { ok: true, email: who.email };
  }
  if (await teamAccess().catch(() => null)) return { ok: true, email: who.email };
  return { ok: false, status: 403, error: "This link belongs to another account. Please sign in with the account you first used, or ask the Raavanaa team." };
}
