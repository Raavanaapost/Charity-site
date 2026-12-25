// The picture shown when a project page is shared (WhatsApp, Facebook, X...), made fresh with the project's own
// funding %: the same ring as the "Activating" box on the page (SURESH, 25 Nov 2026: "when I share that 30% completed
// ... tag the % section as the preview of the sharing link so people can see it right away").
//   /api/share-card/<slug>.jpg?v=<pct>   1200x630 JPEG
// The ?v= is only there so the address changes when the % changes (apps keep a picture per address); the % drawn is
// always worked out here from the live data. No children's photos: the right side is the project's drawing.
import type { Config, Context } from "@netlify/functions";
import { Resvg } from "@resvg/resvg-js";
import jpeg from "jpeg-js";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { allProgress, money, showsProgress, showsImpact, madePossibleBy, smilesLine, happeningWhen, type Progress } from "../lib/share-progress.mts";
import * as A from "../lib/card-assets.mts";
import { roundup, type Roundup } from "../lib/roundup.mts";
import { groupSummary, projectLine, badgeWord, projectOwner, type GroupSummary } from "../lib/group-summary.mts";

// resvg reads fonts from files only, so they are written to /tmp once per warm function.
const FONT_DIR = "/tmp/raav-card-fonts";
function fontFiles() {
  const files = { "cinzel700.ttf": A.cinzel700, "inter500.ttf": A.inter500, "inter600.ttf": A.inter600, "inter800.ttf": A.inter800, "greatvibes.ttf": A.greatVibes };
  mkdirSync(FONT_DIR, { recursive: true });
  return Object.entries(files).map(([name, b64]) => { const f = `${FONT_DIR}/${name}`; if (!existsSync(f)) writeFileSync(f, Buffer.from(b64, "base64")); return f; });
}

const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

// Word wrap by a rough width per letter (good enough for a fixed card); the last line gets "…" if it runs over.
function wrap(text: string, perLine: number, maxLines: number) {
  const words = text.split(/\s+/).filter(Boolean), lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > perLine && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { const keep = lines.slice(0, maxLines); keep[maxLines - 1] = keep[maxLines - 1].replace(/[\s,.:;]*\S*$/, "") + "…"; return keep; }
  return lines;
}

// The drawing for the right side: the one share.json names for the project, else its own drawing, else the hills.
async function artData(origin: string, pr: Progress) {
  let art = "";
  try { const s = await (await fetch(new URL("/share.json", origin))).json(); art = (s.projects && s.projects[pr.slug] && s.projects[pr.slug].art) || ""; } catch (_) { /* fall back below */ }
  const ok = (a: string) => /\.(svg|jpe?g|png)(\?|$)/i.test(a);
  if (!ok(art)) art = ok(pr.cover) && pr.cover.startsWith("/") ? pr.cover : "/img/project-hills.svg";
  try {
    const r = await fetch(new URL(art, origin));
    if (r.ok) {
      const type = /\.svg/i.test(art) ? "image/svg+xml" : /\.png/i.test(art) ? "image/png" : "image/jpeg";
      return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
    }
  } catch (_) { /* no drawing: the cream panel still reads well */ }
  return "";
}

