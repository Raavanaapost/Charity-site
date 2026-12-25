// Photos from the organiser's phone link (/day/<token>) against the real migrations on an in-memory Postgres.
// SURESH 25 Dec 2026, before the Maha Arivagam trip: children's photos never go public before the team checks them.
// A photo waits (hidden, waiting) and the organiser still sees it on the phone page; the team shows it in the portal;
// a line with no photo and a receipt go on as before; a photo taken down is gone.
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
const as = (email) => { globalThis.__user = email ? { email, roles: [] } : null; };
const call = async (h, path, method = 'GET', body) => { const r = await h(new Request('https://x.org' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), { deploy: { context: 'test' } }); return [r.status, await r.json().catch(() => ({}))]; };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const slug = 'maha-arivagam-joy-trip-2026', tok = 'a'.repeat(32);
await pg.query(`INSERT INTO day_links (token, slug, label) VALUES ($1, $2, 'Piratheep')`, [tok, slug]);
const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]).toString('base64');
const pub = async () => { const [, d] = await call(follow, '/api/follow'); return (d.updates && d.updates[slug]) || []; };
as('organiser@raav.test');
let [st, j] = await call(day, '/api/day/' + tok, 'POST', { kind: 'live', title: 'At the beach', body: '', image: jpeg });
ok(st === 200 && j.ok, 'the organiser posts a photo from the phone link');
ok(!(await pub()).some(u => u.title === 'At the beach'), 'the photo is not public yet');
[st, j] = await call(day, '/api/day/' + tok);
const mine = (j.posts || []).find(p => p.title === 'At the beach');
ok(mine && mine.waiting && mine.image, 'the organiser still sees it, marked waiting');
[st, j] = await call(day, '/api/day/' + tok, 'POST', { kind: 'live', title: 'Bus left the pre-school', body: '' });
ok((await pub()).some(u => u.title === 'Bus left the pre-school'), 'a line with no photo shows at once');
as('team@raav.test');
ok((await pg.query(`SELECT hidden, waiting FROM project_updates WHERE title = 'At the beach'`)).rows[0].waiting === true, 'saved as waiting for the team');
const id = (await pg.query(`SELECT id FROM project_updates WHERE title = 'At the beach'`)).rows[0].id;
[st, j] = await call(portal, '/api/portal/updates/' + id, 'PATCH', { hidden: false });
ok(st === 200 && (await pub()).some(u => u.title === 'At the beach' && u.image), 'the team shows it: now on the project page');
as('organiser@raav.test');
[st, j] = await call(day, '/api/day/' + tok, 'POST', { kind: 'live', title: 'Wrong photo', body: '', image: jpeg });
const wid = (await pg.query(`SELECT id FROM project_updates WHERE title = 'Wrong photo'`)).rows[0].id;
await call(day, '/api/day/' + tok + '/' + wid, 'DELETE');
[st, j] = await call(day, '/api/day/' + tok);
ok(!(j.posts || []).some(p => p.title === 'Wrong photo'), 'a photo taken down is gone from the phone page');
console.log(`day photos: ${pass} checks passed`);
