// Make (or change) a sponsor's personal link for the people page /people-a (SURESH 24 Dec 2026).
//   node tools/people-a-link.mjs <slug> <id> '<json>' [key]
// <json> holds the private words, e.g. {"to":"Elankes and Breyanka","gift":87000,"in_name":"","note":"","thanks":""}.
// They are locked with AES-GCM and saved in projects.json under the project's people_a.private[<id>].
// Only the key printed in the link opens them. Pass the same key again to keep the same link.
import { readFileSync, writeFileSync } from "node:fs";
import { webcrypto as crypto } from "node:crypto";

const [slug, id, words, keyIn] = process.argv.slice(2);
if (!slug || !/^[a-z0-9-]+$/.test(id || "") || !words) { console.error("Use: node tools/people-a-link.mjs <slug> <id> '<json>' [key]"); process.exit(1); }
const data = JSON.parse(words);
const b64u = (u8) => Buffer.from(u8).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s) => new Uint8Array(Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64"));

const raw = keyIn ? fromB64u(keyIn) : crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
const iv = crypto.getRandomValues(new Uint8Array(12));
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(data))));
const box = b64u(new Uint8Array([...iv, ...ct]));

const file = new URL("../projects.json", import.meta.url);
const all = JSON.parse(readFileSync(file, "utf8"));
const p = (all.projects || []).find((x) => x.slug === slug);
if (!p) { console.error("No project " + slug); process.exit(1); }
p.people_a = p.people_a || {};
p.people_a.private = { ...(p.people_a.private || {}), [id]: box };
writeFileSync(file, JSON.stringify(all, null, 1) + "\n");
console.log(`https://raavanaa.org/people-a?p=${slug}&for=${id}.${b64u(raw)}`);
