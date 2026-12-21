import { PGlite } from '@electric-sql/pglite'; import fs from 'fs'; import assert from 'assert/strict';
const pg = new PGlite();
await pg.exec(`CREATE TABLE portal_access (email text, name text, role text); INSERT INTO portal_access VALUES ('helper@x.org','Helper','team');`);
await pg.exec(fs.readFileSync(new URL('../../netlify/database/migrations/20261221160000_campaign_kits.sql', import.meta.url), 'utf8'));
globalThis.__db = { sql: async (s, ...v) => (await pg.query(s.reduce((a, x, i) => a + '$' + i + x), v)).rows };
globalThis.Netlify = { env: { get: k => k === 'PORTAL_ADMINS' ? 'boss@x.org' : '' } };
// The public site, as share-progress reads it: one live project with a Rs 150,000 goal and Rs 50,000 given.
const SITE = { projects: [{ slug: 'prefect-uniforms', title: 'Prefect uniforms', verified: true, currency: 'Rs', goal: 150000, funders: [{ name: 'A friend', amount: 50000 }] }] };
globalThis.fetch = async u => { const p = new URL(u).pathname; return new Response(JSON.stringify(p === '/projects.json' ? SITE : p === '/api/projects' ? { projects: [] } : {}), { status: 200 }); };
const h = (await import('../../netlify/functions/studio.mts')).default;
const call = async (body) => { const r = await h(new Request('https://x.org/api/studio', body ? { method: 'POST', body: JSON.stringify(body) } : {})); return [r.status, await r.json()]; };
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; };
let st, j;
// sign-in
globalThis.__user = null; [st] = await call(); ok(st === 401, 'needs sign-in');
globalThis.__user = { email: 'stranger@x.org', roles: [] }; [st] = await call(); ok(st === 401, 'stranger refused');
// a helper (team) writes a kit
globalThis.__user = { email: 'helper@x.org', roles: [] };
[st, j] = await call({ action: 'save', slug: 'prefect-uniforms', stage: 'initiated', en: '' }); ok(st === 400, 'needs English');
[st, j] = await call({ action: 'save', slug: 'BAD SLUG', stage: 'initiated', en: 'x' }); ok(st === 400, 'bad slug');
[st, j] = await call({ action: 'save', slug: 'prefect-uniforms', stage: 'initiated', en: 'New uniforms for prefects. Rs 150,000 needed, Rs 120,000 still to go. Call 077 123 4567 <b>now</b>', ta: 'தமிழ்', checks: { children: true, numbers: true, donors: true } });
ok(st === 200 && j.kits.length === 1 && j.kits[0].version === 1 && !/[<>]/.test(j.kits[0].en), 'made, html stripped');
let k = j.kits[0];
[st, j] = await call({ action: 'approve', id: k.id, version: k.version }); ok(st === 403, 'team cannot approve');
// admin approves
globalThis.__user = { email: 'boss@x.org', roles: [] };
[st, j] = await call({ action: 'approve', id: k.id, version: k.version }); ok(st === 400 && /Tamil speaker/.test(j.error), 'Tamil reader needed');
[st, j] = await call({ action: 'save', id: k.id, version: k.version, slug: 'prefect-uniforms', stage: 'initiated', en: k.en, ta: k.ta, checks: k.checks, ta_checked_by: 'Kamala' }); k = j.kits[0]; ok(k.version === 2, 'saved v2');
[st, j] = await call({ action: 'approve', id: k.id, version: 1 }); ok(st === 409 && j.kits, 'stale approve refused');
[st, j] = await call({ action: 'approve', id: k.id, version: k.version }); ok(st === 400 && /phone number/.test(j.error) && /120,000/.test(j.error) && !/150,000/.test(j.error), 'phone + wrong amount refused: ' + j.error);
[st, j] = await call({ action: 'save', id: k.id, version: k.version, slug: 'prefect-uniforms', stage: 'initiated', en: 'New uniforms for prefects. Rs 150,000 needed, Rs 50,000 given, Rs 100,000 to go... wait: Rs 100,000 to go', ta: 'தமிழ் ரூ. 150,000', checks: { children: true, numbers: false, donors: true }, ta_checked_by: 'Kamala' }); k = j.kits[0];
[st, j] = await call({ action: 'approve', id: k.id, version: k.version }); ok(st === 400 && /safety/.test(j.error), 'ticks needed');
[st, j] = await call({ action: 'save', id: k.id, version: k.version, slug: 'prefect-uniforms', stage: 'initiated', en: 'New uniforms for prefects. Rs 150,000 needed, Rs 50,000 given.', ta: 'தமிழ் ரூ. 150,000', checks: { children: true, numbers: true, donors: true }, ta_checked_by: 'Kamala' }); k = j.kits[0];
[st, j] = await call({ action: 'approve', id: k.id, version: k.version }); ok(st === 200 && j.kits[0].status === 'approved' && j.kits[0].approved_by, 'approved');
k = j.kits[0];
// changing words after approval sends it back to draft
[st, j] = await call({ action: 'save', id: k.id, version: k.version, slug: 'prefect-uniforms', stage: 'initiated', en: k.en + ' Thank you.', ta: k.ta, checks: k.checks, ta_checked_by: 'Kamala' }); ok(j.kits[0].status === 'draft' && !j.kits[0].approved_by, 'edit un-approves');
k = j.kits[0];
[st, j] = await call({ action: 'shared', id: k.id, version: k.version, channel: 'facebook', url: 'https://facebook.com/p/1' }); ok(st === 400 && /Approve/.test(j.error), 'cannot post a draft');
[st, j] = await call({ action: 'approve', id: k.id, version: k.version }); k = j.kits[0];
[st, j] = await call({ action: 'shared', id: k.id, version: k.version, channel: 'facebook', url: 'javascript:alert(1)' }); ok(st === 400, 'needs https link');
[st, j] = await call({ action: 'shared', id: k.id, version: k.version, channel: 'facebook', url: 'https://www.facebook.com/raavanaa/posts/123', post_id: '123' }); ok(st === 200 && j.kits[0].status === 'shared' && j.kits[0].shared.length === 1, 'posted');
k = j.kits[0];
[st, j] = await call({ action: 'shared', id: k.id, version: k.version, channel: 'facebook', url: 'https://www.facebook.com/raavanaa/posts/124' }); ok(st === 400 && /twice/.test(j.error), 'no double post');
[st, j] = await call({ action: 'shared', id: k.id, version: k.version, channel: 'whatsapp' }); ok(st === 200 && j.kits[0].shared.length === 2, 'whatsapp noted');
k = j.kits[0];
[st, j] = await call({ action: 'save', id: k.id, version: k.version, slug: 'prefect-uniforms', stage: 'initiated', en: 'changed', ta: '', checks: k.checks }); ok(st === 400 && /posted/.test(j.error), 'posted words frozen');
[st, j] = await call({ action: 'reopen', id: k.id, version: k.version }); ok(st === 400, 'posted cannot reopen');
// a project that is not public cannot be approved
[st, j] = await call({ action: 'save', slug: 'secret-project', stage: 'initiated', en: 'Hello', checks: { children: true, numbers: true, donors: true } }); k = j.kits.find(x => x.slug === 'secret-project');
[st, j] = await call({ action: 'approve', id: k.id, version: k.version }); ok(st === 400 && /not on the public site/.test(j.error), 'hidden project refused');
[st, j] = await call(); ok(j.log.length >= 10 && j.log.some(l => l.action === 'posted on facebook'), 'log ' + j.log.length);
[st, j] = await call({ action: 'nope', id: k.id, version: k.version }); ok(st === 400, 'unknown action');
console.log(`campaign kit: ${pass} checks passed`);
