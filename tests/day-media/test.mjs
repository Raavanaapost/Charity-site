// Videos and documents from the organiser's phone link (SURESH 26 Dec 2026), sent in 3 MB parts with the tus protocol:
// carry on after a dropped signal, limits, nothing public until the team chooses, documents team-only for good,
// a video for the public page or only the sponsor's page, files served in parts by signed address.
// Run: bash tests/unit/run.sh
import { PGlite } from '@electric-sql/pglite'; import fs from 'fs'; import assert from 'assert/strict';
process.env.PORTAL_ADMINS = 'team@raav.test'; globalThis.Netlify = { env: { get: (k) => process.env[k] } };
const pg = new PGlite();
const dir = new URL('../../netlify/database/migrations/', import.meta.url);
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) { try { await pg.exec(fs.readFileSync(new URL(f, dir), 'utf8')); } catch (e) { /* not needed here */ } }
globalThis.__db = { sql: async (s, ...v) => (await pg.query(s.reduce((a, x, i) => a + '$' + i + x), v)).rows };
const day = (await import('../../netlify/functions/day.mts')).default;
const follow = (await import('../../netlify/functions/follow.mts')).default;
const portal = (await import('../../netlify/functions/portal-api.mts')).default;
const materials = (await import('../../netlify/functions/materials.mts')).default;
const { listVideos, videoResponse } = await import('../../netlify/lib/smile-media.mts');
const { dayEvents } = await import('../../netlify/lib/day-alert.mts');
const CH = 3 * 1024 * 1024, ctx = { deploy: { context: 'test' } };
const as = (email) => { globalThis.__user = email ? { email, roles: [] } : null; };
const raw = async (path, method = 'GET', body, headers = {}) => day(new Request('https://x.org' + path, { method, headers, body }), ctx);
const call = async (h, path, method = 'GET', body) => { const r = await h(new Request('https://x.org' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), ctx); return [r.status, await r.json().catch(() => ({}))]; };
const md = o => Object.entries(o).map(([k, v]) => k + ' ' + Buffer.from(v).toString('base64')).join(',');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const slug = 'maha-arivagam-joy-trip-2026', tok = 'd'.repeat(32);
await pg.query(`INSERT INTO day_links (token, slug, label) VALUES ($1, $2, 'Kanagasuntharam Piratheep')`, [tok, slug]);
as('organiser@raav.test');

// A 7.5 MB video in three parts, the signal dropping after the first.
const size = Math.floor(CH * 2.5), vid = new Uint8Array(size); for (let i = 0; i < size; i++) vid[i] = (i * 7) % 251;
let r = await raw('/api/day/' + tok + '/tus', 'POST', null, { 'Upload-Length': String(size), 'Upload-Metadata': md({ kind: 'video', filename: 'bus.mp4', filetype: 'video/mp4', title: 'At the beach', body: 'Singing on the bus' }), 'Tus-Resumable': '1.0.0' });
ok(r.status === 201 && /\/api\/day\/d{32}\/tus\/[a-z0-9]{20}$/.test(r.headers.get('location')), 'a new video upload gets its own address');
const loc = r.headers.get('location'), id = loc.split('/').pop();
const patch = (off, end) => raw(loc, 'PATCH', vid.slice(off, end), { 'Content-Type': 'application/offset+octet-stream', 'Upload-Offset': String(off), 'Tus-Resumable': '1.0.0' });
r = await patch(0, CH); ok(r.status === 204 && r.headers.get('upload-offset') === String(CH), 'the first 3 MB part is kept');
r = await raw(loc, 'HEAD'); ok(r.headers.get('upload-offset') === String(CH), 'after a dropped signal the phone learns how much arrived');
r = await patch(0, CH); ok(r.status === 409, 'a part sent twice is refused, so nothing doubles');
r = await patch(CH, CH + 1000); ok(r.status === 400, 'a part that is not 3 MB (and not the last) is refused');
r = await patch(CH, 2 * CH); r = await patch(2 * CH, size); ok(r.status === 204 && r.headers.get('upload-offset') === String(size), 'it carries on and finishes');
let [row] = (await pg.query(`SELECT * FROM event_materials WHERE blob = $1`, [id])).rows;
ok(row && row.kind === 'video' && row.status === 'new' && row.store === 'daymedia' && row.size === size, 'the finished video waits in the team album');
ok(/At the beach/.test(row.caption), 'with the place and the comment');

// What the phone sees.
let [st, j] = await call(day, '/api/day/' + tok);
const mine = (j.media || []).find(x => x.id === id);
ok(mine && mine.state === 'waiting' && /^\/api\/media\/[a-z0-9]{20}\?e=\d+&s=[0-9a-f]{32}$/.test(mine.url), 'the phone sees it in the gallery, waiting, by a signed address');

// Served in parts, signed only.
r = await raw(mine.url, 'GET', null, { Range: 'bytes=3145720-3145735' });
const got = new Uint8Array(await r.arrayBuffer());
ok(r.status === 206 && r.headers.get('content-range') === `bytes 3145720-3145727/${size}` && got[0] === vid[3145720] && got.length === 8, 'a range across two parts answers from the first part');
r = await raw(mine.url, 'GET', null, { Range: 'bytes=7000000-' }); const g2 = new Uint8Array(await r.arrayBuffer());
ok(r.status === 206 && g2[0] === vid[7000000] && g2.length === size - 7000000, 'a range in the last part plays to the end');
r = await raw(mine.url); ok(r.status === 200 && (await r.arrayBuffer()).byteLength === size, 'the whole file streams when no range is asked');
r = await raw('/api/media/' + id); ok(r.status === 404, 'no signature: not found');
r = await raw(mine.url.replace(/s=[0-9a-f]{32}/, 's=' + '0'.repeat(32))); ok(r.status === 404, 'a wrong signature: not found');
r = await raw(mine.url.replace(/e=\d+/, 'e=' + (Math.floor(Date.now() / 1000) + 99999))); ok(r.status === 404, 'a changed expiry: not found');
r = await raw('/api/media/' + id + '?pub=1'); ok(r.status === 404, 'not public while waiting');
ok(!((await call(follow, '/api/follow'))[1].updates?.[slug] || []).some(u => u.video), 'not on the project page while waiting');

