// Photos shown to the sponsor first (SURESH 26 Dec 2026: "show only to Elankes first"). The team approves waiting photos
// for the sponsor's own Project Smile page; they stay off the public page until the team makes them public, a separate
// choice. Kept as a list of update ids per project in Netlify Blobs (no database change).
import { getStore } from "@netlify/blobs";

const store = (prod: boolean) => getStore({ name: prod ? "sponsor-photos" : "sponsor-photos-preview", consistency: "strong" });
export async function sponsorPhotoIds(slug: string, prod: boolean): Promise<number[]> {
  try { return (((await store(prod).get(`sp/${slug}`, { type: "json" })) as number[] | null) || []).filter((n) => Number.isInteger(n)); } catch { return []; }
}
export async function setSponsorPhotos(slug: string, prod: boolean, add: number[], remove: number[]): Promise<number[]> {
  const cur = new Set(await sponsorPhotoIds(slug, prod));
  for (const n of add) cur.add(n);
  for (const n of remove) cur.delete(n);
  const list = [...cur];
  await store(prod).setJSON(`sp/${slug}`, list);
  return list;
}
export async function allSponsorPhotos(prod: boolean): Promise<Record<string, number[]>> {
  const out: Record<string, number[]> = {};
  try {
    const { blobs } = await store(prod).list({ prefix: "sp/" });
    for (const b of blobs) if (b.key.startsWith("sp/")) out[b.key.slice(3)] = await sponsorPhotoIds(b.key.slice(3), prod);
  } catch { /* none yet */ }
  return out;
}
