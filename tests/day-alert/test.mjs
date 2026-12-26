// The team gets an email when the organiser does something on the day (SURESH 26 Dec 2026), on an in-memory Postgres.
// A photo: the email says it is waiting and links to its card, with no picture inside. Quick repeats are grouped (one
// email per 10 minutes, the rest sent by the 15-minute check). The draft never emails. A mail failure never stops a post.
// Run: bash tests/unit/run.sh
import { PGlite } from '@electric-sql/pglite'; import fs from 'fs'; import assert from 'assert/strict';
process.env.PORTAL_ADMINS = 'team@raav.test'; process.env.RESEND_API_KEY = 'test'; process.env.MAIL_TEAM = 'team@raav.test';
globalThis.Netlify = { env: { get: (k) => process.env[k] } };
const pg = new PGlite();
const dir = new URL('../../netlify/database/migrations/', import.meta.url);
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) { try { await pg.exec(fs.readFileSync(new URL(f, dir), 'utf8')); } catch (e) { /* not needed here */ } }
globalThis.__db = { sql: async (s, ...v) => (await pg.query(s.reduce((a, x, i) => a + '$' + i + x), v)).rows };
const sent = []; let mailDown = false;
globalThis.fetch = async (u, o) => { if (mailDown) throw new Error('mail down'); sent.push(JSON.parse(o.body)); return new Response('{}', { status: 200 }); };
const day = (await import('../../netlify/functions/day.mts')).default;
const agree = (await import('../../netlify/functions/agreements.mts')).default;
const check = (await import('../../netlify/functions/auto-check.mts')).default;
globalThis.__user = { email: 'team@raav.test', roles: [] };
const PROD = { deploy: { context: 'production' } };
const call = async (h, path, method = 'GET', body, ctx = PROD) => { const r = await h(new Request('https://x.org' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), ctx); return [r.status, await r.json().catch(() => ({}))]; };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const slug = 'maha-arivagam-joy-trip-2026', tok = 'b'.repeat(32);
await pg.query(`INSERT INTO day_links (token, slug, label) VALUES ($1, $2, 'Piratheep')`, [tok, slug]);
const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]).toString('base64');
let [st, j] = await call(day, '/api/day/' + tok, 'POST', { kind: 'live', title: 'At the beach', body: '', image: jpeg });
ok(st === 200 && j.ok, 'the photo is saved');
ok(sent.length === 1, 'one email to the team');
const m = sent[0], id = (await pg.query(`SELECT id FROM project_updates WHERE title = 'At the beach'`)).rows[0].id;
ok(m.to[0] === 'team@raav.test' && /photo waiting/i.test(m.subject), 'subject says a photo is waiting');
ok(m.text.includes(`/portal#/followers/${slug}/u${id}`) && /Piratheep/.test(m.text), 'links straight to its card, says who');
ok(!/base64|<img|\/api\/day\/photo/.test(m.html + m.text), 'no picture inside the email');
ok(/\d{1,2}:\d\d [ap]m/.test(m.text) && /Sri Lanka time/.test(m.text), 'Sri Lanka time');
[st, j] = await call(agree, '/api/agree/task', 'POST', { project: slug, key: 'stop-0', done: true, by: 'K. Piratheep' });
ok(st === 200 && j.ok, 'a We are here stop is saved');
ok(sent.length === 1, 'a quick repeat waits (no second email within 10 minutes)');
await check(new Request('https://x.org/'), PROD);
ok(sent.length === 1, 'the 15-minute check still waits for the 10 minutes');
globalThis.__blobs.set(`sent/${slug}`, JSON.stringify({ at: new Date(Date.now() - 11 * 60e3).toISOString() }));
await check(new Request('https://x.org/'), PROD);
ok(sent.length === 2 && /We are here: The bus leaves/.test(sent[1].text), 'then the check sends the stop');
globalThis.__blobs.set(`sent/${slug}`, JSON.stringify({ at: new Date(Date.now() - 11 * 60e3).toISOString() }));
mailDown = true;
[st, j] = await call(day, '/api/day/' + tok, 'POST', { kind: 'live', title: 'Lunch', body: '' });
ok(st === 200 && j.ok, 'mail down: the post is still saved');
mailDown = false;
globalThis.__blobs.clear(); const before = sent.length;
[st, j] = await call(day, '/api/day/' + tok, 'POST', { kind: 'live', title: 'Draft only', body: '' }, { deploy: { context: 'branch-deploy' } });
ok(st === 200 && sent.length === before, 'the draft never emails');
console.log(`day alert: ${pass} checks passed`);