// Limits and checks.
r = await raw('/api/day/' + tok + '/tus', 'POST', null, { 'Upload-Length': String(400 * 1024 * 1024), 'Upload-Metadata': md({ kind: 'video', filename: 'long.mp4', filetype: 'video/mp4' }) });
ok(r.status === 413, 'a video over 300 MB is refused with a clear reason');
r = await raw('/api/day/' + tok + '/tus', 'POST', null, { 'Upload-Length': '1000', 'Upload-Metadata': md({ kind: 'video', filename: 'x.exe', filetype: 'application/x-msdownload' }) });
ok(r.status === 415, 'only videos as videos');
r = await raw('/api/day/' + tok + '/tus', 'POST', null, { 'Upload-Length': '1000', 'Upload-Metadata': md({ kind: 'document', filename: 'x.html', filetype: 'text/html' }) });
ok(r.status === 415, 'a web page is not a document');

// A document: team only, never public.
const doc = Buffer.from('%PDF-1.4 bill for the bus');
r = await raw('/api/day/' + tok + '/tus', 'POST', null, { 'Upload-Length': String(doc.length), 'Upload-Metadata': md({ kind: 'document', filename: 'bus-bill.pdf', filetype: 'application/pdf', title: 'Bus bill' }) });
const dloc = r.headers.get('location'), did = dloc.split('/').pop();
r = await raw(dloc, 'PATCH', doc, { 'Content-Type': 'application/offset+octet-stream', 'Upload-Offset': '0' });
const [drow] = (await pg.query(`SELECT * FROM event_materials WHERE blob = $1`, [did])).rows;
ok(drow && drow.kind === 'document' && drow.status === 'new', 'a document goes to the team album');
const ev = await dayEvents(globalThis.__db, slug, new Date(Date.now() - 3600e3).toISOString());
ok(ev.some(e => /Video "At the beach"/.test(e.text)) && ev.some(e => /Document "bus-bill.pdf" \(only the team/.test(e.text)), 'the team email lists the video and the document');
const alb = (await pg.query(`INSERT INTO album_links (slug, label) VALUES ($1, 'school') RETURNING token`, [slug])).rows[0].token;
const [, aj] = await call(materials, '/api/album/' + alb);
ok((aj.items || []).some(x => x.kind === 'video') && !(aj.items || []).some(x => x.kind === 'document'), 'the school album never shows a phone-link document');

// The team decides.
as('team@raav.test');
[st, j] = await call(portal, '/api/portal/followers');
const pv = (j.media || []).find(x => x.id === row.id), pd = (j.media || []).find(x => x.id === drow.id);
ok(pv && pv.status === 'new' && /^\/api\/media\//.test(pv.url) && pd, 'the portal lists the waiting video and the document');
[st, j] = await call(portal, '/api/portal/followers/media', 'POST', { id: drow.id, to: 'public' });
ok(st === 400, 'a document can never go public');
[st, j] = await call(portal, '/api/portal/followers/media', 'POST', { id: row.id, to: 'sponsor' });
const vs = await listVideos(slug, false);
ok(st === 200 && vs.some(v => v.media === id), "the sponsor's page lists the video");
const vr = await videoResponse(slug, false, vs.find(v => v.media === id).id); const vj = await vr.json();
ok(/^\/api\/media\/[a-z0-9]{20}\?e=/.test(vj.url), "the sponsor's page gets a signed address and plays it in parts");
r = await raw('/api/media/' + id + '?pub=1'); ok(r.status === 404, "sponsor's page only: still not public");
[st, j] = await call(portal, '/api/portal/followers/media', 'POST', { id: row.id, to: 'public' });
ok(!(await listVideos(slug, false)).some(v => v.media === id), "moved to the public page: off the sponsor's list");
const pub = ((await call(follow, '/api/follow'))[1].updates?.[slug] || []).find(u => u.video);
ok(pub && pub.video === `/api/media/${id}?pub=1` && pub.title === 'At the beach' && pub.live, 'public: in "Live from the day" with its title');
r = await raw(pub.video, 'GET', null, { Range: 'bytes=0-99' }); ok(r.status === 206, 'and anyone can play it');
r = await raw('/api/media/' + did + '?pub=1'); ok(r.status === 404, 'the document is still never public');

// The phone takes its own down; a stopped link takes nothing.
as('organiser@raav.test');
[st] = await call(day, '/api/day/' + tok + '/media/' + did, 'DELETE');
ok((await pg.query(`SELECT status FROM event_materials WHERE blob = $1`, [did])).rows[0].status === 'hidden', 'the sender can take a file down');
await pg.query(`UPDATE day_links SET stopped_at = NOW() WHERE token = $1`, [tok]);
r = await raw('/api/day/' + tok + '/tus', 'POST', null, { 'Upload-Length': '10', 'Upload-Metadata': md({ kind: 'video', filename: 'a.mp4', filetype: 'video/mp4' }) });
ok(r.status === 403, 'a stopped link takes no more files');
r = await raw(loc, 'HEAD'); ok(r.status === 403, 'nor carries on an old one');
console.log(`day media: ${pass} checks passed`);
