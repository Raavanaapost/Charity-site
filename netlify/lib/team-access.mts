// Who may use the team portal (one rule for every function).
// A signed-in Netlify Identity user is on the team when ANY of these is true:
//   1. their role is "admin" or "team" (Netlify Identity role, or Supabase app_metadata.roles),
//   2. their email is in the PORTAL_ADMINS environment variable (the owner; always admin, cannot be removed in the portal),
//   3. their email was added in the portal under Team & logins (table portal_access, 20 Nov 2026).
import { getDatabase } from "@netlify/database";
import { currentUser } from "./auth.mts";

export type TeamMember = { email: string; name: string; roles: string[]; admin: boolean; owner: boolean };

export const ownerEmails = () => (Netlify.env.get("PORTAL_ADMINS") || "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);

export async function teamAccess(req: Request): Promise<TeamMember | null> {
  const user = await currentUser(req).catch(() => null);
  if (!user) return null;
  const email = user.email;
  const roles: string[] = user.roles;
  const owner = ownerEmails().includes(email);
  let admin = owner || roles.includes("admin");
  let team = admin || roles.includes("team");
  let listedName = "";
  if (!admin) {
    try {
      const rows = await getDatabase().sql<Record<string, any>>`SELECT name, role FROM portal_access WHERE email = ${email} LIMIT 1`;
      const r = (rows as Record<string, any>[])[0];
      if (r) { team = true; admin = r.role === "admin"; listedName = r.name || ""; }
    } catch { /* table not there yet: fall back to roles only */ }
  }
  if (!team) return null;
  const name = user.user_metadata?.full_name || listedName || email.split("@")[0];
  return { email, name, roles, admin, owner };
}
