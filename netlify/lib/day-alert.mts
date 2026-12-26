// An email to the team when the organiser does something on the day (SURESH 26 Dec 2026: "Will I get any updates about
// the trip if he selects something on the form"): a photo or note from the phone link for the day, a receipt, a to-do
// tick or a "We are here" stop. One email holds everything since the last one, and at most one email per project goes
// out every 10 minutes; what comes in between waits for the next post or the 15-minute check (auto-check). A photo is
// never put inside the email (children's faces): the email says it is waiting and links straight to its card in the
// portal. Only the published site sends. A mail failure never stops what the organiser saved.
import type { Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import data from "../../projects.json" with { type: "json" };
import { escHtml, mailOn, sendMail, teamEmail } from "./mail.mts";
import { getSwitches } from "./project-switches.mts";

type Row = Record<string, any>;
type DB = { sql: (s: TemplateStringsArray, ...v: unknown[]) => Promise<unknown> };
const GAP = 10 * 60e3;
const SITE = () => Netlify.env.get("URL") || "https://raavanaa.org";
const PROJECTS = ((data as { projects?: Row[] }).projects || []).filter((p) => p && p.slug);
const proj = (slug: string) => PROJECTS.find((p) => p.slug === slug);
export const slTime = (d: unknown) => new Date(String(d)).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Colombo" }).replace(/\s?([ap])\.?m\.?/i, " $1m");

// What a task key means, in the words of the people page.
export function taskLabel(slug: string, key: string): string {
  const p = proj(slug) || {};
  if (key === "funds") return "Funds received";
  let m = /^budget-(\d+)$/.exec(key);
  if (m) return String(p.budget?.[+m[1]]?.item || key);
  m = /^stop-(\d+)$/.exec(key);
  if (m) return `We are here: ${String(p.programme?.[+m[1]]?.en || `stop ${+m[1] + 1}`)}`;
  return key;
}

// Everything the organiser did on a project since a time, oldest first.
export async function dayEvents(db: DB, slug: string, since: string) {
  const ups = (await db.sql`SELECT u.id, u.title, u.body, u.kind, u.amount, u.image, u.waiting, u.created_at, COALESCE(l.label, '') AS label
    FROM project_updates u LEFT JOIN day_links l ON u.posted_by = 'day:' || l.token
    WHERE u.slug = ${slug} AND u.posted_by LIKE 'day:%' AND u.created_at > ${since} ORDER BY u.created_at`) as Row[];
  const ticks = (await db.sql`SELECT task_key, done, done_by, done_at FROM project_tasks
    WHERE slug = ${slug} AND done_at > ${since} AND task_key <> 'test-probe' ORDER BY done_at`) as Row[];
  // Videos and documents from the phone link (lib/day-media.mts), kept in the team's private album.
  let media: Row[] = [];
  try { media = (await db.sql`SELECT kind, name, caption, sender, created_at FROM event_materials
    WHERE slug = ${slug} AND source = 'day' AND store = 'daymedia' AND created_at > ${since} ORDER BY created_at`) as Row[]; } catch { /* older database */ }
  const site = SITE();
  const out: { at: string; text: string; link: string }[] = [];
  for (const x of media) {
    const who = String(x.sender || "").replace(/^day:/, ""), name = String(x.caption || x.name || "").split(":")[0] || x.name;
    out.push({ at: x.created_at, text: `${who && who !== "phone link" ? who + ": " : ""}${x.kind === "video" ? `Video "${name}": waiting for you to check it` : `Document "${x.name}" (only the team sees it)`}`, link: `${site}/portal#/followers/${slug}` });
  }
  for (const u of ups) {
    const who = u.label ? `${u.label}: ` : "";
    const what = u.kind === "receipt" ? `Receipt "${u.title}"${+u.amount ? `, Rs ${Math.round(+u.amount).toLocaleString("en-US")}` : ""} (waits for your check)`
      : u.image ? `Photo "${u.title || "from the day"}": waiting for you to check it before it shows on the page`
      : `Note "${u.title}" (on the project page now)`;
    out.push({ at: u.created_at, text: `${who}${what}`, link: u.image || u.kind === "receipt" ? `${site}/portal#/followers/${slug}/u${u.id}` : `${site}/projects/${slug}` });
  }
  for (const t of ticks) {
    out.push({ at: t.done_at, text: `${t.done ? "Ticked" : "Tick taken off"}: ${taskLabel(slug, t.task_key)}${t.done_by ? ` (by ${t.done_by})` : ""}`, link: `${site}/projects/${slug}/people` });
  }
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

const store = () => getStore({ name: "day-alerts", consistency: "strong" });
const live = (context?: Context) => context?.deploy?.context === "production";

// Call after the organiser's post is saved. Never throws.
export async function dayAlert(db: DB, context: Context | undefined, slug: string): Promise<void> {
  try {
    if (!live(context) || !mailOn() || !slug) return;
    if (!(await getSwitches(slug, true)).alert_me) return; // "Email me" switched off for this project
    const st = store(), key = `sent/${slug}`, now = Date.now();
    const last = (await st.get(key, { type: "json" })) as { at?: string } | null;
    if (last?.at && now - Date.parse(last.at) < GAP) { await st.setJSON(`pending/${slug}`, { at: new Date(now).toISOString() }); return; }
    const since = last?.at || new Date(now - 2 * 3600e3).toISOString();
    const ev = await dayEvents(db, slug, since);
    await st.delete(`pending/${slug}`);
    if (!ev.length) return;
    await st.setJSON(key, { at: new Date(now).toISOString() });
    const title = String(proj(slug)?.title || slug);
    const ph = ev.filter((e) => /Photo "/.test(e.text)).length, vi = ev.filter((e) => /Video "/.test(e.text)).length, photos = ph + vi;
    const waitWord = !vi ? `${ph} photo${ph > 1 ? "s" : ""}` : !ph ? `${vi} video${vi > 1 ? "s" : ""}` : `${ph} photo${ph > 1 ? "s" : ""} and ${vi} video${vi > 1 ? "s" : ""}`;
    const subject = `${photos ? `${waitWord} waiting · ` : ""}${ev.length} update${ev.length > 1 ? "s" : ""} from the day: ${title}`;
    const text = ev.map((e) => `${slTime(e.at)}  ${e.text}\n  ${e.link}`).join("\n\n") + `\n\nTimes are Sri Lanka time.\nPhotos: ${SITE()}/portal#/followers/${slug}\nPeople page: ${SITE()}/projects/${slug}/people`;
    const html = `<p style="font:15px/1.5 sans-serif">${escHtml(title)}</p><ul style="font:15px/1.6 sans-serif;padding-left:18px">${ev.map((e) =>
      `<li><b>${escHtml(slTime(e.at))}</b> ${escHtml(e.text)} · <a href="${escHtml(e.link)}">${/Photo "|Video "|Receipt "|Document "/.test(e.text) ? "Check it" : "Open"}</a></li>`).join("")}</ul><p style="font:13px sans-serif;color:#666">Times are Sri Lanka time.</p>`;
    await sendMail(teamEmail(), subject, text, html);
  } catch (e) {
    console.log("day alert not sent:", (e as Error).message);
  }
}

// From the 15-minute check: send what waited because of the 10-minute gap.
export async function flushDayAlerts(db: DB, context: Context | undefined): Promise<void> {
  try {
    if (!live(context) || !mailOn()) return;
    const { blobs } = await store().list({ prefix: "pending/" });
    for (const b of blobs) if (b.key.startsWith("pending/")) await dayAlert(db, context, b.key.slice("pending/".length));
  } catch (e) {
    console.log("day alerts flush:", (e as Error).message);
  }
}
