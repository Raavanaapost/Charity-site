// Videos and documents from the organiser's phone link (SURESH 26 Dec 2026: "upload the photos, videos and documents here").
// Phone videos are far bigger than one request can carry (about 6 MB), and the signal on a trip drops. So the phone sends
// with tus-js-client (the open tus resumable-upload protocol, vendor/tus.min.js) in 3 MB parts; each part is kept in
// Netlify Blobs as it arrives, and after a dropped signal the phone asks how much arrived and carries on from there.
// Nothing here is public: a finished file becomes a row in event_materials (the team's private album, store "daymedia",
// status "new" = waiting). Documents (letters, bills, lists) stay team-only for good. A video the team approves goes on
// the public page (status "public") or only on the sponsor's Project Smile page (status "sponsor").
// Files are served in parts too (HTTP Range), so a 200 MB video plays at once on a phone without loading it all.
import { getStore } from "@netlify/blobs";

type Row = Record<string, any>;
type DB = { sql: (s: TemplateStringsArray, ...v: unknown[]) => Promise<unknown> };
export const CHUNK = 3 * 1024 * 1024;        // one part per request, well under the 6 MB a function takes
export const MAX_VIDEO = 300 * 1024 * 1024;  // about 2 to 3 minutes of phone video
export const MAX_DOC = 25 * 1024 * 1024;
export const PER_HOUR = 40;                   // files per link per hour (the link is forwarded on WhatsApp)
export const PER_DAY_BYTES = 3 * 1024 * 1024 * 1024;
const DOC_TYPES = /^(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.[\w.-]+|application\/vnd\.ms-excel|application\/vnd\.oasis\.opendocument\.[\w.-]+|text\/plain|text\/csv|image\/(jpeg|png|webp|heic|heif))$/;
const TUS = { "Tus-Resumable": "1.0.0", "Cache-Control": "no-store" };
const H = (h: Record<string, string> = {}) => ({ ...TUS, "Access-Control-Expose-Headers": "Location, Upload-Offset, Upload-Length, Tus-Resumable", ...h });

export const mediaStore = (prod: boolean) => getStore({ name: prod ? "day-media" : "day-media-preview", consistency: "strong" });

export type Meta = { id: string; slug: string; token: string; label: string; kind: "video" | "document"; name: string; type: string; size: number;
  offset: number; done: boolean; at: string; title: string; body: string; mat?: number };

const b64 = (s: string) => { try { return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))); } catch { return ""; } };
export function parseMeta(h: string | null): Record<string, string> {
  const o: Record<string, string> = {};
  for (const part of String(h || "").split(",")) { const [k, v] = part.trim().split(" "); if (k) o[k] = v ? b64(v) : ""; }
  return o;
}
const clip = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n).replace(/[<>]/g, "");

export async function getMeta(prod: boolean, id: string): Promise<Meta | null> {
  if (!/^[a-z0-9]{20}$/.test(id)) return null;
  try { return (await mediaStore(prod).get(`u/${id}`, { type: "json" })) as Meta | null; } catch { return null; }
}
export async function myUploads(prod: boolean, token: string): Promise<string[]> {
  try { return ((await mediaStore(prod).get(`t/${token}`, { type: "json" })) as string[] | null) || []; } catch { return []; }
}

