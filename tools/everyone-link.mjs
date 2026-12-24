// Makes a sponsor's personal link for the people page /everyone (SURESH 24 Dec 2026).
// Their private words are locked with a key that lives only in their link; the locked text goes into
// projects.json  "everyone": { "sponsors": { "<id>": "<locked text>" } }  of that project.
//   node tools/everyone-link.mjs <slug> <id> '{"dear":"Name and Name","gift":87000,"note":"...","thanks":{"words":"...","image":"/img/..."}}' [key]
// Give the same key again (last argument) to change the words without changing the link.
import { webcrypto as c } from "node:crypto";
import fs from "node:fs";
const [slug, id, json, oldKey] = process.argv.slice(2);
if (!slug || !id || !json) { console.error("usage: node tools/everyone-link.mjs <slug> <id> '<json>' [key]"); process.exit(1); }
JSON.parse(json);
const u = (b) => Buffer.from(b).toString("base64url");
const key = oldKey || u(c.getRandomValues(new Uint8Array(16)));
const k = await c.subtle.importKey("raw", await c.subtle.digest("SHA-256", new TextEncoder().encode(key)), "AES-GCM", false, ["encrypt"]);
const iv = c.getRandomValues(new Uint8Array(12));
const ct = new Uint8Array(await c.subtle.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(json)));
const box = u(Buffer.concat([iv, ct]));
const file = new URL("../projects.json", import.meta.url);
const d = JSON.parse(fs.readFileSync(file, "utf8"));
const p = d.projects.find((x) => x.slug === slug);
if (!p) { console.error("No project " + slug); process.exit(1); }
console.log("Locked text for projects.json everyone.sponsors[\"" + id + "\"]:\n" + box);
console.log("\nLink: /everyone?p=" + slug + "&s=" + id + "." + key);