// Activated (fully funded, the day is coming): the picture shows that it is happening, not the money (SURESH 26 Nov
// 2026: "happenings now as highlight ... Simple but dont need to focus the 100% circle").
function happeningSVG(pr: Progress, art: string) {
  // v4 (SURESH 26 Nov 2026: back to the cream card, no green; title and heading toward the centre; make "Happening
  // today" stand out): the words sit centred in the cream part, the day is white on a warm red-to-amber ribbon.
  const w = happeningWhen(pr.day), title = wrap(pr.title, 36, 2), cx = 418;
  const top = w.top.toUpperCase(), big = w.big.toUpperCase();
  const fsTop = Math.min(54, Math.floor(680 / (top.length * 0.8))), fsBig = Math.min(118, Math.floor(600 / (big.length * 0.8)));
  const bw = Math.min(740, Math.round(big.length * fsBig * 0.8 + 90)), bh = Math.round(fsBig * 1.18);
  const yTop = 162 + fsTop, yBox = yTop + 22, yBig = yBox + Math.round(bh / 2 + fsBig * 0.36);
  const yTitle = yBox + bh + 46;
  // SURESH 27 Nov 2026: the place and the date under the title, as in the first glance.
  const dateTxt = pr.day ? new Date(pr.day + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "";
  const facts = [w.big === "today" || w.top === "It happened on" ? dateTxt : "", (pr.place || "").length <= 34 ? pr.place : (pr.place || "").split(",")[0]].filter(Boolean).join("  \u00b7  ");
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset="1" stop-color="#fbf6ea" stop-opacity="0"/></linearGradient>
    <linearGradient id="rib" x1="0" x2="1"><stop offset="0" stop-color="#b8321a"/><stop offset="1" stop-color="#e0780f"/></linearGradient>
    <clipPath id="right"><rect x="836" y="0" width="364" height="630"/></clipPath>
    <filter id="sh" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#7a2a0a" flood-opacity=".28"/></filter>
  </defs>
  <rect width="1200" height="630" fill="#fbf6ea"/>
  ${art ? `<image x="836" y="0" width="364" height="630" preserveAspectRatio="xMidYMid slice" clip-path="url(#right)" xlink:href="${art}" href="${art}"/>` : ""}
  <rect x="836" y="0" width="90" height="630" fill="url(#fade)"/>
  <image x="${cx - 105}" y="26" width="210" height="70" href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"/>
  <rect x="${cx - 80}" y="110" width="160" height="34" rx="17" fill="#eaa21c"/>
  <circle cx="${cx - 58}" cy="127" r="5.5" fill="#fff"/>
  <text x="${cx + 8}" y="133.5" text-anchor="middle" font-family="Inter" font-weight="800" font-size="16" letter-spacing="2" fill="#fff">ACTIVATED</text>
  <text x="${cx}" y="${yTop}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${fsTop}" fill="#4a2a06">${esc(top)}</text>
  <rect x="${cx - bw / 2}" y="${yBox}" width="${bw}" height="${bh}" rx="${Math.round(bh / 2)}" fill="url(#rib)" filter="url(#sh)"/>
  <text x="${cx}" y="${yBig}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${fsBig}" fill="#fff">${esc(big)}</text>
  ${title.map((l, i) => `<text x="${cx}" y="${yTitle + i * 38}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="31" fill="#3a2410">${esc(l)}</text>`).join("")}
  ${facts ? `<text x="${cx}" y="${yTitle + (title.length - 1) * 38 + 44}" text-anchor="middle" font-family="Inter" font-weight="600" font-size="21" fill="#8a3a14">${esc(facts)}</text>` : ""}
  <g transform="translate(${cx - 310} 538)">
    <rect width="280" height="58" rx="29" fill="url(#rib)"/>
    <text x="32" y="37" font-family="Inter" font-weight="800" font-size="22" fill="#fff">Follow the day</text>
    <circle cx="244" cy="29" r="18" fill="#fff"/><path d="M237 20.5l11 8.5-11 8.5" fill="none" stroke="#c8381e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <g transform="translate(${cx - 10} 538)">
    <rect width="320" height="58" rx="29" fill="#fff" stroke="#e0780f" stroke-width="2.5"/>
    <path d="M38 22c-3.6-4.6-11-3-11 3 0 5 6.5 9 11 13 4.5-4 11-8 11-13 0-6-7.4-7.6-11-3z" fill="#c8381e"/>
    <text x="62" y="37" font-family="Inter" font-weight="800" font-size="20" fill="#4a2a06">Thanks for the moment</text>
  </g>
</svg>`;
}

function impactSVG(pr: Progress, art: string) {
  // Impact (SURESH 27 Nov 2026: "what is the highlight to outstand for impact, may be smile, moment created"; no date):
  // the same cream card as Activated, "52 SMILES MADE" in white on a gold ribbon, the givers by name, a picture from the day.
  const title = wrap(pr.title, 36, 2), cx = 418, top = "MOMENT CREATED", big = smilesLine(pr).toUpperCase();
  const who = madePossibleBy(pr), by = who ? wrap(`Made possible by ${who}`, 58, 2) : [];
  const fsTop = 46, fsBig = Math.min(104, Math.floor(690 / (big.length * 0.7)));
  const bw = Math.min(780, Math.round(big.length * fsBig * 0.7 + 90)), bh = Math.round(fsBig * 1.25);
  const yTop = 156 + fsTop, yBox = yTop + 22, yBig = yBox + Math.round(bh / 2 + fsBig * 0.36);
  const yTitle = yBox + bh + 50, yBy = yTitle + (title.length - 1) * 36 + 44;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset="1" stop-color="#fbf6ea" stop-opacity="0"/></linearGradient>
    <linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#9c6604"/><stop offset="1" stop-color="#e0a21c"/></linearGradient>
    <clipPath id="right"><rect x="836" y="0" width="364" height="630"/></clipPath>
    <filter id="sh" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#6b4a06" flood-opacity=".28"/></filter>
  </defs>
  <rect width="1200" height="630" fill="#fbf6ea"/>
  ${art ? `<image x="836" y="0" width="364" height="630" preserveAspectRatio="xMidYMid slice" clip-path="url(#right)" xlink:href="${art}" href="${art}"/>` : ""}
  <rect x="836" y="0" width="60" height="630" fill="url(#fade)"/>
  <image x="${cx - 105}" y="22" width="210" height="70" href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"/>
  <rect x="${cx - 62}" y="104" width="124" height="34" rx="17" fill="#c8381e"/>
  <circle cx="${cx - 40}" cy="121" r="5.5" fill="#fff"/>
  <text x="${cx + 8}" y="127.5" text-anchor="middle" font-family="Inter" font-weight="800" font-size="16" letter-spacing="2" fill="#fff">IMPACT</text>
  <text x="${cx}" y="${yTop}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${fsTop}" fill="#4a2a06">${top}</text>
  <rect x="${cx - bw / 2}" y="${yBox}" width="${bw}" height="${bh}" rx="${Math.round(bh / 2)}" fill="url(#gold)" filter="url(#sh)"/>
  <text x="${cx}" y="${yBig}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${fsBig}" fill="#fff">${esc(big)}</text>
  ${title.map((l, i) => `<text x="${cx}" y="${yTitle + i * 36}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="29" fill="#3a2410">${esc(l)}</text>`).join("")}
  ${by.map((l, i) => `<text x="${cx}" y="${yBy + i * 28}" text-anchor="middle" font-family="Inter" font-weight="600" font-size="21" fill="#8a5a04">${esc(l)}</text>`).join("")}
  <g transform="translate(${cx - 300} 548)">
    <rect width="270" height="56" rx="28" fill="url(#gold)"/>
    <text x="32" y="36" font-family="Inter" font-weight="800" font-size="22" fill="#fff">See the day</text>
    <circle cx="234" cy="28" r="17" fill="#fff"/><path d="M227.5 20l10.5 8-10.5 8" fill="none" stroke="#9c6604" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <g transform="translate(${cx - 10} 548)">
    <rect width="310" height="56" rx="28" fill="#fff" stroke="#e0a21c" stroke-width="2.5"/>
    <path d="M38 21c-3.6-4.6-11-3-11 3 0 5 6.5 9 11 13 4.5-4 11-8 11-13 0-6-7.4-7.6-11-3z" fill="#c8381e"/>
    <text x="60" y="36" font-family="Inter" font-weight="800" font-size="20" fill="#4a2a06">Thanks for the moment</text>
  </g>
</svg>`;
}

function initiatedSVG(pr: Progress, art: string, owner = "") {
  // Initiated, in the same family as Activated and Impact (SURESH 27 Nov 2026: "make this into a nice design"): cream
  // card, words centred, the % funded in white on a green ribbon (Initiated green), the drawing in a strip on the right.
  const title = wrap(pr.title, 36, 2), cx = 418, top = "LET'S MAKE IT HAPPEN", big = `${pr.pct}% FUNDED`;
  const left = Math.max(0, pr.goal - pr.raised), place = (pr.place || "").length <= 30 ? pr.place : (pr.place || "").split(",")[0];
  const facts = [`${money(pr, left)} still to go`, place].filter(Boolean).join("  \u00b7  ");
  const fsTop = 44, fsBig = Math.min(104, Math.floor(690 / (big.length * 0.7)));
  const bw = Math.min(780, Math.round(big.length * fsBig * 0.7 + 90)), bh = Math.round(fsBig * 1.2);
  const yTop = 156 + fsTop, yBox = yTop + 22, yBig = yBox + Math.round(bh / 2 + fsBig * 0.36);
  const yTitle = yBox + bh + 48, yF = yTitle + (title.length - 1) * 36 + 42;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset="1" stop-color="#fbf6ea" stop-opacity="0"/></linearGradient>
    <linearGradient id="grn" x1="0" x2="1"><stop offset="0" stop-color="#17603a"/><stop offset="1" stop-color="#2f9a5c"/></linearGradient>
    <clipPath id="right"><rect x="836" y="0" width="364" height="630"/></clipPath>
    <filter id="sh" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#123f28" flood-opacity=".26"/></filter>
  </defs>
  <rect width="1200" height="630" fill="#fbf6ea"/>
  ${art ? `<image x="836" y="0" width="364" height="630" preserveAspectRatio="xMidYMid slice" clip-path="url(#right)" xlink:href="${art}" href="${art}"/>` : ""}
  <rect x="836" y="0" width="90" height="630" fill="url(#fade)"/>
  <image x="${cx - 105}" y="22" width="210" height="70" href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"/>
  <rect x="${cx - 76}" y="104" width="152" height="34" rx="17" fill="#1f7a47"/>
  <circle cx="${cx - 54}" cy="121" r="5.5" fill="#fff"/>
  <text x="${cx + 8}" y="127.5" text-anchor="middle" font-family="Inter" font-weight="800" font-size="16" letter-spacing="2" fill="#fff">INITIATED</text>
  <text x="${cx}" y="${yTop}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${fsTop}" fill="#4a2a06">${esc(top)}</text>
  <rect x="${cx - bw / 2}" y="${yBox}" width="${bw}" height="${bh}" rx="${Math.round(bh / 2)}" fill="url(#grn)" filter="url(#sh)"/>
  <text x="${cx}" y="${yBig}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${fsBig}" fill="#fff">${esc(big)}</text>
  ${title.map((l, i) => `<text x="${cx}" y="${yTitle + i * 36}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="29" fill="#3a2410">${esc(l)}</text>`).join("")}
  <text x="${cx}" y="${yF}" text-anchor="middle" font-family="Inter" font-weight="600" font-size="21" fill="#1f7a47">${esc(facts)}</text>
  ${owner ? `<text x="${cx}" y="${yF + 28}" text-anchor="middle" font-family="Inter" font-weight="600" font-size="16" letter-spacing="1.5" fill="#6f6a5e">RUN BY ${esc(wrap(owner.toUpperCase(), 40, 1)[0])}</text>` : ""}
  <g transform="translate(${cx - 300} 548)">
    <rect width="250" height="56" rx="28" fill="url(#grn)"/>
    <text x="32" y="36" font-family="Inter" font-weight="800" font-size="22" fill="#fff">Be the smile</text>
    <circle cx="214" cy="28" r="17" fill="#fff"/><path d="M207.5 20l10.5 8-10.5 8" fill="none" stroke="#17603a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <g transform="translate(${cx - 30} 548)">
    <rect width="330" height="56" rx="28" fill="#fff" stroke="#2f9a5c" stroke-width="2.5"/>
    <path d="M38 21c-3.6-4.6-11-3-11 3 0 5 6.5 9 11 13 4.5-4 11-8 11-13 0-6-7.4-7.6-11-3z" fill="#c8381e"/>
    <text x="60" y="36" font-family="Inter" font-weight="800" font-size="19" fill="#4a2a06">Every rupee shown openly</text>
  </g>
</svg>`;
}

function cardSVG(pr: Progress, art: string, owner = "") {
  const full = pr.stage === 2 || pr.pct >= 100, pct = full ? 100 : pr.pct, left = Math.max(0, pr.goal - pr.raised);
  if (pr.stage === 2) return happeningSVG(pr, art);
  if (pr.stage === 3) return impactSVG(pr, art);
  if (pr.stage === 1 && pr.pct < 100) return initiatedSVG(pr, art, owner);
  const title = wrap(pr.title, 27, 2);
  const kicker = full ? "ACTIVATED" : "ACTIVATING", kc = full ? "#b97a06" : "#1f7a47";
  const who = pr.kids ? `Help ${pr.kids} children laugh.` : "Help these children laugh.";
  const head = full ? ["Fully funded.", "The day is being planned."] : [who, "Let's take this to 100%."];
  const C = 2 * Math.PI * 112, dash = (C * Math.max(pct, 2)) / 100;
  // The ring sits in the middle of the card, half on the drawing, so it is still seen when an app crops the
  // picture to a square (WhatsApp does for small previews).
  const titleY = 212, textY = title.length > 1 ? 340 : 300;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset="1" stop-color="#fbf6ea" stop-opacity="0"/></linearGradient>
    <clipPath id="right"><rect x="640" y="0" width="560" height="630"/></clipPath>
    <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="8" stdDeviation="14" flood-color="#1f4d3a" flood-opacity=".22"/></filter>
  </defs>
  <rect width="1200" height="630" fill="#fbf6ea"/>
  ${art ? `<image x="640" y="0" width="560" height="630" preserveAspectRatio="xMidYMid slice" clip-path="url(#right)" xlink:href="${art}" href="${art}"/>` : ""}
  <rect x="640" y="0" width="160" height="630" fill="url(#fade)"/>
  <image x="52" y="34" width="232" height="77" href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"/>
  <rect x="56" y="128" width="84" height="5" rx="2.5" fill="#c9a24a"/>
  <text x="56" y="170" font-family="Inter" font-weight="600" font-size="17" letter-spacing="2.5" fill="${kc}">${kicker}${owner ? `<tspan fill="#6f6a5e"> · RUN BY ${esc(wrap(owner.toUpperCase(), 30, 1)[0])}</tspan>` : ""}</text>
  ${title.map((l, i) => `<text x="56" y="${titleY + i * 40}" font-family="Cinzel" font-weight="700" font-size="32" fill="#1f4d3a">${esc(l)}</text>`).join("")}
  <g transform="translate(56 ${textY})">
    <text y="0" font-family="Inter" font-weight="800" font-size="27" fill="#1c2a22">${esc(head[0])}</text>
    <text y="36" font-family="Inter" font-weight="800" font-size="27" fill="#d9661a">${esc(head[1])}</text>
    <text y="92" font-family="Inter" font-weight="500" font-size="22" fill="#2d5c48">${esc(money(pr, pr.raised))} of ${esc(money(pr, pr.goal))}</text>
    <text y="126" font-family="Inter" font-weight="600" font-size="22" fill="#1f7a47">${full ? "Every part is covered" : esc(money(pr, left)) + " still to go"}</text>
  </g>
  <g transform="translate(660 ${title.length > 1 ? 400 : 380})">
    <circle r="158" fill="#fbf6ea" filter="url(#sh)"/>
    <circle r="112" fill="none" stroke="#f6e7c4" stroke-width="30"/>
    <circle r="112" fill="none" stroke="#eaa21c" stroke-width="30" stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90)"/>
    <text y="18" text-anchor="middle" font-family="Inter" font-weight="800" font-size="${pct === 100 ? 58 : 66}" fill="#1c2a22">${pct}%</text>
    <text y="54" text-anchor="middle" font-family="Inter" font-weight="600" font-size="18" letter-spacing="2" fill="#6f6a5e">FUNDED</text>
  </g>
  <text x="56" y="592" font-family="Inter" font-weight="600" font-size="20" fill="#1f4d3a">raavanaa.org</text>
  <text x="56" y="560" font-family="Inter" font-weight="600" font-size="15" letter-spacing="2.2" fill="#b0812a">EVERY RUPEE SHOWN OPENLY</text>
</svg>`;
}

// The picture for Home, Projects, About and other general pages (SURESH 26 Nov 2026: a shared raavanaa.org link
// showed only the plain logo; "something like heading or the % circle and logo ... to catch the eyes").
// Logo, the heading, and the three stage circles from Home with how many projects are in each today.
export type SiteCounts = { n1: number; n2: number; n3: number };
function siteSVG(c: SiteCounts, art: string, stages: string[]) {
  const ST = [["INITIATED", "#1f7a47", c.n1], ["ACTIVATED", "#b97a06", c.n2], ["IMPACT", "#c8381e", c.n3]] as const;
  const ring = ["#1f7a47", "#eaa21c", "#c8381e"];
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset="1" stop-color="#fbf6ea" stop-opacity="0"/></linearGradient>
    <clipPath id="right"><rect x="700" y="0" width="500" height="630"/></clipPath>
    ${[0, 1, 2].map((k) => `<clipPath id="c${k}"><circle cx="${130 + k * 190}" cy="420" r="66"/></clipPath>`).join("")}
    <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#1f4d3a" flood-opacity=".2"/></filter>
  </defs>
  <rect width="1200" height="630" fill="#fbf6ea"/>
  ${art ? `<image x="700" y="0" width="500" height="630" preserveAspectRatio="xMidYMid slice" clip-path="url(#right)" xlink:href="${art}" href="${art}"/>` : ""}
  <rect x="700" y="0" width="170" height="630" fill="url(#fade)"/>
  <image x="52" y="30" width="300" height="99" href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"/>
  <rect x="56" y="146" width="84" height="5" rx="2.5" fill="#c9a24a"/>
  <text x="56" y="205" font-family="Cinzel" font-weight="700" font-size="40" fill="#1f4d3a">Make a moment happen</text>
  <text x="56" y="253" font-family="Cinzel" font-weight="700" font-size="40" fill="#d9661a">for children in Sri Lanka</text>
  ${ST.map(([label, col, n], k) => { const cx = 130 + k * 190; return `
  <circle cx="${cx}" cy="420" r="74" fill="#fff" filter="url(#sh)"/>
  ${stages[k] ? `<image x="${cx - 66}" y="354" width="132" height="132" clip-path="url(#c${k})" xlink:href="${stages[k]}" href="${stages[k]}"/>` : ""}
  <circle cx="${cx}" cy="420" r="70" fill="none" stroke="${ring[k]}" stroke-width="7"/>
  <circle cx="${cx + 52}" cy="368" r="26" fill="${ring[k]}" stroke="#fff" stroke-width="4"/>
  <text x="${cx + 52}" y="378" text-anchor="middle" font-family="Inter" font-weight="800" font-size="27" fill="#fff">${n}</text>
  <text x="${cx}" y="530" text-anchor="middle" font-family="Inter" font-weight="800" font-size="19" letter-spacing="1.6" fill="${col}">${label}</text>`; }).join("")}
  <text x="56" y="596" font-family="Inter" font-weight="600" font-size="20" fill="#1f4d3a">raavanaa.org</text>
  <text x="${56 + 150}" y="596" font-family="Inter" font-weight="600" font-size="15" letter-spacing="2.2" fill="#b0812a">EVERY RUPEE SHOWN OPENLY</text>
</svg>`;
}

function toJpeg(svg: string, width = 1200) {
  const r = new Resvg(svg, { font: { fontFiles: fontFiles(), loadSystemFonts: false, defaultFontFamily: "Inter" }, fitTo: { mode: "width", value: width } }).render();
  return Buffer.from(jpeg.encode({ data: r.pixels, width: r.width, height: r.height }, 86).data);
}
// BIG POSTER (SURESH 19 Dec 2026: "half of the poster saying a very attractive thing ... covers a good portion of the
// screen"). A WhatsApp link preview can only be a wide strip, so the big version is a tall picture (1080x1350, the
// size that fills most of a phone screen) that goes into WhatsApp as a photo with the link under it. Phones get it
// from the project's WhatsApp button. /api/share-card/<slug>.jpg?poster=1  (every stage, with or without a budget)
// "25 to 50" says children on the page; the poster says it in words.
const KIDS_ONLY = /^[\d\s,.+–-]*(to|and)?[\d\s,.+–-]*$/i;
const firstBit = (s: string, max: number) => { const a = String(s || "").split(/[,(;]/)[0].trim(); return a.length <= max && !/confirm|\btb[cd]\b|not set/i.test(a) ? a : ""; };
function posterSVG(pr: Progress, art: string) {
  const W = 1080, H = 1350, PH = 690, x = 64;
  const stage = pr.stage, full = stage === 2 || pr.pct >= 100;
  const col = stage === 3 ? "#9c6604" : stage === 2 ? "#b8321a" : "#0f5132";
  const accent = stage === 3 ? "#d08a00" : "#e5851a";
  const w2 = stage === 2 ? happeningWhen(pr.day) : null;
  const tag = (stage === 3 ? "MOMENT CREATED" : stage === 2 ? `${w2!.top} ${w2!.big}` : firstBit(pr.when, 26) ? `LET'S MAKE IT HAPPEN \u00b7 ${firstBit(pr.when, 26)}` : "LET'S MAKE IT HAPPEN").toUpperCase();
  const tagW = Math.round(tag.length * 17.2 + 56);
  // The title, as big as it fits in three lines.
  const t = pr.title.length;
  const fs = t <= 34 ? 84 : t <= 52 ? 72 : t <= 72 ? 62 : 54, per = Math.floor(952 / (fs * 0.56));
  const title = wrap(pr.title, per, 3), lh = Math.round(fs * 1.08);
  let y = PH + 50 + fs * 0.82;
  const out: string[] = [];
  title.forEach((l, i) => out.push(`<text x="${x}" y="${Math.round(y + i * lh)}" font-family="Inter" font-weight="800" font-size="${fs}" letter-spacing="-1" fill="${col}">${esc(l)}</text>`));
  y += (title.length - 1) * lh + 62;
  // Who it is for (in the warm colour), then the place.
  const reach = stage === 3 ? smilesLine(pr) : pr.reach ? (KIDS_ONLY.test(pr.reach) ? `${pr.reach} children` : pr.reach) : "";
  wrap(reach, 40, 2).forEach((l, i) => out.push(`<text x="${x}" y="${Math.round(y + i * 44)}" font-family="Inter" font-weight="800" font-size="38" fill="${accent}">${esc(l)}</text>`));
  if (reach) y += (wrap(reach, 40, 2).length - 1) * 44 + 50;
  const place = (pr.place || "").length <= 46 ? pr.place : (pr.place || "").split(",")[0];
  if (place) { out.push(`<text x="${x}" y="${Math.round(y)}" font-family="Inter" font-weight="600" font-size="32" fill="#4d5a53">${esc(place)}</text>`); y += 46; }
  // Money, while it is being raised: a bar with the % and what is still to go.
  if (stage === 1 && pr.goal > 0) {
    const bw = W - 2 * x, fill = Math.max(18, Math.round(bw * Math.min(100, pr.pct) / 100)), by = Math.min(y + 8, 1150);
    out.push(`<rect x="${x}" y="${by}" width="${bw}" height="22" rx="11" fill="#e6dccb"/><rect x="${x}" y="${by}" width="${fill}" height="22" rx="11" fill="#2f9a5c"/>`);
    out.push(`<text x="${x}" y="${by + 62}" font-family="Inter" font-weight="800" font-size="30" fill="#17603a">${full ? "Fully funded" : `${pr.pct}% funded`}<tspan font-weight="600" fill="#4d5a53">${full ? "" : `\u00a0\u00a0\u00b7\u00a0\u00a0${esc(money(pr, Math.max(0, pr.goal - pr.raised)))} still to go`}</tspan></text>`);
    y = by + 72;
  }
  // Sit the words in the middle of the space between the picture and the button.
  const used = y - (PH + 50), room = H - 150 - 40 - (PH + 50), shift = Math.max(0, Math.round((room - used) / 2) - 10);
  const cta = stage === 3 ? "See the day" : stage === 2 ? "Follow the day" : "Help make it happen";
  const cw = Math.round(cta.length * 21.5 + 120);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <clipPath id="pic"><rect x="0" y="0" width="${W}" height="${PH}"/></clipPath>
    <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fdf6ea" stop-opacity="0"/><stop offset="1" stop-color="#fdf6ea"/></linearGradient>
    <filter id="sh" x="-10%" y="-40%" width="120%" height="180%"><feDropShadow dx="0" dy="5" stdDeviation="7" flood-color="#000" flood-opacity=".22"/></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="#fdf6ea"/>
  ${art ? `<image x="0" y="0" width="${W}" height="${PH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#pic)" xlink:href="${art}" href="${art}"/>` : `<rect width="${W}" height="${PH}" fill="#e2efe6"/>`}
  <rect x="0" y="${PH - 40}" width="${W}" height="40" fill="url(#fade)"/>
  <rect x="36" y="36" width="${tagW}" height="58" rx="29" fill="#c8381e" filter="url(#sh)"/>
  <text x="${36 + tagW / 2}" y="75" text-anchor="middle" font-family="Inter" font-weight="800" font-size="27" letter-spacing="1" fill="#fff">${esc(tag)}</text>
  <g transform="translate(0 ${shift})">${out.join("\n  ")}</g>
  <g transform="translate(${x} ${H - 150})">
    <rect width="${cw}" height="96" rx="20" fill="${col}"/>
    <text x="40" y="61" font-family="Inter" font-weight="800" font-size="38" fill="#fff">${esc(cta)}</text>
    <path d="M${cw - 58} 34l16 14-16 14" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <image x="${W - 64 - 270}" y="${H - 147}" width="270" height="90" href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"/>
</svg>`;
}
export const renderPoster = (pr: Progress, art: string) => toJpeg(posterSVG(pr, art), 1080);

// A project still being worked out, with no budget yet (SURESH 19 Dec 2026): the link preview was the general Raavanaa
// picture. Now it is the project's own picture on the left and a bold headline with "Help make it happen".
function introSVG(pr: Progress, art: string) {
  const t = pr.title.length, fs = t <= 26 ? 62 : t <= 44 ? 54 : 48, per = Math.floor(550 / (fs * 0.47));
  const title = wrap(pr.title, per, 3), lh = Math.round(fs * 1.1), x = 606;
  const tag = (firstBit(pr.when, 20) ? `NEW \u00b7 ${firstBit(pr.when, 20)}` : "NEW PROJECT").toUpperCase(), tagW = Math.round(tag.length * 14 + 44);
  const yT = 150 + fs * 0.8, yAfter = yT + (title.length - 1) * lh;
  const reach = pr.reach ? wrap(KIDS_ONLY.test(pr.reach) ? `${pr.reach} children` : pr.reach, 34, 2) : [];
  const place = (pr.place || "").length <= 34 ? pr.place : (pr.place || "").split(",")[0];
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <defs><clipPath id="left"><rect x="0" y="0" width="560" height="630"/></clipPath></defs>
  <rect width="1200" height="630" fill="#fdf6ea"/>
  ${art ? `<image x="0" y="0" width="560" height="630" preserveAspectRatio="xMidYMid slice" clip-path="url(#left)" xlink:href="${art}" href="${art}"/>` : `<rect width="560" height="630" fill="#e2efe6"/>`}
  <rect x="${x}" y="48" width="${tagW}" height="46" rx="23" fill="#c8381e"/>
  <text x="${x + tagW / 2}" y="79" text-anchor="middle" font-family="Inter" font-weight="800" font-size="22" letter-spacing="1" fill="#fff">${esc(tag)}</text>
  ${title.map((l, i) => `<text x="${x}" y="${Math.round(yT + i * lh)}" font-family="Inter" font-weight="800" font-size="${fs}" letter-spacing="-.5" fill="#0f5132">${esc(l)}</text>`).join("")}
  ${reach.map((l, i) => `<text x="${x}" y="${Math.round(yAfter + 54 + i * 34)}" font-family="Inter" font-weight="800" font-size="28" fill="#e5851a">${esc(l)}</text>`).join("")}
  ${place ? `<text x="${x}" y="${Math.round(yAfter + 54 + reach.length * 34 + (reach.length ? 6 : 0))}" font-family="Inter" font-weight="600" font-size="25" fill="#4d5a53">${esc(place)}</text>` : ""}
  <g transform="translate(${x} 506)">
    <rect width="372" height="74" rx="16" fill="#0f5132"/>
    <text x="30" y="47" font-family="Inter" font-weight="800" font-size="29" fill="#fff">Help make it happen</text>
    <path d="M336 26l12 11-12 11" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <image x="${1200 - 36 - 165}" y="40" width="165" height="55" href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"/>
</svg>`;
}
export const renderIntro = (pr: Progress, art: string) => toJpeg(introSVG(pr, art));

// 100% FUNDED (SURESH 23 Dec 2026: "where is 100% funded ... send to the team that it is 100% funded with the preview").
// The usual Activated card says "Happening soon"; this one celebrates the money being all in, for a "we did it" share.
// Two looks: ?funded=1 (the cream card family, green ribbon) and ?funded=2 (bold green panel with a big tick).
export const FUNDED_CLOSE = "Enjoy the day. Waiting for the impact.";
export const FUNDED_NOTE = "Thanks to a sponsor's generosity, what would have been just another day becomes a special one, a memory to last a lifetime.";
// Stand-out badges for the 100% cards (SURESH 24 Dec 2026: "under a highlighted icon ... so it stands out"): a filled
// pill with a white icon (tick = fully funded, spark = activated) and the word in white. k scales it; x is its centre or start.
function badge100(x: number, cy: number, word: string, col: string, icon: "tick" | "spark", k = 1, anchor: "middle" | "start" | "end" = "middle", soft = false) {
  const h = 64 * k, fs = 28 * k, w = Math.round(word.length * fs * 0.7 + h + 30 * k), bx = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x, r = h / 2 - 9 * k;
  const ic = icon === "tick"
    ? `<path d="M${-r * 0.5} 0 l${r * 0.35} ${r * 0.38} l${r * 0.68} ${-r * 0.75}" fill="none" stroke="${col}" stroke-width="${5 * k}" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="M0 ${-r * 0.72} L${r * 0.2} ${-r * 0.2} L${r * 0.72} 0 L${r * 0.2} ${r * 0.2} L0 ${r * 0.72} L${-r * 0.2} ${r * 0.2} L${-r * 0.72} 0 L${-r * 0.2} ${-r * 0.2}Z" fill="${col}"/>`;
  // soft (SURESH 24 Dec 2026: ACTIVATED "a little bit, not that highlighted"): cream pill, coloured outline and word.
  if (soft) return `<g><rect x="${bx}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="#fff8ec" stroke="${col}" stroke-width="${3 * k}"/>
    <g transform="translate(${bx + h / 2} ${cy})"><circle r="${r}" fill="${col}"/>${ic.replace(`fill="${col}"`, 'fill="#fff"')}</g>
    <text x="${bx + h + 6 * k}" y="${cy + fs * 0.36}" font-family="Inter" font-weight="800" font-size="${fs}" letter-spacing="${1.5 * k}" fill="${col}">${word}</text></g>`;
  return `<g><rect x="${bx}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${col}" filter="url(#sh)"/>
    <g transform="translate(${bx + h / 2} ${cy})"><circle r="${r}" fill="#fff"/>${ic}</g>
    <text x="${bx + h + 6 * k}" y="${cy + fs * 0.36}" font-family="Inter" font-weight="800" font-size="${fs}" letter-spacing="${1.5 * k}" fill="#fff">${word}</text></g>`;
}

// THE 100% POSTER (SURESH 24 Dec 2026; the tall picture a phone sends with the link, the standard for every fully funded
// project). His reference: cream paper in a gold frame with palm leaves and hibiscus (frame-100.jpg, drawn once by Gemini,
// empty in the middle), the place at the top, the project's drawing, a hand-written blue "Thank you!" over the 100% ring,
// "for your generosity" curving under it, a heart in hands with "Your kindness. Their happiness.", a gold ACTIVATED pill,
// a big red hand-written "Let the smile begin.", the title and raavanaa.org.
function poster100SVG(pr: Progress, art: string, frame: string) {
  const W = 1080, H = 1350, cx = 540, ry = 742, R = 86, C = 2 * Math.PI * R;
  const placeT = ((pr.place || "").length <= 40 ? pr.place || "" : (pr.place || "").split(",").slice(0, 2).join(",")).toUpperCase();
  const pw = placeT.length * 20 + 40;
  const t = pr.title.toUpperCase(), title = wrap(t, 22, 3), tfs = 31;
  const ty = 1094 - (title.length - 1) * 19;
  const line = (y: number, w: number) => `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="3" rx="1.5" fill="#d9a62e"/>`;
  const star = (x: number, y: number, r: number) => `<path transform="translate(${x} ${y})" d="M0 ${-r} L${r * .25} ${-r * .25} L${r} 0 L${r * .25} ${r * .25} L0 ${r} L${-r * .25} ${r * .25} L${-r} 0 L${-r * .25} ${-r * .25}Z" fill="#e8a31e"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8b42a"/><stop offset="1" stop-color="#e2711b"/></linearGradient>
    <linearGradient id="fadeB" x1="0" y1="0" x2="0" y2="1"><stop offset=".78" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="fadeS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".06" stop-color="#fff"/><stop offset=".94" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="pm"><rect x="78" y="104" width="924" height="560" fill="url(#fadeB)"/></mask>
    <mask id="pm2"><rect x="78" y="104" width="924" height="560" fill="url(#fadeS)"/></mask>
    <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#6b4a12" flood-opacity=".22"/></filter>
    <path id="arc" d="M${cx - 146} ${ry + 80} Q ${cx} ${ry + 182} ${cx + 146} ${ry + 80}"/>
  </defs>
  <rect width="${W}" height="${H}" fill="#fbf4e2"/>
  ${frame ? `<image width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" xlink:href="${frame}" href="${frame}"/>` : `<rect x="22" y="22" width="${W - 44}" height="${H - 44}" rx="34" fill="none" stroke="#d9a62e" stroke-width="5"/>`}
  ${art ? `<g mask="url(#pm2)"><image x="78" y="104" width="924" height="560" preserveAspectRatio="xMidYMid slice" mask="url(#pm)" xlink:href="${art}" href="${art}"/></g>` : ""}
  ${placeT ? `<g><rect x="${cx - pw / 2 - 34}" y="30" width="${pw + 68}" height="58" rx="29" fill="#fbf4e2"/>
    <path transform="translate(${cx - pw / 2 - 8} 41) scale(1.05)" d="M11 0C4.9 0 0 4.9 0 11c0 8.2 11 21 11 21s11-12.8 11-21C22 4.9 17.1 0 11 0zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" fill="#d9541a"/>
    <text x="${cx + 16}" y="71" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="32" fill="#1f4d3a">${esc(placeT)}</text></g>` : ""}
  <g transform="translate(${cx} ${ry})">
    <circle r="${R + 34}" fill="#fffaf0" filter="url(#sh)"/>
    <circle r="${R}" fill="none" stroke="url(#rg)" stroke-width="30" stroke-dasharray="${C.toFixed(1)} ${C.toFixed(1)}"/>
    <text y="6" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="56" fill="#1f4d3a">100%</text>
    <text y="44" text-anchor="middle" font-family="Inter" font-weight="800" font-size="24" letter-spacing="1" fill="#1d4f8f">FUNDED</text>
  </g>
  <text font-family="Inter" font-weight="800" font-size="22" letter-spacing="2.5" fill="#1d3f8f"><textPath href="#arc" xlink:href="#arc" startOffset="50%" text-anchor="middle">FOR YOUR GENEROSITY.</textPath></text>
  <g transform="translate(${cx} ${ry - 108}) rotate(-7)">
    <text text-anchor="middle" font-family="Great Vibes" font-size="108" fill="#fffaf0" stroke="#fffaf0" stroke-width="14" stroke-linejoin="round">Thank you!</text>
    <text text-anchor="middle" font-family="Great Vibes" font-size="108" fill="#1d3f8f">Thank you!</text>
  </g>
  ${star(cx - 250, ry - 150, 13)}${star(cx + 250, ry - 190, 14)}${star(cx + 205, ry - 100, 9)}
  <g transform="translate(212 ${ry - 18})">
    ${[-60, -30, 0, 30, 60].map(a => `<rect x="-2.5" y="-74" width="5" height="16" rx="2.5" fill="#e8a31e" transform="rotate(${a})"/>`).join("")}
    <path d="M0 26 C -34 2, -38 -26, -18 -34 C -8 -38, 0 -30, 0 -22 C 0 -30, 8 -38, 18 -34 C 38 -26, 34 2, 0 26Z" fill="#e0502a"/>
    <path d="M-62 8 C -54 34, -30 50, -4 46 L -4 38 C -24 38, -40 26, -46 6Z" fill="#e8a31e"/>
    <path d="M62 8 C 54 34, 30 50, 4 46 L 4 38 C 24 38, 40 26, 46 6Z" fill="#e8a31e"/>
    <path d="M-70 36 C -96 28, -110 10, -112 -6 C -92 -2, -78 14, -70 36Z M70 36 C 96 28, 110 10, 112 -6 C 92 -2, 78 14, 70 36Z" fill="#5f9a3a"/>
    <g transform="skewX(-8)" text-anchor="middle" font-family="Inter" font-weight="800" font-size="27" fill="#1f4d3a"><text y="96">Your kindness.</text><text y="130">Their happiness.</text></g>
  </g>
  <g transform="translate(852 ${ry})">
    <rect x="-140" y="-34" width="280" height="68" rx="34" fill="#fffaf0" stroke="#d9a62e" stroke-width="4"/>
    <circle cx="-100" r="21" fill="#d9a62e"/>${star(-100, 0, 12).replace('fill="#e8a31e"', 'fill="#fffaf0"')}
    <text x="20" y="10" text-anchor="middle" font-family="Inter" font-weight="800" font-size="28" letter-spacing="1.5" fill="#c08a1e">ACTIVATED</text>
  </g>
  ${line(884, 360)}
  <text x="${cx}" y="975" text-anchor="middle" font-family="Great Vibes" font-size="100" fill="#c8381e">Let the smile begin.</text>
  ${line(1008, 360)}
  ${title.map((l, i) => `<text x="${cx}" y="${ty + i * 42}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${tfs}" fill="#1f4d3a">${esc(l)}</text>`).join("")}
  ${line(ty + (title.length - 1) * 42 + 30, 360)}
  <text x="${cx}" y="1262" text-anchor="middle" font-family="Inter" font-weight="800" font-size="36" fill="#1f4d3a">raavanaa.org</text>
</svg>`;
}
function fundedSVG(pr: Progress, art: string, look: number, note = FUNDED_NOTE, close = FUNDED_CLOSE, frame = "") {
  const who = madePossibleBy(pr), w = happeningWhen(pr.day);
  const when = pr.day ? (w.big === "today" ? "Happening today" : w.top === "It happened on" ? "" : `Happening ${w.top.replace(/^Happening\s*/, "")} ${w.big}`.replace(/\s+/g, " ").trim()) : "";
  const place = (pr.place || "").length <= 34 ? pr.place : (pr.place || "").split(",")[0];
  // No day in the money record yet: the page's own date words ("Saturday 26 December 2026"), unless still to be set.
  const when2 = when || (pr.when && !/confirm|\btb[cd]\b|not set/i.test(pr.when) && pr.when.length <= 34 ? `Happening ${pr.when.replace(/\s*\d{4}$/, "")}` : "");
  const facts = [when2, place].filter(Boolean).join("  \u00b7  ");
  const logo = `href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"`;
  if (look === 3) return poster100SVG(pr, art, frame);
  if (look === 2) {
    // Look 2 v5 (SURESH 23 Dec 2026 23:21Z: "I don't need any text ... just the title, a little bit large to stand out,
    // and raavanaa.org, with a very neat frame"): the drawing half, the 100% circle on the seam, a big title, raavanaa.org.
    const H = 630, mid = 315, C = 2 * Math.PI * 104, X = 690;
    const t = pr.title.length, fs = t <= 30 ? 50 : t <= 48 ? 44 : 38, title = wrap(pr.title, Math.floor(470 / (fs * 0.62)), 4), lh = Math.round(fs * 1.22);
    const yT = Math.round(mid - ((title.length - 1) * lh) / 2 + fs * 0.35) - 10;
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="${H}" viewBox="0 0 1200 ${H}">
  <defs><clipPath id="l"><rect x="14" y="14" width="700" height="${H - 28}" rx="22"/></clipPath>
    <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="8" stdDeviation="14" flood-color="#1f4d3a" flood-opacity=".22"/></filter></defs>
  <rect width="1200" height="${H}" fill="#fbf6ea"/>
  ${art ? `<image width="520" height="${H}" preserveAspectRatio="xMidYMid slice" clip-path="url(#l)" xlink:href="${art}" href="${art}"/>` : `<rect x="14" y="14" width="506" height="${H - 28}" fill="#e2efe6"/>`}
  ${badge100(X, yT - fs - 38, "FULLY FUNDED", "#1f7a47", "tick", 0.62, "start")}${badge100(X + 222, yT - fs - 38, "ACTIVATED", "#d9661a", "spark", 0.62, "start")}
  ${title.map((l, i) => `<text x="${X}" y="${yT + i * lh}" font-family="Cinzel" font-weight="700" font-size="${fs}" fill="#1f4d3a">${esc(l)}</text>`).join("")}
  <rect x="${X}" y="${yT + (title.length - 1) * lh + 34}" width="90" height="5" rx="2.5" fill="#c9a24a"/>
  <text x="${X}" y="${yT + (title.length - 1) * lh + 84}" font-family="Cinzel" font-weight="700" font-size="26" fill="#1f4d3a">Thank you. Let the smile begin.</text>
  ${pr.place ? `<path transform="translate(${X} ${yT + (title.length - 1) * lh + 112}) scale(.78)" d="M11 0C4.9 0 0 4.9 0 11c0 8.2 11 21 11 21s11-12.8 11-21C22 4.9 17.1 0 11 0zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" fill="#c8381e"/>
  <text x="${X + 28}" y="${yT + (title.length - 1) * lh + 133}" font-family="Inter" font-weight="700" font-size="22" letter-spacing="1" fill="#4d5a53">${esc(((pr.place || "").length <= 34 ? pr.place : pr.place.split(",")[0]).toUpperCase())}</text>` : ""}
  <text x="${X}" y="${H - 52}" font-family="Inter" font-weight="600" font-size="24" letter-spacing="1" fill="#1f4d3a">raavanaa.org</text>
  <g transform="translate(520 ${mid})">
    <circle r="150" fill="#fbf6ea" filter="url(#sh)"/>
    <circle r="104" fill="none" stroke="#eaa21c" stroke-width="30" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90)"/>
    <text y="16" text-anchor="middle" font-family="Inter" font-weight="800" font-size="54" fill="#1c2a22">100%</text>
    <text y="50" text-anchor="middle" font-family="Inter" font-weight="600" font-size="17" letter-spacing="2" fill="#6f6a5e">FUNDED</text>
  </g>
  <rect x="14" y="14" width="1172" height="${H - 28}" rx="22" fill="none" stroke="#c9a24a" stroke-width="4"/>
</svg>`;
  }
  const title = wrap(pr.title, 36, 2), cx = 418, by = who ? wrap(`Made possible by ${who}`, 52, 2) : [];
  const yTitle = 382, yBy = yTitle + (title.length - 1) * 38 + 44;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset="1" stop-color="#fbf6ea" stop-opacity="0"/></linearGradient>
    <linearGradient id="grn" x1="0" x2="1"><stop offset="0" stop-color="#17603a"/><stop offset="1" stop-color="#2f9a5c"/></linearGradient>
    <clipPath id="right"><rect x="836" y="0" width="364" height="630"/></clipPath>
    <filter id="sh" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#123f28" flood-opacity=".26"/></filter>
  </defs>
  <rect width="1200" height="630" fill="#fbf6ea"/>
  ${art ? `<image x="836" y="0" width="364" height="630" preserveAspectRatio="xMidYMid slice" clip-path="url(#right)" xlink:href="${art}" href="${art}"/>` : ""}
  <rect x="836" y="0" width="90" height="630" fill="url(#fade)"/>
  <image x="${cx - 105}" y="22" width="210" height="70" ${logo}/>
  <text x="${cx}" y="160" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="46" fill="#4a2a06">WE DID IT, THANK YOU</text>
  <rect x="${cx - 330}" y="186" width="660" height="140" rx="70" fill="url(#grn)" filter="url(#sh)"/>
  <circle cx="${cx - 250}" cy="256" r="44" fill="#fff"/><path d="M${cx - 272} 257l15 15 30-32" fill="none" stroke="#17603a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="${cx + 40}" y="291" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="100" fill="#fff">100%</text>
  <text x="${cx + 255}" y="270" text-anchor="middle" font-family="Inter" font-weight="800" font-size="24" letter-spacing="3" fill="#ffe7b0">FUNDED</text>
  ${title.map((l, i) => `<text x="${cx}" y="${yTitle + i * 38}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="31" fill="#3a2410">${esc(l)}</text>`).join("")}
  ${by.map((l, i) => `<text x="${cx}" y="${yBy + i * 30}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="23" fill="#17603a">${esc(l)}</text>`).join("")}
  ${facts ? `<text x="${cx}" y="${yBy + by.length * 30 + 28}" text-anchor="middle" font-family="Inter" font-weight="600" font-size="22" fill="#8a3a14">${esc(facts)}</text>` : ""}
</svg>`;
}
export const renderFunded = (pr: Progress, art: string, look: number, note?: string, close?: string, frame = "") => toJpeg(fundedSVG(pr, art, look, note, close, frame), look === 3 ? 1080 : 1200);

export const renderCard = (pr: Progress, art: string, owner = "") => toJpeg(cardSVG(pr, art, owner));
export const renderSite = (c: SiteCounts, art: string, stages: string[]) => toJpeg(siteSVG(c, art, stages));

// The round-up picture for raavanaa.org/waiting (SURESH 15 Dec 2026): the season line, how many projects are waiting,
// and the newest three as picture tiles with their titles. Drawings and place photos only, never children's photos.
function roundupSVG(r: Roundup, arts: string[]) {
  const top = r.projects.slice(0, 3), n = top.length, tw = 352, gap = 32;
  const x0 = Math.round((1200 - (n * tw + (n - 1) * gap)) / 2);
  const bulbs = ["#c8381e", "#e8a31e", "#1f7a47", "#e8a31e"];
  const lights = Array.from({ length: 25 }, (_, i) => { const x = 24 + i * 48, y = 14 + Math.round(10 * Math.sin((i / 24) * Math.PI)); return `<circle cx="${x}" cy="${y}" r="7" fill="${bulbs[i % 4]}"/><circle cx="${x - 2}" cy="${y - 2}" r="2.2" fill="#fff" opacity=".7"/>`; }).join("");
  const big = `${r.count} project${r.count === 1 ? " is" : "s are"} waiting for a smile`;
  const fsBig = Math.min(44, Math.floor(1060 / (big.length * 0.72)));
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="grn" x1="0" x2="1"><stop offset="0" stop-color="#17603a"/><stop offset="1" stop-color="#2f9a5c"/></linearGradient>
    ${top.map((_, i) => `<clipPath id="t${i}"><rect x="${x0 + i * (tw + gap)}" y="214" width="${tw}" height="206" rx="18"/></clipPath>`).join("")}
    <filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#5a3a10" flood-opacity=".22"/></filter>
  </defs>
  <rect width="1200" height="630" fill="#fbf6ea"/>
  <path d="M0 8 Q600 44 1200 8" fill="none" stroke="#7a5a2a" stroke-width="2"/>
  ${lights}
  <image x="${600 - 96}" y="40" width="192" height="64" href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"/>
  <text x="600" y="140" text-anchor="middle" font-family="Inter" font-weight="800" font-size="20" letter-spacing="4" fill="#c8381e">${esc(r.season.when.toUpperCase())}</text>
  <text x="600" y="${148 + fsBig}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${fsBig}" fill="#1f4d3a">${esc(big)}</text>
  ${top.map((p, i) => { const x = x0 + i * (tw + gap), t = wrap(p.title, 27, 3), place = ((p.place || "").split(",").map((s) => s.trim()).filter(Boolean).slice(-1)[0] || "").replace(/\s+district$/i, "");
    return `<rect x="${x}" y="214" width="${tw}" height="206" rx="18" fill="#efe4cc" filter="url(#sh)"/>
  ${arts[i] ? `<image x="${x}" y="214" width="${tw}" height="206" preserveAspectRatio="xMidYMid slice" clip-path="url(#t${i})" xlink:href="${arts[i]}" href="${arts[i]}"/>` : ""}
  <rect x="${x + 14}" y="228" width="${Math.round(place.length * 9.6 + 30)}" height="30" rx="15" fill="#fbf6ea" opacity=".93"/>
  <text x="${x + 29}" y="249" font-family="Inter" font-weight="800" font-size="16" fill="#1f7a47">${esc(place)}</text>
  ${t.map((l, k) => `<text x="${x + tw / 2}" y="${452 + k * 27}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="21" fill="#3a2410">${esc(l)}</text>`).join("")}`; }).join("")}
  <g transform="translate(${600 - 250} 540)">
    <rect width="500" height="60" rx="30" fill="url(#grn)"/>
    <path d="M40 22c-3.6-4.6-11-3-11 3 0 5 6.5 9 11 13 4.5-4 11-8 11-13 0-6-7.4-7.6-11-3z" fill="#fff"/>
    <text x="66" y="39" font-family="Inter" font-weight="800" font-size="22" fill="#fff">If you'd like to create a smile</text>
    <circle cx="464" cy="30" r="18" fill="#fff"/><path d="M457.5 21.5l10.5 8.5-10.5 8.5" fill="none" stroke="#17603a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}
export const renderRoundup = (r: Roundup, arts: string[]) => toJpeg(roundupSVG(r, arts));

async function picData(origin: string, path: string) {
  try { const r = await fetch(new URL(path, origin)); if (r.ok) return `data:${/\.png/i.test(path) ? "image/png" : "image/jpeg"};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`; } catch (_) { /* left out */ }
  return "";
}
async function dataUrl(origin: string, path: string) {
  try { const r = await fetch(new URL(path, origin)); if (r.ok) return `data:image/svg+xml;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`; } catch (_) { /* left out */ }
  return "";
}


// A group's or organisation's own picture (SURESH 26 Nov 2026: share a profile on WhatsApp/Facebook/Instagram):
//   /api/share-card/g--<slug>.jpg        1200x630 link preview
//   /api/share-card/g--<slug>-story.jpg  1080x1920 Instagram story
// Its logo (or initials), the badge, its name, places and "3 projects, 2 done". Logos and drawings only, no photos.
const TONES = ["#1f7a47", "#b97a06", "#c8381e", "#2f7f8f", "#7a4fa0", "#8a5c12"];
const tone = (n: string) => { let h = 0; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0; return TONES[h % TONES.length]; };
const initials = (n: string) => n.split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w) && !/^(of|the|and|for)$/i.test(w)).map((w) => w.charAt(0)).join("").slice(0, 2).toUpperCase() || "G";
const BADGE_COL = (g: GroupSummary) => g.type === "organisation" ? (g.verified ? ["#1f7a47", "#e3f1e7"] : ["#2f5f8f", "#e5eef8"]) : ["#1f7a47", "#e3f1e7"];

function avatarSVG(g: GroupSummary, logo: string, cx: number, cy: number, r: number) {
  return `<circle cx="${cx}" cy="${cy}" r="${r + 10}" fill="#fff" filter="url(#sh)"/><circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="none" stroke="#c9a24a" stroke-width="4"/>` + (logo
    ? `<clipPath id="av"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/><image x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid meet" clip-path="url(#av)" href="${logo}" xlink:href="${logo}"/>`
    : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${tone(g.name)}"/><text x="${cx}" y="${cy + r * 0.3}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${Math.round(r * 0.86)}" fill="#fff">${esc(initials(g.name))}</text>`);
}
// The ✓ is drawn, because the card fonts have no ✓ letter.
const tick = (x: number, y: number, size: number, col: string) => `<path d="M${x} ${y - size * 0.35} l${size * 0.32} ${size * 0.32} l${size * 0.62} -${size * 0.7}" fill="none" stroke="${col}" stroke-width="${Math.max(2.5, size * 0.17)}" stroke-linecap="round" stroke-linejoin="round"/>`;
function badgeSVG(g: GroupSummary, x: number, y: number, size: number, anchor: "start" | "middle") {
  const word = badgeWord(g).toUpperCase(), [fg, bg] = BADGE_COL(g), ok = g.type === "organisation" && g.verified;
  const tw = word.length * size * 0.78, extra = ok ? size * 1.3 : 0;
  const w = Math.round(tw + extra + size * 1.6), h = Math.round(size * 2.1), bx = anchor === "middle" ? x - w / 2 : x;
  return `<rect x="${bx}" y="${y - h + size * 0.55}" width="${w}" height="${h}" rx="${h / 2}" fill="${bg}"/>` +
    (ok ? tick(bx + size * 0.8, y - size * 0.05, size, fg) : "") +
    `<text x="${bx + extra + w / 2 - extra / 2}" y="${y}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="${size}" letter-spacing="${size * 0.12}" fill="${fg}">${esc(word)}</text>`;
}
const DEFS = `<linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset="1" stop-color="#fbf6ea" stop-opacity="0"/></linearGradient>
    <linearGradient id="fadeV" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset="1" stop-color="#fbf6ea" stop-opacity="0"/></linearGradient>
    <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#1f4d3a" flood-opacity=".2"/></filter>`;

function groupSVG(g: GroupSummary, logo: string, art: string) {
  const name = wrap(g.name, 19, 2), y0 = name.length > 1 ? 262 : 292;
  const stats = `${projectLine(g)}${g.followers ? ` · ${g.followers} follower${g.followers === 1 ? "" : "s"}` : ""}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>${DEFS}<clipPath id="right"><rect x="800" y="0" width="400" height="630"/></clipPath></defs>
  <rect width="1200" height="630" fill="#fbf6ea"/>
  ${art ? `<image x="800" y="0" width="400" height="630" preserveAspectRatio="xMidYMid slice" clip-path="url(#right)" xlink:href="${art}" href="${art}"/>` : ""}
  <rect x="800" y="0" width="150" height="630" fill="url(#fade)"/>
  <image x="52" y="34" width="232" height="77" href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"/>
  ${avatarSVG(g, logo, 170, 330, 104)}
  ${badgeSVG(g, 318, y0 - 66, 17, "start")}
  ${name.map((l, i) => `<text x="318" y="${y0 + i * 50}" font-family="Cinzel" font-weight="700" font-size="42" fill="#1f4d3a">${esc(l)}</text>`).join("")}
  ${g.places ? `<text x="318" y="${y0 + name.length * 50 + 2}" font-family="Inter" font-weight="500" font-size="22" fill="#6f6a5e">${esc(wrap(g.places, 40, 1)[0])}</text>` : ""}
  <text x="318" y="${y0 + name.length * 50 + 58}" font-family="Inter" font-weight="800" font-size="28" fill="#d9661a">${esc(stats)}</text>
  ${g.checked && !g.verified ? `${tick(318, y0 + name.length * 50 + 98, 20, "#1f7a47")}<text x="346" y="${y0 + name.length * 50 + 100}" font-family="Inter" font-weight="600" font-size="20" fill="#1f7a47">Checked by Raavanaa</text>` : ""}
  <text x="56" y="566" font-family="Inter" font-weight="600" font-size="15" letter-spacing="2.2" fill="#b0812a">EVERY PROJECT SHOWN OPENLY</text>
  <text x="56" y="598" font-family="Inter" font-weight="700" font-size="22" fill="#1f4d3a">Follow us on raavanaa.org</text>
</svg>`;
}
function groupStorySVG(g: GroupSummary, logo: string, art: string) {
  const name = wrap(g.name, 16, 3), ny = 930, top = ny + name.length * 78 + (g.places ? 110 : 40), btn = top + 240;
  const box = (x: number, n: number | string, label: string, col: string) => `<g transform="translate(${x} 0)"><rect x="-140" y="${top}" width="280" height="190" rx="28" fill="#fff" stroke="#eadfc2" stroke-width="3"/>
    <text y="${top + 100}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="74" fill="${col}">${n}</text>
    <text y="${top + 152}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="26" letter-spacing="2" fill="#6f6a5e">${label}</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1920" viewBox="0 0 1080 1920">
  <defs>${DEFS}<clipPath id="bot"><rect x="0" y="1560" width="1080" height="360"/></clipPath></defs>
  <rect width="1080" height="1920" fill="#fbf6ea"/>
  ${art ? `<image x="0" y="1560" width="1080" height="360" preserveAspectRatio="xMidYMid slice" clip-path="url(#bot)" xlink:href="${art}" href="${art}"/>` : ""}
  <rect x="0" y="1560" width="1080" height="140" fill="url(#fadeV)"/>
  <image x="300" y="110" width="480" height="159" href="data:image/png;base64,${A.logoPng}" xlink:href="data:image/png;base64,${A.logoPng}"/>
  ${avatarSVG(g, logo, 540, 540, 180)}
  ${badgeSVG(g, 540, 810, 30, "middle")}
  ${name.map((l, i) => `<text x="540" y="${ny + i * 78}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="66" fill="#1f4d3a">${esc(l)}</text>`).join("")}
  ${g.places ? `<text x="540" y="${ny + name.length * 78 + 20}" text-anchor="middle" font-family="Inter" font-weight="500" font-size="34" fill="#6f6a5e">${esc(wrap(g.places, 36, 1)[0])}</text>` : ""}
  ${box(240, g.projects, "PROJECTS", "#1f7a47")}${box(540, g.done, "DONE", "#c8381e")}${box(840, g.followers, "FOLLOWERS", "#b97a06")}
  <rect x="190" y="${btn}" width="700" height="96" rx="48" fill="#1f4d3a"/>
  <text x="540" y="${btn + 62}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="36" fill="#fff">Follow us on raavanaa.org</text>
</svg>`;
}
async function logoData(origin: string, logo: string) {
  if (!logo) return "";
  if (logo.startsWith("data:")) return logo;
  try {
    const r = await fetch(new URL(logo, origin));
    if (!r.ok) return "";
    const type = r.headers.get("content-type") || "image/png";
    return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
  } catch (_) { return ""; }
}
async function groupCard(origin: string, key: string) {
  const story = /-story$/.test(key), slug = key.replace(/-story$/, "");
  const g = await groupSummary(origin, slug);
  if (!g) return null;
  const [logo, art] = await Promise.all([logoData(origin, g.logo), dataUrl(origin, "/img/project-hills.svg")]);
  return toJpeg(story ? groupStorySVG(g, logo, art) : groupSVG(g, logo, art), story ? 1080 : 1200);
}

// Project Smile link preview (SURESH 25 Dec 2026: "a sleek design, Project Smile on top of the project image, highlighted").
// The newspaper front of the sponsor's page: a cream masthead panel with "Project Smile" ("Smile" in the dark orange of
// 100% funded), the trip's title and day, over the project's drawing. No sponsor name and no amount: anyone who sees
// the message sees the preview. Big letters, so it still reads in WhatsApp's small preview. /api/share-card/smile--<slug>.jpg
function smileSVG(pr: Progress, art: string, dateText = "") {
  const W = 1200, H = 630, PW = 640;
  const d = dateText ? dateText.toUpperCase() : pr.day ? new Date(pr.day + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).toUpperCase() : "";
  const place = String(pr.place || "").split(",")[0].toUpperCase();
  const title = wrap(pr.title, 30, 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="sm" x1="0" x2="1"><stop offset="0" stop-color="#e07a12"/><stop offset="1" stop-color="#c8381e"/></linearGradient>
    <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#fbf6ea" stop-opacity="1"/><stop offset="1" stop-color="#fbf6ea" stop-opacity="0"/></linearGradient>
    <clipPath id="pc"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="#d6ebdc"/>
  ${art ? `<image x="${PW - 120}" y="0" width="${W - PW + 120}" height="${H}" preserveAspectRatio="xMidYMid slice" href="${art}" xlink:href="${art}" clip-path="url(#pc)"/>` : ""}
  <rect x="${PW - 120}" y="0" width="160" height="${H}" fill="url(#fade)"/>
  <rect x="0" y="0" width="${PW}" height="${H}" fill="#fbf6ea"/>
  <rect x="28" y="28" width="${PW - 56}" height="${H - 56}" fill="none" stroke="#1d1a14" stroke-width="2"/>
  <text x="56" y="74" font-family="Inter" font-weight="600" font-size="19" letter-spacing="3.5" fill="#6e6354">RAAVANAA</text>
  <text x="${PW - 56}" y="74" text-anchor="end" font-family="Inter" font-weight="600" font-size="19" letter-spacing="2.5" fill="#6e6354">${esc(d)}</text>
  <line x1="56" y1="92" x2="${PW - 56}" y2="92" stroke="#1d1a14" stroke-width="2"/>
  <text x="${PW / 2}" y="212" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="104" fill="#1d1a14">Project</text>
  <text x="${PW / 2}" y="350" text-anchor="middle" font-family="Great Vibes" font-size="170" fill="url(#sm)">Smile</text>
  <line x1="56" y1="384" x2="${PW - 56}" y2="384" stroke="#1d1a14" stroke-width="3"/>
  <line x1="56" y1="392" x2="${PW - 56}" y2="392" stroke="#1d1a14" stroke-width="1.2"/>
  ${title.map((t, i) => `<text x="${PW / 2}" y="${446 + i * 44}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="36" fill="#1f4d3a">${esc(t)}</text>`).join("")}
  <text x="${PW / 2}" y="${title.length > 1 ? 562 : 520}" text-anchor="middle" font-family="Inter" font-weight="600" font-size="20" letter-spacing="3" fill="#9a6b12">${esc([place, "A PRIVATE PAGE"].filter(Boolean).join("  ·  "))}</text>
</svg>`;
}
export const renderSmile = (pr: Progress, art: string, dateText = "") => toJpeg(smileSVG(pr, art, dateText));

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const slug = String(context.params.slug || "").replace(/\.(jpe?g|png)$/i, "").toLowerCase();
  if (slug.startsWith("g--")) {
    const img = await groupCard(url.origin, slug.slice(3)).catch((e) => { console.log("group card:", (e as Error).message); return null; });
    if (!img) return Response.redirect(new URL("/img/share/default.jpg", url.origin), 302);
    return new Response(img, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=600",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=3600, stale-while-revalidate=600" } });
  }
  if (slug === "waiting") {
    const r = await roundup(url.origin, url.searchParams.get("gifts") === "live" && !/(^|\.)raavanaa\.org$/.test(url.hostname));
    const arts = await Promise.all(r.projects.slice(0, 3).map((p) => artData(url.origin, p)));
    return new Response(renderRoundup(r, arts), { headers: {
      "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=600",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=86400, stale-while-revalidate=3600" } });
  }
  const all = await allProgress(url.origin, url.searchParams.get("gifts") === "live" && !/(^|\.)raavanaa\.org$/.test(url.hostname));
  if (slug === "site") {
    const list = Object.values(all), count = (n: number) => list.filter((p) => p.stage === n).length;
    const [art, ...stages] = await Promise.all(["/img/project-hills.svg", "/img/stage-initiated.svg", "/img/stage-activated.svg", "/img/stage-impact.svg"].map((x) => dataUrl(url.origin, x)));
    return new Response(renderSite({ n1: count(1), n2: count(2), n3: count(3) }, art, stages), { headers: {
      "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=600",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=86400, stale-while-revalidate=3600" } });
  }
  const pr = all[slug];
  if (slug.startsWith("smile--")) {
    const sp = all[slug.slice(7)];
    if (!sp) return Response.redirect(new URL("/img/share/default.jpg", url.origin), 302);
    let dt = ""; try { const pj = await (await fetch(new URL("/projects.json", url.origin))).json(); dt = String(((pj.projects || []).find((x: any) => x && x.slug === sp.slug) || {}).date_text || ""); } catch (_) { /* no date line */ }
    return new Response(renderSmile(sp, await artData(url.origin, sp), dt), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=600",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=86400, stale-while-revalidate=3600" } });
  }
  const imgHeaders = { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=600",
    "Netlify-CDN-Cache-Control": "public, durable, s-maxage=86400, stale-while-revalidate=3600" };
  // The big tall poster for WhatsApp (SURESH 19 Dec 2026), any stage.
  // 100% funded card (SURESH 23 Dec 2026), for a project whose money is all in (Activated, or Initiated at 100%).
  const fl = url.searchParams.get("funded");
  if (pr && fl && (pr.stage === 2 || (pr.goal > 0 && pr.pct >= 100))) return new Response(renderFunded(pr, await artData(url.origin, pr), fl === "3" ? 3 : fl === "2" ? 2 : 1, undefined, undefined, fl === "3" ? await picData(url.origin, "/img/share/frame-100.jpg") : ""), { headers: imgHeaders });
  if (pr && url.searchParams.has("poster")) {
    const art = showsImpact(pr) && pr.pic.startsWith("/") ? await picData(url.origin, pr.pic).then((d) => d || artData(url.origin, pr)) : await artData(url.origin, pr);
    return new Response(renderPoster(pr, art), { headers: imgHeaders });
  }
  // A project with no budget yet: its own picture and headline (SURESH 19 Dec 2026), not the general picture.
  if (pr && pr.stage === 1 && !showsProgress(pr)) return new Response(renderIntro(pr, await artData(url.origin, pr)), { headers: imgHeaders });
  // Not a project with a budget (or Impact): send the project's usual picture instead.
  if (!showsProgress(pr) && !showsImpact(pr)) return Response.redirect(new URL(`/img/share/default.jpg`, url.origin), 302);
  // Impact: a picture from the day when there is one (photos shared with the parents' agreement), else the drawing.
  const artP = showsImpact(pr) && pr!.pic.startsWith("/") ? picData(url.origin, pr!.pic).then((d) => d || artData(url.origin, pr!)) : artData(url.origin, pr!);
  const [art, owner] = await Promise.all([artP, projectOwner(url.origin, slug).catch(() => "")]);
  const img = renderCard(pr!, art, owner);
  return new Response(img, { headers: {
    "Content-Type": "image/jpeg",
    // Browsers and apps keep it 10 minutes; Netlify's own cache keeps each ?v= for a day (a new % = a new address).
    "Cache-Control": "public, max-age=600",
    "Netlify-CDN-Cache-Control": "public, durable, s-maxage=86400, stale-while-revalidate=3600",
  } });
};

export const config: Config = { path: "/api/share-card/:slug", method: ["GET"] };
