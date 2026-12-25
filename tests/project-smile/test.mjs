// Project Smile (the sponsor's private page) against the real migrations on an in-memory Postgres:
// sign-in needed, kept by the first account, team preview never keeps it, gift amount shown, family links
// (sign-in, kept to one account, view only, sponsor or team can stop), two sponsors never see each other,
// the amount read even where only the basic gift columns exist (live), and a gift marked received in the portal makes its Project Smile link by itself.
// Run: bash tests/unit/run.sh
import { PGlite } from '@electric-sql/pglite'; import fs from 'fs'; import assert from 'assert/strict';
process.env.PORTAL_ADMINS = 'team@raav.test'; globalThis.Netlify = { env: { get: (k) => process.env[k] } };
const pg = new PGlite();
const dir = new URL('../../netlify/database/migrations/', import.meta.url);
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) { try { await pg.exec(fs.readFileSync(new URL(f, dir), 'utf8')); } catch (e) { /* a migration this test does not need */ } }
globalThis.__db = { sql: async (s, ...v) => (await pg.query(s.reduce((a, x, i) => a + '$' + i + x), v)).rows };
const ag = (await import('../../netlify/functions/agreements.mts')).default;
const portal = (await import('../../netlify/functions/portal-api.mts')).default;
const as = (email) => { globalThis.__user = email ? { email, roles: [] } : null; };
const call = async (h, path, method = 'GET', body) => { const r = await h(new Request('https://x.org' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), {}); return [r.status, await r.json().catch(() => ({}))]; };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const slug = 'maha-arivagam-joy-trip-2026';
await pg.query(`INSERT INTO give_requests (ref, name, contact, amount, project_slug, amount_value, status) VALUES ('G-1','Elankes','e@x','Rs 87,000',$1,0,'received'),('G-2','Other Giver','o@x','Rs 5,000',$1,5000,'received')`, [slug]);
await pg.query(`INSERT INTO project_sponsor_links (token, slug, give_ref, to_name, in_name) VALUES ('tokA',$1,'G-1','Elankes and Breyanka','Breyanka Elankes'),('tokB',$1,'G-2','Other Giver','')`, [slug]);
let st, j;
as(null); [st, j] = await call(ag, '/api/agree/sponsor/tokA'); ok(st === 401 && j.signin, 'signed out: asked to sign in');
as('team@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor/tokA'); ok(st === 200 && j.preview === true, 'team sees a preview');
as('elankes@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor/tokA'); ok(st === 200 && !j.preview && j.claimed, 'first real account keeps it');
ok(j.amount === 87000 && j.in_name === 'Breyanka Elankes', 'his gift amount and in-the-name');
ok(!JSON.stringify(j).includes('Other Giver') && !JSON.stringify(j).includes('5000'), 'never shows another sponsor');
as('stranger@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor/tokA'); ok(st === 403, 'a forwarded copy opens for nobody else');
[st, j] = await call(ag, '/api/agree/sponsor/tokA/shares', 'POST', { label: 'x' }); ok(st === 403, 'a stranger cannot make family links');
as('elankes@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor/tokA/shares', 'POST', { label: 'my sister Anu' }); ok(st === 200 && /f=/.test(j.url), 'sponsor makes a family link');
const ftok = j.token;
as(null); [st, j] = await call(ag, '/api/agree/sponsor-share/' + ftok); ok(st === 401, 'family link: sign in first');
as('anu@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor-share/' + ftok); ok(st === 200 && j.shared && j.can_share === false && j.amount === 87000, 'sister sees the page, view only');
as('cousin@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor-share/' + ftok); ok(st === 403, 'family link kept to the sister');
[st, j] = await call(ag, '/api/agree/sponsor-share/' + ftok + '/stop', 'POST'); ok(st === 403, 'others cannot stop it');
as('elankes@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor/tokA'); ok(j.together.length === 1 && j.together[0] === 'my sister Anu', 'viewing together shows the sister');
[st, j] = await call(ag, '/api/agree/sponsor/tokA/shares'); ok(j.shares.length === 1 && j.shares[0].opened, 'his list shows it opened');
[st, j] = await call(ag, '/api/agree/sponsor-share/' + ftok + '/stop', 'POST'); ok(st === 200, 'sponsor stops it');
as('anu@raav.test'); [st, j] = await call(ag, '/api/agree/sponsor-share/' + ftok); ok(st === 410, 'stopped link no longer opens');
as('team@raav.test'); [st, j] = await call(ag, '/api/agreements/smile-links'); ok(st === 200 && j.links.length === 2 && j.links.some(l => l.token === 'tokA' && l.signed_in), 'team list of Project Smile links');
as('elankes@raav.test'); [st, j] = await call(ag, '/api/agreements/smile-links'); ok(st === 401, 'list is team only');
// A new gift marked received in the portal makes its Project Smile link by itself (once).
await pg.query(`INSERT INTO give_requests (ref, name, contact, amount, project_slug, amount_value, status, tribute) VALUES ('G-3','New Giver','n@x','Rs 20,000',$1,20000,'replied','{"name":"Amma"}')`, [slug]);
as('team@raav.test'); [st, j] = await call(portal, '/api/portal/pledges/G-3', 'PATCH', { status: 'received' }); ok(st === 200, 'gift marked received');
let rows = (await pg.query(`SELECT * FROM project_sponsor_links WHERE give_ref = 'G-3'`)).rows; ok(rows.length === 1 && rows[0].to_name === 'New Giver' && rows[0].in_name === 'Amma' && rows[0].slug === slug, 'link made by itself');
[st, j] = await call(portal, '/api/portal/pledges/G-3', 'PATCH', { status: 'received' });
rows = (await pg.query(`SELECT * FROM project_sponsor_links WHERE give_ref = 'G-3'`)).rows; ok(rows.length === 1, 'not made twice');
// One tap, one save (SURESH 25 Dec 2026: Funds received ticked then unticked 4 seconds later from one phone)
as('team@raav.test'); [st, j] = await call(ag, '/api/agree/task', 'POST', { project: slug, key: 'funds', done: true, by: 'K. Piratheep' }); ok(st === 200 && j.ok, 'organiser side ticks Funds received');
const t1 = (await pg.query(`SELECT done_at FROM project_tasks WHERE slug = $1 AND task_key = 'funds'`, [slug])).rows[0].done_at;
[st, j] = await call(ag, '/api/agree/task', 'POST', { project: slug, key: 'funds', done: false, by: 'K. Piratheep' });
ok(j.kept && (await pg.query(`SELECT done FROM project_tasks WHERE slug = $1 AND task_key = 'funds'`, [slug])).rows[0].done === true, 'a quick second tap does not take the tick off');
[st, j] = await call(ag, '/api/agree/task', 'POST', { project: slug, key: 'funds', done: true, by: 'Someone else' });
let fr = (await pg.query(`SELECT done_by, done_at FROM project_tasks WHERE slug = $1 AND task_key = 'funds'`, [slug])).rows[0];
ok(+new Date(fr.done_at) === +new Date(t1), 'ticking again keeps when it was first ticked');
await pg.query(`UPDATE project_tasks SET done_at = NOW() - interval '1 minute' WHERE slug = $1 AND task_key = 'funds'`, [slug]);
[st, j] = await call(ag, '/api/agree/task', 'POST', { project: slug, key: 'funds', done: false, by: 'K. Piratheep' });
ok(!j.kept && (await pg.query(`SELECT done FROM project_tasks WHERE slug = $1 AND task_key = 'funds'`, [slug])).rows[0].done === false, 'a tick can still be taken off on purpose later');
fr = (await pg.query(`SELECT done_by FROM project_tasks WHERE slug = $1 AND task_key = 'funds'`, [slug])).rows[0];
ok(fr.done_by === 'Raavanaa team', 'a tick from a team account says Raavanaa team, not the organiser');
as(null); let cr = await ag(new Request('https://x.org/api/agree/crew/' + slug), {}); ok(/no-store/.test(cr.headers.get('cache-control') || ''), 'the day list is never cached, so a tick shows after a refresh');
console.log(`project smile: ${pass} checks passed`);
