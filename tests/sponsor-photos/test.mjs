// "Show only to Elankes first" (SURESH 26 Dec 2026): the team shows waiting photos on the sponsor's Project Smile page
// only; they stay off the public page and away from followers until the team makes them public, a separate choice.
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
const ag = (await import('../../netlify/functions/agreements.mts')).default;
const as = (email) => { globalThis.__user = email ? { email, roles: [] } : null; };
const call = async (h, path, method = 'GET', body) => { const r = await h(new Request('https://x.org' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), { deploy: { context: 'test' } }); return [r.status, await r.json().catch(() => ({}))]; };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const slug = 'maha-arivagam-joy-trip-2026', tok = 'f'.repeat(32);
await pg.query(`INSERT INTO day_links (token, slug, label) VALUES ($1, $2, 'Piratheep')`, [tok, slug]);
await pg.query(`INSERT INTO project_sponsor_links (token, slug, give_ref, to_name, in_name) VALUES ('tokE',$1,'G-1008','Elankes and Breyanka','Breyanka Elankes')`, [slug]);
const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]).toString('base64');
as('organiser@raav.test');
for (const t of ['On the bus', 'At the beach', 'Lunch']) await call(day, '/api/day/' + tok, 'POST', { kind: 'live', title: t, image: jpeg });
const ids = (await pg.query(`SELECT id FROM project_updates ORDER BY id`)).rows.map(r => r.id);
const pub = async () => ((await call(follow, '/api/follow'))[1].updates?.[slug] || []).filter(u => u.image);
as('elankes@raav.test'); let [st, j] = await call(ag, '/api/agree/sponsor/tokE');
ok(st === 200 && (j.photos || []).length === 0, 'waiting photos: Elankes sees none yet');

as('team@raav.test');
[st, j] = await call(portal, '/api/portal/followers/photos', 'POST', { slug, ids: [ids[0], ids[1]], to: 'sponsor' });
ok(st === 200 && j.updates.filter(u => u.sponsor).length === 2, 'the team shows two to the sponsor only');
ok(j.updates.find(u => u.id === ids[2]).waiting, 'the unticked one still waits');
ok((await pub()).length === 0, 'none on the public page');
as('elankes@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor/tokE');
ok(j.photos.length === 2 && j.photos.every(p => p.mine && /^\/api\/day\/photo\//.test(p.image)), "Elankes sees the two on his page, marked his only");
as('stranger@raav.test'); [st] = await call(ag, '/api/agree/sponsor/tokE'); ok(st === 403, 'nobody else opens his page');

as('team@raav.test');
[st, j] = await call(portal, '/api/portal/followers/photos', 'POST', { slug, ids: [ids[0]], to: 'public' });
ok((await pub()).length === 1, 'making one public puts it on the project page');
as('elankes@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor/tokE');
ok(j.photos.length === 2 && j.photos.filter(p => p.mine).length === 1, 'Elankes still sees both; one is now public');
as('team@raav.test');
[st, j] = await call(portal, '/api/portal/followers/photos', 'POST', { slug, ids: [ids[1]], to: 'hidden' });
as('elankes@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor/tokE');
ok(j.photos.length === 1, 'taken back: gone from his page');
as('team@raav.test');
[st, j] = await call(portal, '/api/portal/followers/photos', 'POST', { slug, ids: [], to: 'sponsor' }); ok(st === 400, 'nothing ticked: refused');
[st, j] = await call(portal, '/api/portal/followers/photos', 'POST', { slug: 'other-project', ids: [ids[2]], to: 'public' });
ok(!(await pub()).some(u => u.title === 'Lunch'), 'a photo cannot be shown under another project');
as(null); [st] = await call(portal, '/api/portal/followers/photos', 'POST', { slug, ids: [ids[2]], to: 'public' }); ok(st === 401 || st === 403, 'signed out: refused');
console.log(`sponsor photos: ${pass} checks passed`);
