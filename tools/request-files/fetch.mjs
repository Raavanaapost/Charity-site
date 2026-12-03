// Read-only helper for Claude: list requests, or download one request's evidence files.
// Usage: RK=<key> node tools/request-files/fetch.mjs list [--draft]
//        RK=<key> node tools/request-files/fetch.mjs get <S-ref> <folder> [--draft]
//        RK=<key> node tools/request-files/fetch.mjs sent <folder> [--since=YYYY-MM-DD] [--slug=<project>] [--draft]
//          = photos the schools sent through their private album link (children's drawings, teacher notes)
// The key comes from the Netlify env var CLAUDE_READER_KEY; see README.md. It is never stored here.
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const opt = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1] || "";
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const base = process.argv.includes("--draft") ? "https://draft--charity-projects-draft.netlify.app" : "https://raavanaa.org";
const key = process.env.RK || process.env.CLAUDE_READER_KEY;
if (!key) { console.error("Set RK to the CLAUDE_READER_KEY value first."); process.exit(1); }
const call = async (path) => {
  const r = await fetch(base + "/api/portal/" + path, { headers: { "X-Reader-Key": key } });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  return r;
};
if (args[0] === "sent" && args[1]) {
  const { materials } = await (await call("materials" + (opt("since") ? "?since=" + opt("since") : ""))).json();
  const list = materials.filter((m) => !opt("slug") || m.slug === opt("slug"));
  await mkdir(args[1], { recursive: true });
  await writeFile(join(args[1], "sent.json"), JSON.stringify(list, null, 2));
  for (const m of list) {
    const ext = (m.mime.split("/")[1] || "bin").replace("jpeg", "jpg").replace(/[^\w]/g, "");
    const name = `${m.slug}-${m.id}.${ext}`;
    const buf = Buffer.from(await (await call("materials/" + m.id)).arrayBuffer());
    await writeFile(join(args[1], name), buf);
    console.log(`${name}\t${String(m.at).slice(0, 16)}\t${m.source}\t${m.status}\t${m.caption || ""}`);
  }
  process.exit(0);
}
const { suggestions } = await (await call("suggestions")).json();
if (args[0] === "list") {
  for (const s of suggestions) console.log(`${s.id}\t${String(s.received).slice(0, 10)}\t${s.status}\t${s.title || s.category || ""}\t${s.files.length} file(s)`);
} else if (args[0] === "get" && args[1] && args[2]) {
  const s = suggestions.find((x) => x.id === args[1]);
  if (!s) { console.error("No request " + args[1]); process.exit(1); }
  await mkdir(args[2], { recursive: true });
  await writeFile(join(args[2], "request.json"), JSON.stringify(s, null, 2));
  for (const f of s.files) {
    const buf = Buffer.from(await (await call("files/" + f.id)).arrayBuffer());
    const name = `${f.id}-${f.name.replace(/[^\w.\-]+/g, "_")}`;
    await writeFile(join(args[2], name), buf);
    console.log(`${name}\t${f.type}\t${buf.length} bytes`);
  }
} else {
  console.error("Usage: list | get <S-ref> <folder> | sent <folder> [--since=] [--slug=]   (add --draft for the draft database)");
  process.exit(1);
}
