// Runs automatically when Netlify receives a form entry it has checked for spam.
// New comments are added to comments.json and shown on the site right away.
// Admins can hide one (switch off "Show on the site") or delete it in the admin page (Comments).
// Needs the COMMENTS_GITHUB_TOKEN environment variable in Netlify (a GitHub key with Contents: Read and write on this repository).
const REPO = "Raavanaapost/Charity-site";
const FILE = "comments.json";
const BRANCH = "main";

import { getDatabase } from "@netlify/database";
import { notify, teamAlert } from "../lib/notify.mts";

// Safety net for project requests (SURESH 30 Nov 2026: "make sure we don't miss anything").
// Every request is sent twice: to Netlify Forms (email alert) and to /api/suggest (portal list). If the portal save
// failed (server error, dropped phone connection), the Forms copy lands here: wait a little, and if the portal has no
// request with the same name and phone from the last 15 minutes, add it, marked so the team knows.
const clip = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => ALPHABET[b % ALPHABET.length]).join("");
async function requestNet(payload) {
  const d = payload.data || {};
  if (clip(d["bot-field"], 10)) return;
  const contact = clip(d.contact, 120), reach = clip(d.reach, 120) || clip(d.email, 120).toLowerCase(); // as /api/suggest saves it
  if (!contact && !reach) return;
  await new Promise((ok) => setTimeout(ok, 6000)); // let /api/suggest finish first
  const db = getDatabase();
  const [hit] = await db.sql`SELECT id FROM suggestions WHERE received_at > NOW() - INTERVAL '15 minutes'
    AND contact = ${contact} AND reach = ${reach} LIMIT 1`;
  if (hit) return;
  const ASK = "To ask on the call";
  const kind = clip(d.kind, 60);
  const city = clip(d.city === "Other" ? d.city_other : d.city, 60) || ASK;
  const village = clip(d.village, 80) || ASK;
  const description = String(d.description ?? "").trim().slice(0, 1000) || kind || "Sent without words. Call them back.";
  const title = clip(d.title, 120) || clip(`${kind || "Need"} in ${village !== ASK ? village : city !== ASK ? city : "a place to ask"}`, 120);
  const additional = `Saved by the safety net from the email copy (the website save failed). Netlify Forms #${payload.number || "?"}`;
  const [row] = await db.sql`
    INSERT INTO suggestions (ref, title, category, focus, description, city, village, location, children, contact, reach, trusted, additional, upload_nonce, no_evidence, endorse_token, member_email, request_type, incharge_name, incharge_phone, incharge_email)
    VALUES ('S-' || nextval('suggestion_ref_seq'), ${title}, ${"Other"}, ${kind ? [kind] : []}, ${description}, ${city}, ${village},
            ${[village, city].filter((x) => x && x !== ASK).join(", ")}, ${clip(d.children, 30) || ASK}, ${contact || "Name to ask"}, ${reach}, ${""},
            ${additional}, ${""}, ${true}, ${token()}, ${clip(d.email, 120).toLowerCase()}, ${"open"}, ${""}, ${""}, ${""})
    RETURNING id, ref`;
  await db.sql`INSERT INTO audit_log (actor, action, target) VALUES ('safety-net', 'suggestion.from_form_copy', ${row.ref})`;
  // The neat team alert and the "we received your request" reply, as /api/suggest would have sent (30 Nov 2026).
  await teamAlert(db, row.id, undefined, "saved by the safety net");
  await notify(db, row.id, "received");
  console.log("Request safety net added", row.ref);
}

// Modern (v2) function: only these get the Netlify Database connection automatically (the old Lambda style does not).
export default async (req) => {
  let payload;
  try { ({ payload } = await req.json()); } catch { return new Response("ok"); }
  if (payload && payload.form_name === "opportunity") {
    try { await requestNet(payload); } catch (e) { console.log("Request safety net failed:", e && e.message); }
    return new Response("ok");
  }
  if (!payload || payload.form_name !== "comments") return new Response("ok");

  const token = process.env.COMMENTS_GITHUB_TOKEN;
  if (!token) { console.log("COMMENTS_GITHUB_TOKEN is not set; comment kept only in Netlify Forms."); return new Response("ok"); }

  const d = payload.data || {};
  const comment = String(d.comment || "").trim().slice(0, 2000);
  const project = String(d.project || "").trim().slice(0, 120);
  const name = String(d.name || "").trim().slice(0, 80) || "Anonymous";
  if (!comment || !project) return new Response("ok");

  const entry = {
    id: String(payload.id || Date.now()),
    project, name, comment,
    date: String(payload.created_at || new Date().toISOString()).slice(0, 10),
    approved: true
  };

  const api = `https://api.github.com/repos/${REPO}/contents/${FILE}`;
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "raavanaa-comments" };

  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(`${api}?ref=${BRANCH}`, { headers });
    let sha, data = { comments: [] };
    if (r.ok) {
      const file = await r.json();
      sha = file.sha;
      try { data = JSON.parse(Buffer.from(file.content, "base64").toString("utf8")); } catch { }
      if (!Array.isArray(data.comments)) data.comments = [];
    } else if (r.status !== 404) {
      console.log("Could not read comments.json:", r.status); return new Response("ok");
    }
    if (data.comments.some(c => c.id === entry.id)) return new Response("ok");
    data.comments.push(entry);

    const put = await fetch(api, {
      method: "PUT", headers,
      body: JSON.stringify({
        message: `New comment on ${project}`,
        content: Buffer.from(JSON.stringify(data, null, 2) + "\n").toString("base64"),
        branch: BRANCH, ...(sha ? { sha } : {})
      })
    });
    if (put.ok) return new Response("ok");
    if (put.status !== 409 && put.status !== 422) { console.log("Could not save comment:", put.status, await put.text()); return new Response("ok"); }
  }
  return new Response("ok");
};
