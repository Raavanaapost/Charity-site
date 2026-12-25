// Who is signed in: ONE check for every function (SURESH 25 Dec 2026: "all logins on an existing, proven login system").
//
// Sign-in runs on Supabase Auth (its own email code and Google sign-in). This file never checks a password or a code
// itself: it hands the person's token to Supabase and Supabase says who they are, every time.
//
// For two weeks after the switch, a person still signed in with the old Netlify Identity is also accepted (checked by
// Netlify Identity itself), so nobody is thrown out in the middle of something. NETLIFY_AUTH_UNTIL (a date, for
// example 2027-01-15) ends that; "off" ends it at once. Until Supabase is set up (no SUPABASE_URL), only Netlify Identity
// is used, exactly as before.
import { createServerClient, parseCookieHeader } from "@supabase/ssr";
import { getUser as netlifyUser } from "@netlify/identity";

export type Who = {
  id: string;
  email: string;
  name: string;
  user_metadata: Record<string, any>;
  roles: string[];
  via: "supabase" | "netlify";
};

const env = (k: string) => (typeof Netlify !== "undefined" ? Netlify.env.get(k) : process.env[k]) || "";
export const supabaseOn = () => !!(env("SUPABASE_URL") && env("SUPABASE_ANON_KEY"));

function netlifyStillOn(): boolean {
  const until = env("NETLIFY_AUTH_UNTIL");
  if (!until) return true;
  if (until === "off") return false;
  const t = Date.parse(until);
  return isFinite(t) ? Date.now() < t : true;
}

function shape(u: Record<string, any>, via: Who["via"]): Who | null {
  if (!u || !u.email) return null;
  const meta = u.user_metadata || u.metadata || {};
  const app = u.app_metadata || {};
  const roles = Array.isArray(app.roles) ? app.roles : Array.isArray(u.roles) ? u.roles : [];
  const email = String(u.email).toLowerCase();
  return { id: String(u.id || ""), email, name: meta.full_name || meta.name || email.split("@")[0], user_metadata: meta, roles, via };
}

async function fromSupabase(req: Request): Promise<Who | null> {
  const auth = req.headers.get("authorization") || "";
  const bearer = /^Bearer\s+(\S+)/i.exec(auth)?.[1] || "";
  const client = createServerClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    cookies: {
      getAll: () => parseCookieHeader(req.headers.get("cookie") || "").map((c) => ({ name: c.name, value: c.value ?? "" })),
      setAll: () => { /* a function answer does not refresh the browser's sign-in; the page's own library does */ },
    },
  });
  try {
    const { data, error } = bearer ? await client.auth.getUser(bearer) : await client.auth.getUser();
    if (!error && data?.user) return shape(data.user as Record<string, any>, "supabase");
  } catch { /* Supabase not reachable: fall through */ }
  return null;
}

async function fromNetlify(req: Request): Promise<Who | null> {
  const auth = req.headers.get("authorization") || "";
  if (/^Bearer\s+\S+/i.test(auth)) {
    try {
      const r = await fetch(new URL("/.netlify/identity/user", req.url), { headers: { Authorization: auth } });
      if (r.ok) { const u = shape(await r.json(), "netlify"); if (u) return u; }
    } catch { /* fall back to the cookie */ }
  }
  const u = (await netlifyUser().catch(() => null)) as Record<string, any> | null;
  return u ? shape(u, "netlify") : null;
}

/** The signed-in person for this request, or null. */
export async function currentUser(req: Request): Promise<Who | null> {
  if (supabaseOn()) {
    const s = await fromSupabase(req);
    if (s) return s;
    if (!netlifyStillOn()) return null;
  }
  return fromNetlify(req);
}
