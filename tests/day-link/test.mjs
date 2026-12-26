// The organiser's phone link (/day/<token>) that gets forwarded on WhatsApp (SURESH 26 Dec 2026):
// a simple preview with no child's photo, many photos one after another, a ceiling against floods, and Stop works.
// Run: bash tests/unit/run.sh
import { PGlite } from '@electric-sql/pglite'; import fs from 'fs'; import assert from 'assert/strict';
process.env.PORTAL_ADMINS = 'team@raav.test'; globalThis.Netlify = { env: { get: (k) => process.env[k] } };
const pg = new PGlite();
const dir = new URL('../../netlify/database/migrations/', import.meta.url);
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) { try { await pg.exec(fs.readFileSync(new URL(f, dir), 'utf8')); } catch (e) { /* not needed here */ } }
globalThis.__db = { sql: async (s, ...v) => (await pg.query(s.reduce((a, x, i) => a + '$' + i + x), v)).rows };
const day = (await import('../../netlify/functions/day.mts')).default;
globalThis.__user = { email: 'organiser@raav.test', roles: [] };
const call = async (path, method = 'GET', body) => { const r = await day(new Request('https://x.org' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), { deploy: { context: 'test' } }); return [r.status, r.headers.get('content-type') || '', await r.text()]; };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const slug = 'maha-arivagam-joy-trip-2026', tok = 'b'.repeat(32);
await pg.query(`INSERT INTO day_links (token, slug, label) VALUES ($1, $2, 'Kanagasuntharam Piratheep')`, [tok, slug]);
const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]).toString('base64');

let [st, , html] = await call('/day/' + tok);
ok(st === 200 && /og:title" content="Add your trip photos"/.test(html), 'the link preview says "Add your trip photos"');
const img = (html.match(/og:image" content="([^"]+)"/) || [])[1] || '';
ok(/^https:\/\/raavanaa\.org\/img\/projects\/maha-arivagam\/day-link-preview\.jpg/.test(img), 'the preview picture is the trip drawing card');
ok(!/api\/day\/photo/.test(img), 'never a photo from the day in the preview');
ok(/type="file" accept="image\/\*,video\/\*" multiple/.test(html), 'the page lets them choose many photos and videos');
ok(/src="\/vendor\/tus\.min\.js"/.test(html), 'it loads the resumable sender');
const si = html.lastIndexOf('<script>'), js = html.slice(si + 8, html.indexOf('</script>', si));
let parses = true; try { new Function(js); } catch (e) { parses = false; }
ok(parses, 'the phone page script has no syntax error');

for (let i = 0; i < 5; i++) { [st] = await call('/api/day/' + tok, 'POST', { kind: 'live', title: 'At the beach', body: i ? '' : 'We reached the beach.', image: jpeg }); }
ok(st === 200, 'five photos one after another all go');
const rows = (await pg.query(`SELECT body, hidden, waiting FROM project_updates WHERE posted_by = $1`, ['day:' + tok])).rows;
ok(rows.length === 5 && rows.every(r => r.hidden && r.waiting), 'all five wait for the team');
ok(rows.filter(r => r.body).length === 1, 'the comment is saved once');

await pg.query(`INSERT INTO project_updates (slug, title, posted_by, kind, hidden, waiting) SELECT $1, 'old', $2, 'live', true, true FROM generate_series(1, 115)`, [slug, 'day:' + tok]);
[st, , html] = await call('/api/day/' + tok, 'POST', { kind: 'live', title: 'One too many', image: jpeg });
ok(st === 429 && /wait a little/.test(html), 'after 120 in an hour the link asks them to wait');
await pg.query(`UPDATE project_updates SET created_at = NOW() - INTERVAL '2 hours' WHERE posted_by = $1`, ['day:' + tok]);
[st] = await call('/api/day/' + tok, 'POST', { kind: 'live', title: 'Next hour', image: jpeg });
ok(st === 200, 'an hour later it takes photos again');

await pg.query(`UPDATE day_links SET stopped_at = NOW() WHERE token = $1`, [tok]);
[st, , html] = await call('/day/' + tok);
ok(/This link is not active/.test(html), 'a stopped link shows "not active"');
[st] = await call('/api/day/' + tok, 'POST', { kind: 'live', title: 'After stop', image: jpeg });
ok(st === 403, 'a stopped link takes nothing');
console.log(`day link: ${pass} checks passed`);
