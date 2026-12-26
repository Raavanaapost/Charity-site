// Photos shown by the team reach the sponsor and email followers (SURESH 26 Dec 2026), with per-project switches, on an
// in-memory Postgres with a fake mail service. Nothing goes to anyone while "Tell the sponsor and followers" is off.
// Run: bash tests/unit/run.sh
import { PGlite } from '@electric-sql/pglite'; import fs from 'fs'; import assert from 'assert/strict';
process.env.PORTAL_ADMINS = 'team@raav.test'; process.env.RESEND_API_KEY = 'test'; process.env.MAIL_TEAM = 'team@raav.test';
globalThis.Netlify = { env: { get: (k) => process.env[k] } };
const pg = new PGlite();
const dir = new URL('../../netlify/database/migrations/', import.meta.url);
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) { try { await pg.exec(fs.readFileSync(new URL(f, dir), 'utf8')); } catch (e) { /* not needed here */ } }
globalThis.__db = { sql: async (s, ...v) => (await pg.query(s.reduce((a, x, i) => a + '$' + i + x), v)).rows };
const sent = []; globalThis.fetch = async (u, o) => { sent.push(JSON.parse(o.body)); return new Response('{}', { status: 200 }); };
const day = (await import('../../netlify/functions/day.mts')).default;
const portal = (await import('../../netlify/functions/portal-api.mts')).default;
const check = (await import('../../netlify/functions/auto-check.mts')).default;
const PROD = { deploy: { context: 'production' } };
const as = (email) => { globalThis.__user = email ? { email, roles: [] } : null; };
const call = async (h, path, method = 'GET', body, ctx = PROD) => { const r = await h(new Request('https://x.org' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), ctx); return [r.status, await r.json().catch(() => ({}))]; };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const slug = 'maha-arivagam-joy-trip-2026', tok = 'c'.repeat(32);
await pg.query(`INSERT INTO day_links (token, slug, label) VALUES ($1, $2, 'Piratheep')`, [tok, slug]);
await pg.query(`INSERT INTO project_follows (slug, name, contact, kind, contact_key, token) VALUES ($1, 'Mail Friend', 'friend@raav.test', 'email', 'friend@raav.test', 'stoptok1'), ($1, 'Phone Friend', '+94770000000', 'whatsapp', '94770000000', 'stoptok2')`, [slug]);
await pg.query(`INSERT INTO project_sponsor_links (slug, give_ref, to_name, in_name, token, claimed_email) VALUES ($1, 'G-1', 'Sponsor Family', 'A Name', 'sptok123', 'sponsor@raav.test')`, [slug]).catch(async () => {
  await pg.query(`INSERT INTO project_sponsor_links (slug, give_ref, to_name, token, claimed_email) VALUES ($1, 'G-1', 'Sponsor Family', 'sptok123', 'sponsor@raav.test')`, [slug]); });
const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]).toString('base64');
const post = async (title) => { as('organiser@raav.test'); await call(day, '/api/day/' + tok, 'POST', { kind: 'live', title, body: '', image: jpeg }); return (await pg.query(`SELECT id FROM project_updates WHERE title = $1`, [title])).rows[0].id; };
const show = async (id) => { as('team@raav.test'); return call(portal, '/api/portal/updates/' + id, 'PATCH', { hidden: false }); };
const to = (addr) => sent.filter(m => m.to[0] === addr);
// 1. Off by default.
let id1 = await post('At the beach'); sent.length = 0;
let [st, j] = await show(id1);
ok(st === 200 && j.switches !== undefined, 'the team shows the photo; the portal gets the switches');
ok(sent.length === 0, 'switch off by default: nobody is emailed');
// 2. Turn on, show the next photo.
as('team@raav.test');
[st, j] = await call(portal, '/api/portal/followers/switches', 'POST', { slug, tell_people: true });
ok(st === 200 && j.switches[slug].tell_people === true && j.switches[slug].alert_me === true, 'the team turns on "Tell the sponsor and followers"');
let id2 = await post('Games on the dunes'); sent.length = 0;
await show(id2);
const sp = to('sponsor@raav.test'), fr = to('friend@raav.test');
ok(sp.length === 1 && sp[0].text.includes(`/people-b?p=${slug}&s=sptok123`), 'the sponsor gets their own Project Smile link');
ok(fr.length === 1 && fr[0].text.includes(`/projects/${slug}#live`) && fr[0].text.includes('/stop/stoptok1'), 'the email follower gets the project page and their stop link');
ok(!/Sponsor Family|sptok123|Rs /.test(fr[0].text + fr[0].html), 'no sponsor name, link or amount in the follower email');
ok(sent.every(m => m.to.length === 1), 'one person per email');
ok(!sent.some(m => m.to[0].includes('9477')) && sent.length === 2, 'nothing to the WhatsApp follower, nothing else sent');
ok(!/base64|<img|\/api\/day\/photo/.test(sent.map(m => m.html + m.text).join('')), 'no photo inside the emails');
ok(/Games on the dunes/.test(fr[0].text) && !/At the beach/.test(fr[0].text), 'only the newly shown photo');
const fid = (await pg.query(`SELECT id FROM project_follows WHERE token = 'stoptok1'`)).rows[0].id;
ok((await pg.query(`SELECT 1 FROM update_sends WHERE update_id = $1 AND follow_id = $2`, [id2, fid])).rows.length === 1, 'the email follower is ticked as sent in the portal');
// 3. Grouping.
let id3 = await post('Lunch'), id4 = await post('Swim'); sent.length = 0;
await show(id3); await show(id4);
ok(sent.length === 0, 'more photos within 10 minutes wait');
globalThis.__blobs.set(`pn-sent/${slug}`, JSON.stringify({ at: new Date(Date.now() - 11 * 60e3).toISOString() }));
await check(new Request('https://x.org/'), PROD);
ok(to('friend@raav.test').length === 1 && /2 new photos/.test(to('friend@raav.test')[0].subject), 'then one email with both photos');
// 4. Email me switch.
as('team@raav.test'); await call(portal, '/api/portal/followers/switches', 'POST', { slug, alert_me: false });
for (const k of [...globalThis.__blobs.keys()]) if (/^(sent|pending)\//.test(k)) globalThis.__blobs.delete(k);
sent.length = 0; await post('Home safe');
ok(!to('team@raav.test').length, '"Email me" off: no team email');
// 5. Draft.
await call(portal, '/api/portal/followers/switches', 'POST', { slug, alert_me: true });
for (const k of [...globalThis.__blobs.keys()]) if (/^(sent|pending|pn-sent|pn-queue)\//.test(k)) globalThis.__blobs.delete(k);
sent.length = 0; const id5 = await post('Draft photo'); as('team@raav.test');
await call(portal, '/api/portal/updates/' + id5, 'PATCH', { hidden: false }, { deploy: { context: 'branch-deploy' } });
ok(sent.length === 0 || sent.every(m => m.to[0] === 'team@raav.test'), 'the draft never emails the sponsor or followers');
console.log(`photo notice: ${pass} checks passed`);
