// Likes (netlify/functions/likes.mts) against the real migration on an in-memory Postgres: one heart per device,
// a like stays after a "refresh" (a new GET), a second like from the same device does not count twice, unlike works,
// another device's like is counted but not "mine", bad slugs and bad device ids are refused.
// Run: bash tests/unit/run.sh
import { PGlite } from '@electric-sql/pglite'; import fs from 'fs'; import assert from 'assert/strict';
const pg = new PGlite();
const dir = new URL('../../netlify/database/migrations/', import.meta.url);
const file = fs.readdirSync(dir).filter(f => /project_likes\.sql$/.test(f)).sort().pop();
await pg.exec(fs.readFileSync(new URL(file, dir), 'utf8'));
globalThis.__db = { sql: async (s, ...v) => (await pg.query(s.reduce((a, x, i) => a + '$' + i + x), v)).rows };
const h = (await import('../../netlify/functions/likes.mts')).default;
const get = async (slug, d) => { const r = await h(new Request(`https://x.org/api/likes/${slug}${d ? '?d=' + d : ''}`)); return [r.status, await r.json()]; };
const post = async (slug, body) => { const r = await h(new Request(`https://x.org/api/likes/${slug}`, { method: 'POST', body: JSON.stringify(body) })); return [r.status, await r.json()]; };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
const A = 'aaaaaaaaaaaa1111', B = 'bbbbbbbbbbbb2222';
let st, j;
[st, j] = await get('kandy-trip', A); ok(st === 200 && j.count === 0 && j.mine === false, 'starts at 0');
[st, j] = await post('kandy-trip', { d: A, on: true }); ok(j.count === 1 && j.mine, 'like');
[st, j] = await get('kandy-trip', A); ok(j.count === 1 && j.mine, 'still liked after refresh');
[st, j] = await get('kandy-trip', A.toUpperCase()); ok(j.mine, 'same device in capitals is the same device');
[st, j] = await post('kandy-trip', { d: A, on: true }); ok(j.count === 1, 'liking twice counts once');
[st, j] = await post('kandy-trip', { d: B, on: true }); ok(j.count === 2 && j.mine, 'second device');
[st, j] = await get('kandy-trip', A); ok(j.count === 2 && j.mine, 'first device still mine');
[st, j] = await get('kandy-trip'); ok(j.count === 2 && !j.mine, 'no device = count only');
[st, j] = await get('other-project', A); ok(j.count === 0 && !j.mine, 'other project untouched');
[st, j] = await post('kandy-trip', { d: A, on: false }); ok(j.count === 1 && !j.mine, 'unlike');
[st, j] = await get('kandy-trip', A); ok(j.count === 1 && !j.mine, 'unlike stays after refresh');
[st, j] = await post('kandy-trip', { d: 'short', on: true }); ok(st === 400, 'bad device id refused');
[st, j] = await post('kandy-trip', { d: "x'; DROP TABLE project_likes;--aaaaaaaa", on: true }); ok(st === 400, 'odd device id refused');
[st, j] = await get('BAD SLUG!', A); ok(st === 404, 'bad project name refused');
[st, j] = await get('kandy-trip', B); ok(j.count === 1 && j.mine, 'table still fine');
const r = await h(new Request('https://x.org/api/likes/kandy-trip', { method: 'POST', body: 'not json' })); ok(r.status === 400, 'unreadable body refused');
console.log(`likes: ${pass} checks passed`);
