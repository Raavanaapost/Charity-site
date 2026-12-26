// Videos for a project's Project Smile pages (SURESH 26 Dec 2026: "post it for Elankes's page so they can see it").
// The team uploads a short video in the portal (People in charge > Project Smile video). It is kept in Netlify Blobs,
// never in the public repository, and is played only on the sponsor's private page: the server hands the file only to
// someone who may open that page (the sponsor's account, a family member's kept share link, or the team). No public address.
import { getStore } from "@netlify/blobs";
import { signedUrl } from "./day-media.mts";

export type Video = { id: string; title: string; mime: string; size: number; at: string; media?: string };
export const MAX_VIDEO = 5.5 * 1024 * 1024; // a function takes about 6 MB in one request
const store = (prod: boolean) => getStore({ name: prod ? "smile-media" : "smile-media-preview", consistency: "strong" });

export async function listVideos(slug: string, prod: boolean): Promise<Video[]> {
  try { return ((await store(prod).get(`list/${slug}`, { type: "json" })) as Video[] | null) || []; } catch { return []; }
}
export async function addVideo(slug: string, prod: boolean, title: string, mime: string, data: ArrayBuffer): Promise<Video[]> {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  const st = store(prod);
  await st.set(`v/${slug}/${id}`, data);
  const list = await listVideos(slug, prod);
  list.unshift({ id, title, mime, size: data.byteLength, at: new Date().toISOString() });
  await st.setJSON(`list/${slug}`, list);
  return list;
}
export async function removeVideo(slug: string, prod: boolean, id: string): Promise<Video[]> {
  const st = store(prod);
  const list = (await listVideos(slug, prod)).filter((v) => v.id !== id);
  await st.setJSON(`list/${slug}`, list);
  await st.delete(`v/${slug}/${id}`);
  return list;
}
// A video sent from the phone link that the team chose for the sponsor's page only (kept in parts, lib/day-media.mts).
export async function linkVideo(slug: string, prod: boolean, media: string, title: string, mime: string, size: number, on: boolean): Promise<Video[]> {
  const id = `m${media}`.slice(0, 21), st = store(prod);
  const list = (await listVideos(slug, prod)).filter((v) => v.id !== id);
  if (on) list.unshift({ id, title, mime, size, at: new Date().toISOString(), media });
  await st.setJSON(`list/${slug}`, list);
  return list;
}
// The file itself, for a viewer already allowed to open the page. A big phone-link video answers with a short-lived
// address instead, so the phone plays it in parts rather than loading it all first.
export async function videoResponse(slug: string, prod: boolean, id: string): Promise<Response> {
  const v = (await listVideos(slug, prod)).find((x) => x.id === id);
  if (v?.media) return Response.json({ url: await signedUrl(prod, v.media), mime: v.mime }, { headers: { "Cache-Control": "private, no-store" } });
  const data = v ? ((await store(prod).get(`v/${slug}/${id}`, { type: "arrayBuffer" })) as ArrayBuffer | null) : null;
  if (!v || !data) return Response.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(data, { headers: { "Content-Type": v.mime || "video/mp4", "Cache-Control": "private, no-store", "Content-Length": String(data.byteLength) } });
}
