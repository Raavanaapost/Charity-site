// Two switches per project (SURESH 26 Dec 2026: "I need to notify turn it on or off"), set in the portal's
// Followers & updates:
//   alert_me     email the team when the organiser posts on the day (lib/day-alert.mts). On unless turned off.
//   tell_people  when the team shows a photo of the day, email the sponsor (their Project Smile link) and each follower
//                who gave an email (lib/photo-notice.mts). OFF until the team turns it on, so nobody gets mail by surprise.
// Kept in Netlify Blobs (no table needed); the draft and the published site use separate stores.
import { getStore } from "@netlify/blobs";

export type Switches = { alert_me: boolean; tell_people: boolean };
const DEF: Switches = { alert_me: true, tell_people: false };
const store = (prod: boolean) => getStore({ name: prod ? "project-switches" : "project-switches-preview", consistency: "strong" });

export async function getSwitches(slug: string, prod: boolean): Promise<Switches> {
  try {
    const v = (await store(prod).get(`s/${slug}`, { type: "json" })) as Partial<Switches> | null;
    return { alert_me: v?.alert_me !== false, tell_people: v?.tell_people === true };
  } catch { return { ...DEF }; }
}
export async function setSwitches(slug: string, prod: boolean, v: Partial<Switches>): Promise<Switches> {
  const cur = await getSwitches(slug, prod);
  const next = { alert_me: typeof v.alert_me === "boolean" ? v.alert_me : cur.alert_me, tell_people: typeof v.tell_people === "boolean" ? v.tell_people : cur.tell_people };
  await store(prod).setJSON(`s/${slug}`, next);
  return next;
}
export async function allSwitches(prod: boolean): Promise<Record<string, Switches>> {
  const out: Record<string, Switches> = {};
  try {
    const { blobs } = await store(prod).list({ prefix: "s/" });
    for (const b of blobs) if (b.key.startsWith("s/")) out[b.key.slice(2)] = await getSwitches(b.key.slice(2), prod);
  } catch { /* none yet */ }
  return out;
}
