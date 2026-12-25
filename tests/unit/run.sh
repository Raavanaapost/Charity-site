#!/usr/bin/env bash
# Runs every server-side test (tests/*/test.mjs) against an in-memory database, with small stand-ins for the Netlify
# and Supabase packages, in a scratch copy of the repository (the real node_modules is never touched).
# Usage: bash tests/unit/run.sh        exit 0 = all passed
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="${TMPDIR:-/tmp}/raav-unit-$$"
mkdir -p "$WORK"
( cd "$REPO" && tar --exclude=.git --exclude=node_modules --exclude=img --exclude=temp -cf - . ) | ( cd "$WORK" && tar -xf - )
cd "$WORK"
stub() { mkdir -p "node_modules/$1"; printf '{"name":"%s","type":"module","main":"index.js"}' "$1" > "node_modules/$1/package.json"; printf '%s\n' "$2" > "node_modules/$1/index.js"; }
stub "@netlify/database" 'export const getDatabase = () => globalThis.__db;'
stub "@netlify/identity" 'export const getUser = async () => globalThis.__user;'
stub "@netlify/functions" 'export {};'
stub "@netlify/blobs" 'const m = (globalThis.__blobs ||= new Map()); export const getStore = () => ({ get: async (k, o) => { const v = m.get(k); return v === undefined ? null : (o && o.type === "json" ? JSON.parse(v) : v); }, setJSON: async (k, v) => m.set(k, JSON.stringify(v)), set: async (k, v) => m.set(k, v), delete: async k => m.delete(k), list: async () => ({ blobs: [...m.keys()].map(key => ({ key })) }) });'
stub "nodemailer" 'export default { createTransport: () => ({ sendMail: async () => ({}) }) };'
stub "jpeg-js" 'export default { decode: () => ({ width: 0, height: 0, data: [] }), encode: () => ({ data: [] }) };'
stub "@supabase/ssr" 'export const createServerClient = () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }); export const parseCookieHeader = () => [];'
# pglite on its own (installing in the copy itself would pull the real packages over the stand-ins).
mkdir -p .pg && ( cd .pg && echo '{}' > package.json && npm install --no-audit --no-fund --silent @electric-sql/pglite@0.2 >/dev/null 2>&1 )
mkdir -p node_modules/@electric-sql && ln -s "$WORK/.pg/node_modules/@electric-sql/pglite" node_modules/@electric-sql/pglite
fail=0; n=0
for t in tests/*/test.mjs; do
  n=$((n+1))
  if out=$(node --experimental-strip-types --no-warnings "$t" 2>&1); then echo "  ok   $t — $(echo "$out" | tail -1)"; else echo "  FAIL $t"; echo "$out" | tail -8 | sed 's/^/       /'; fail=$((fail+1)); fi
done
rm -rf "$WORK"
echo "$((n-fail)) of $n server test files passed."
exit $fail