// POST /api/day/<token>/tus : a new upload. Upload-Length and Upload-Metadata (kind, filename, filetype, title, body).
export async function tusCreate(req: Request, prod: boolean, link: { token: string; slug: string; label: string }): Promise<Response> {
  const size = Number(req.headers.get("upload-length"));
  const m = parseMeta(req.headers.get("upload-metadata"));
  const type = clip(m.filetype, 120).toLowerCase(), kind = m.kind === "document" ? "document" : "video";
  if (!Number.isFinite(size) || size <= 0) return new Response("Upload-Length needed", { status: 400, headers: H() });
  if (kind === "video" && !/^video\//.test(type)) return new Response("Only a video here", { status: 415, headers: H() });
  if (kind === "document" && !DOC_TYPES.test(type)) return new Response("That kind of file cannot be sent. Send a PDF, Word, Excel or a photo of the page.", { status: 415, headers: H() });
  const max = kind === "video" ? MAX_VIDEO : MAX_DOC;
  if (size > max) return new Response(kind === "video" ? "That video is too long. Please send a part under 300 MB (about 2 minutes)." : "That file is over 25 MB.", { status: 413, headers: H() });
  // A ceiling, since the link is forwarded: files an hour and bytes a day per link.
  const st = mediaStore(prod), qk = `q/${link.token}`, now = Date.now();
  const q = ((await st.get(qk, { type: "json" })) as { h: number; hn: number; d: string; bytes: number } | null) || { h: 0, hn: 0, d: "", bytes: 0 };
  const hour = Math.floor(now / 3600e3), day = new Date(now).toISOString().slice(0, 10);
  if (q.h !== hour) { q.h = hour; q.hn = 0; }
  if (q.d !== day) { q.d = day; q.bytes = 0; }
  if (q.hn >= PER_HOUR || q.bytes + size > PER_DAY_BYTES) return new Response("That is a lot for one link. Please wait a little and try again, or ask the team.", { status: 429, headers: H() });
  q.hn++; q.bytes += size; await st.setJSON(qk, q);
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
  const meta: Meta = { id, slug: link.slug, token: link.token, label: link.label || "", kind, name: clip(m.filename, 120) || (kind === "video" ? "Video" : "Document"),
    type, size, offset: 0, done: false, at: new Date(now).toISOString(), title: clip(m.title, 120), body: clip(m.body, 1200) };
  await st.setJSON(`u/${id}`, meta);
  const mine = await myUploads(prod, link.token); mine.unshift(id); await st.setJSON(`t/${link.token}`, mine.slice(0, 500));
  return new Response(null, { status: 201, headers: H({ Location: `/api/day/${link.token}/tus/${id}`, "Upload-Offset": "0" }) });
}

// HEAD: how much arrived (the phone carries on from here after a dropped signal).
export async function tusHead(prod: boolean, token: string, id: string): Promise<Response> {
  const m = await getMeta(prod, id);
  if (!m || m.token !== token) return new Response(null, { status: 404, headers: H() });
  return new Response(null, { status: 200, headers: H({ "Upload-Offset": String(m.offset), "Upload-Length": String(m.size) }) });
}

// PATCH: one part. It must start where the last one ended and be exactly CHUNK long (the last part may be shorter).
export async function tusPatch(req: Request, prod: boolean, token: string, id: string, finish: (m: Meta) => Promise<void>): Promise<Response> {
  const m = await getMeta(prod, id);
  if (!m || m.token !== token) return new Response(null, { status: 404, headers: H() });
  if (!/application\/offset\+octet-stream/.test(req.headers.get("content-type") || "")) return new Response(null, { status: 415, headers: H() });
  const off = Number(req.headers.get("upload-offset"));
  if (off !== m.offset) return new Response(null, { status: 409, headers: H({ "Upload-Offset": String(m.offset) }) });
  if (m.done) return new Response(null, { status: 204, headers: H({ "Upload-Offset": String(m.offset) }) });
  const buf = await req.arrayBuffer();
  const last = off + buf.byteLength === m.size;
  if (!buf.byteLength || off % CHUNK || (buf.byteLength !== CHUNK && !last) || off + buf.byteLength > m.size)
    return new Response("Each part must be 3 MB", { status: 400, headers: H({ "Upload-Offset": String(m.offset) }) });
  const st = mediaStore(prod);
  await st.set(`c/${id}/${off / CHUNK}`, buf);
  m.offset = off + buf.byteLength;
  if (last) { m.done = true; try { await finish(m); } catch (e) { console.log("day-media: could not file the upload", e); } }
  await st.setJSON(`u/${id}`, m);
  return new Response(null, { status: 204, headers: H({ "Upload-Offset": String(m.offset) }) });
}

export const tusOptions = () => new Response(null, { status: 204, headers: H({ "Tus-Version": "1.0.0", "Tus-Extension": "creation", "Tus-Max-Size": String(MAX_VIDEO) }) });

// The finished file goes into the team's private album, waiting.
export async function fileIt(db: DB, m: Meta): Promise<number> {
  const [r] = (await db.sql`INSERT INTO event_materials (slug, source, sender, kind, mime, store, blob, caption, status, reason, name, size)
    VALUES (${m.slug}, 'day', ${`day:${m.label || "phone link"}`}, ${m.kind}, ${m.type}, 'daymedia', ${m.id}, ${[m.title, m.body].filter(Boolean).join(": ").slice(0, 600)},
      'new', ${m.kind === "document" ? "from the phone link: team only" : "from the phone link: waiting for the team"}, ${m.name}, ${m.size}) RETURNING id`) as Row[];
  m.mat = Number(r?.id) || 0;
  return m.mat;
}

// Serve the file, in parts when the browser asks (a phone plays a video by asking for parts).
export async function serveMedia(req: Request, prod: boolean, id: string, opts: { download?: boolean } = {}): Promise<Response> {
  const m = await getMeta(prod, id);
  if (!m || !m.done) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const st = mediaStore(prod), size = m.size, n = Math.ceil(size / CHUNK);
  const safe = /^(video|image)\//.test(m.type) || m.type === "application/pdf" ? m.type : "application/octet-stream";
  const base: Record<string, string> = { "Content-Type": safe, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" };
  if (opts.download || safe === "application/octet-stream") base["Content-Disposition"] = `attachment; filename="${m.name.replace(/[^\w.-]/g, "_")}"`;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (range && (range[1] || range[2])) {
    let a = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    let b = range[1] && range[2] ? Number(range[2]) : size - 1;
    if (a >= size || a > b) return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${size}` } });
    const k = Math.floor(a / CHUNK); b = Math.min(b, (k + 1) * CHUNK - 1, size - 1); // one part per answer; the browser asks for the next
    const part = (await st.get(`c/${id}/${k}`, { type: "arrayBuffer" })) as ArrayBuffer | null;
    if (!part) return new Response("Not found", { status: 404 });
    const body = part.slice(a - k * CHUNK, b - k * CHUNK + 1);
    return new Response(body, { status: 206, headers: { ...base, "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": String(body.byteLength) } });
  }
  let k = 0;
  const stream = new ReadableStream({ async pull(c) {
    if (k >= n) return c.close();
    const part = (await st.get(`c/${id}/${k++}`, { type: "arrayBuffer" })) as ArrayBuffer | null;
    if (!part) return c.error(new Error("missing part"));
    c.enqueue(new Uint8Array(part));
  } });
  return new Response(stream, { status: 200, headers: { ...base, "Content-Length": String(size) } });
}

// Short-lived signed addresses, so a <video> tag can play a private file without a sign-in header.
async function secret(prod: boolean): Promise<string> {
  const st = mediaStore(prod);
  let s = (await st.get("secret")) as string | null;
  if (!s) { s = crypto.randomUUID() + crypto.randomUUID(); await st.set("secret", s); }
  return s;
}
async function hmac(key: string, msg: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)))).map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
export async function signedUrl(prod: boolean, id: string, hours = 6): Promise<string> {
  const e = Math.floor(Date.now() / 1000) + hours * 3600;
  return `/api/media/${id}?e=${e}&s=${await hmac(await secret(prod), `${id}.${e}`)}`;
}
export async function checkSigned(prod: boolean, id: string, e: string | null, s: string | null): Promise<boolean> {
  if (!e || !s || Number(e) < Date.now() / 1000) return false;
  return (await hmac(await secret(prod), `${id}.${e}`)) === s;
}
