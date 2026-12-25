// Who is signed in, for vouches, ratings and comments. Since 25 Dec 2026 this is the one shared check in ./auth.mts
// (Supabase Auth, with the old Netlify Identity sign-ins accepted for a short while).
import { currentUser } from "./auth.mts";

export type Who = { email: string; user_metadata: Record<string, any> };

export async function whoIs(req: Request): Promise<Who | null> {
  const u = await currentUser(req);
  return u ? { email: u.email, user_metadata: u.user_metadata } : null;
}
