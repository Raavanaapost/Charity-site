// When the team shows photos of the day (SURESH 26 Dec 2026: "If new pics come from the trip the sponsors should be able
// to see, even followers"), and the project's "Tell the sponsor and followers" switch is on:
//   - the sponsor (each Project Smile link kept by a signed-in account) gets an email with their own private page link;
//   - each follower who gave an email gets an email with the public project page and their own stop link.
// One email per person, never a list of addresses; no photo inside (children's faces); no sponsor name or amount in the
// followers' email. Photos shown close together go in one email: at most one round per project every 10 minutes, the
// rest sent by the 15-minute check. WhatsApp followers get a ready button in the portal instead (no automatic WhatsApp).
// Each follower emailed is ticked as sent for that photo in the portal. Only the published site sends. Never throws.
import type { Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { sponsorPhotoIds } from "./sponsor-photos.mts";
import data from "../../projects.json" with { type: "json" };
import { escHtml, mailOn, sendMail, teamEmail } from "./mail.mts";
import { getSwitches } from "./project-switches.mts";

type Row = Record<string, any>;
type DB = { sql: (s: TemplateStringsArray, ...v: unknown[]) => Promise<unknown> };
const GAP = 10 * 60e3;
const SITE = () => Netlify.env.get("URL") || "https://raavanaa.org";
const proj = (slug: string) => ((data as { projects?: Row[] }).projects || []).find((p) => p && p.slug === slug) || {};
const store = () => getStore({ name: "photo-notices", consistency: "strong" });
const live = (context?: Context) => context?.deploy?.context === "production";

// Called after the team shows a photo. Queues it and sends when the 10-minute gap allows.
// sponsorOnly: shown only on the sponsor's page (SURESH 26 Dec 2026), so only the sponsor is told, never the followers.
export async function photoShown(db: DB, context: Context | undefined, slug: string, updateId: number, sponsorOnly = false): Promise<void> {
  try {
    if (!live(context) || !slug || !updateId) return;
    if (!(await getSwitches(slug, true)).tell_people) return;
    const key = `${sponsorOnly ? "pn-squeue" : "pn-queue"}/${slug}`;
    const st = store(), q = ((await st.get(key, { type: "json" })) as number[] | null) || [];
    if (!q.includes(updateId)) q.push(updateId);
    await st.setJSON(key, q);
    await sendRound(db, slug);
  } catch (e) { console.log("photo notice:", (e as Error).message); }
}

// From the 15-minute check.
export async function flushPhotoNotices(db: DB, context: Context | undefined): Promise<void> {
  try {
    if (!live(context)) return;
    const slugs = new Set<string>();
    for (const pre of ["pn-queue/", "pn-squeue/"]) { const { blobs } = await store().list({ prefix: pre }); for (const b of blobs) if (b.key.startsWith(pre)) slugs.add(b.key.slice(pre.length)); }
    for (const s of slugs) await sendRound(db, s);
  } catch (e) { console.log("photo notices flush:", (e as Error).message); }
}

async function sendRound(db: DB, slug: string): Promise<void> {
  const st = store(), now = Date.now();
  const last = (await st.get(`pn-sent/${slug}`, { type: "json" })) as { at?: string } | null;
  if (last?.at && now - Date.parse(last.at) < GAP) return;
  if (!(await getSwitches(slug, true)).tell_people) return; // turned off meanwhile: keep the queue, send nothing
  const q = ((await st.get(`pn-queue/${slug}`, { type: "json" })) as number[] | null) || [];
  const sq = ((await st.get(`pn-squeue/${slug}`, { type: "json" })) as number[] | null) || [];
  if (!q.length && !sq.length) return;
  // Only photos still shown: on the public page, or (sponsor's queue) on the sponsor's page.
  const pub = q.length ? (await db.sql`SELECT id, title FROM project_updates WHERE slug = ${slug} AND id = ANY(${q}) AND NOT hidden AND image <> '' AND kind <> 'receipt' ORDER BY created_at`) as Row[] : [];
  const mine = new Set(await sponsorPhotoIds(slug, true));
  const spo = sq.length ? ((await db.sql`SELECT id, title FROM project_updates WHERE slug = ${slug} AND id = ANY(${sq}) AND image <> '' AND kind <> 'receipt' ORDER BY created_at`) as Row[]).filter((u) => mine.has(Number(u.id))) : [];
  await st.setJSON(`pn-sent/${slug}`, { at: new Date(now).toISOString() });
  await st.delete(`pn-queue/${slug}`); await st.delete(`pn-squeue/${slug}`);
  const ups = [...pub, ...spo.filter((u) => !pub.some((x) => x.id === u.id))];
  if (!ups.length || !mailOn()) return;
  const p = proj(slug), title = String(p.title || slug), n = ups.length;
  const what = `${n} new photo${n > 1 ? "s" : ""} from the day`;
  const caps = ups.map((u) => String(u.title || "").trim()).filter(Boolean).slice(0, 5);
  const capLine = caps.length ? `\n\n${caps.map((c) => `· ${c}`).join("\n")}` : "";
  const capHtml = caps.length ? `<ul>${caps.map((c) => `<li>${escHtml(c)}</li>`).join("")}</ul>` : "";
  const site = SITE(), team = teamEmail();
  const box = (h: string) => `<div style="font:15px/1.6 sans-serif;max-width:520px">${h}<p style="color:#666;font-size:13px">Raavanaa</p></div>`;
  // Sponsors: their own private page.
  const sps = (await db.sql`SELECT token, claimed_email FROM project_sponsor_links WHERE slug = ${slug} AND NOT hidden AND claimed_email <> ''`) as Row[];
  for (const s of sps) {
    const url = `${site}/people-b?p=${encodeURIComponent(slug)}&s=${s.token}`;
    await sendMail(s.claimed_email, `${what}: ${title}`,
      `${what} of "${title}".${capLine}\n\nSee them on your Project Smile page:\n${url}\n\nTo stop these emails, reply to this email.`,
      box(`<p>${escHtml(what)} of “${escHtml(title)}”.</p>${capHtml}<p><a href="${escHtml(url)}">See them on your Project Smile page</a></p><p style="font-size:13px;color:#666">To stop these emails, reply to this email.</p>`), team);
  }
  // Followers with an email: the public page and their own stop link. Only photos that are public.
  if (!pub.length) return;
  const fn = pub.length, fwhat = `${fn} new photo${fn > 1 ? "s" : ""} from the day`;
  const fcaps = pub.map((u) => String(u.title || "").trim()).filter(Boolean).slice(0, 5);
  const fLine = fcaps.length ? `\n\n${fcaps.map((c) => `· ${c}`).join("\n")}` : "", fHtml = fcaps.length ? `<ul>${fcaps.map((c) => `<li>${escHtml(c)}</li>`).join("")}</ul>` : "";
  const fol = (await db.sql`SELECT id, token, contact FROM project_follows WHERE slug = ${slug} AND kind = 'email' AND stopped_at IS NULL`) as Row[];
  for (const f of fol) {
    const url = `${site}/projects/${slug}#live`, stop = `${site}/stop/${f.token}`;
    const ok = await sendMail(f.contact, `${fwhat}: ${title}`,
      `${fwhat} of "${title}".${fLine}\n\nSee them here:\n${url}\n\nStop these updates: ${stop}`,
      box(`<p>${escHtml(fwhat)} of “${escHtml(title)}”.</p>${fHtml}<p><a href="${escHtml(url)}">See the photos</a></p><p style="font-size:13px;color:#666"><a href="${escHtml(stop)}">Stop these updates</a></p>`), team);
    if (ok) for (const u of pub) await db.sql`INSERT INTO update_sends (update_id, follow_id, sent_by) VALUES (${u.id}, ${f.id}, 'email') ON CONFLICT DO NOTHING`;
  }
}
