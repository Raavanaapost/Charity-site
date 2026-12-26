// A video on the sponsor's Project Smile page (SURESH 26 Dec 2026): the team uploads it; only someone who may open the
// sponsor's page (their account, a family share link kept by an account, or the team) gets the file. On an in-memory Postgres.
// Run: bash tests/unit/run.sh
import { PGlite } from '@electric-sql/pglite'; import fs from 'fs'; import assert from 'assert/strict';
process.env.PORTAL_ADMINS = 'team@raav.test'; globalThis.Netlify = { env: { get: (k) => process.env[k] } };
const pg = new PGlite();
const dir = new URL('../../netlify/database/migrations/', import.meta.url);
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) { try { await pg.exec(fs.readFileSync(new URL(f, dir), 'utf8')); } catch (e) { /* not needed here */ } }
globalThis.__db = { sql: async (s, ...v) => (await pg.query(s.reduce((a, x, i) => a + '$' + i + x), v)).rows };
const ag = (await import('../../netlify/functions/agreements.mts')).default;
const as = (email) => { globalThis.__user = email ? { email, roles: [] } : null; };
const raw = async (path, method = 'GET', body, type = 'application/json') => ag(new Request('https://x.org' + path, { method, headers: { 'content-type': type }, body }), { deploy: { context: 'production' } });
const call = async (path, method = 'GET', body) => { const r = await raw(path, method, body ? JSON.stringify(body) : undefined); return [r.status, await r.json().catch(() => ({}))]; };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const slug = 'maha-arivagam-joy-trip-2026';
await pg.query(`INSERT INTO project_sponsor_links (token, slug, give_ref, to_name, in_name) VALUES ('tokA',$1,'G-1','Elankes and Breyanka','Breyanka Elankes')`, [slug]);
const mp4 = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 109, 112, 52, 50, 1, 2, 3, 4]);
as('stranger@raav.test'); let r = await raw(`/api/agreements/${slug}/videos?title=On%20the%20bus`, 'POST', mp4, 'video/mp4');
ok(r.status === 401, 'only the team can upload');
as('team@raav.test'); r = await raw(`/api/agreements/${slug}/videos?title=On%20the%20bus`, 'POST', mp4, 'video/mp4');
let j = await r.json(); ok(r.status === 200 && j.videos.length === 1, 'the team uploads a video');
const id = j.videos[0].id;
r = await raw(`/api/agreements/${slug}/videos`, 'POST', new Uint8Array([1, 2]), 'image/png'); ok(r.status === 400, 'only a video file');
let [st, t] = await call(`/api/agreements/${slug}`); ok(st === 200 && t.videos && t.videos[0].id === id, 'the portal lists it');
as(null); r = await raw(`/api/agree/sponsor/tokA/video/${id}`); ok(r.status === 401, 'signed out: no video');
as('elankes@raav.test'); [st, j] = await call('/api/agree/sponsor/tokA'); ok(st === 200 && j.videos.length === 1 && j.videos[0].title === 'On the bus', 'the sponsor page lists the video');
r = await raw(`/api/agree/sponsor/tokA/video/${id}`); const buf = new Uint8Array(await r.arrayBuffer());
ok(r.status === 200 && r.headers.get('content-type') === 'video/mp4' && buf.length === mp4.length && /private/.test(r.headers.get('cache-control')), 'the sponsor gets the file, not cached publicly');
as('stranger@raav.test'); r = await raw(`/api/agree/sponsor/tokA/video/${id}`); ok(r.status === 403, 'a forwarded link: no video for another account');
as('elankes@raav.test'); [st, j] = await call('/api/agree/sponsor/tokA/shares', 'POST', { label: 'sister' }); const ftok = new URL('https://x.org' + j.url).searchParams.get('f');
as('sister@raav.test'); await call('/api/agree/sponsor-share/' + ftok); r = await raw(`/api/agree/sponsor-share/${ftok}/video/${id}`); ok(r.status === 200, 'the family member who keeps the share link sees it');
as('cousin@raav.test'); r = await raw(`/api/agree/sponsor-share/${ftok}/video/${id}`); ok(r.status === 403, 'a forwarded share link: no video');
as('team@raav.test'); [st, j] = await call(`/api/agreements/${slug}/videos/${id}`, 'DELETE'); ok(st === 200 && j.videos.length === 0, 'the team removes it');
as('elankes@raav.test'); r = await raw(`/api/agree/sponsor/tokA/video/${id}`); ok(r.status === 404, 'gone after removal');
console.log(`smile video: ${pass} checks passed`);
