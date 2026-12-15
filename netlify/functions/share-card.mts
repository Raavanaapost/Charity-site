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

// resvg reads fonts from files only, so they are written to /tmp once per warm function.
const FONT_DIR = "/tmp/raav-card-fonts";
function fontFiles() {
  const files = { "cinzel700.ttf": A.cinzel700, "inter500.ttf": A.inter500, "inter600.ttf": A.inter600, "inter800.ttf": A.inter800 };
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

function cardSVG(pr: Progress, art: string) {
  const full = pr.stage === 2 || pr.pct >= 100, pct = full ? 100 : pr.pct, left = Math.max(0, pr.goal - pr.raised);
  if (pr.stage === 2) return happeningSVG(pr, art);
  if (pr.stage === 3) return impactSVG(pr, art);
  if (pr.stage === 1 && pr.pct < 100) return initiatedSVG(pr, art);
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
  <text x="56" y="170" font-family="Inter" font-weight="600" font-size="17" letter-spacing="2.5" fill="${kc}">${kicker}</text>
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

function toJpeg(svg: string) {
  const r = new Resvg(svg, { font: { fontFiles: fontFiles(), loadSystemFonts: false, defaultFontFamily: "Inter" }, fitTo: { mode: "width", value: 1200 } }).render();
  return Buffer.from(jpeg.encode({ data: r.pixels, width: r.width, height: r.height }, 86).data);
}
export const renderCard = (pr: Progress, art: string) => toJpeg(cardSVG(pr, art));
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

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const slug = String(context.params.slug || "").replace(/\.(jpe?g|png)$/i, "").toLowerCase();
  if (slug === "waiting") {
    const r = await roundup(url.origin);
    const arts = await Promise.all(r.projects.slice(0, 3).map((p) => artData(url.origin, p)));
    return new Response(renderRoundup(r, arts), { headers: {
      "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=600",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=86400, stale-while-revalidate=3600" } });
  }
  const all = await allProgress(url.origin);
  if (slug === "site") {
    const list = Object.values(all), count = (n: number) => list.filter((p) => p.stage === n).length;
    const [art, ...stages] = await Promise.all(["/img/project-hills.svg", "/img/stage-initiated.svg", "/img/stage-activated.svg", "/img/stage-impact.svg"].map((x) => dataUrl(url.origin, x)));
    return new Response(renderSite({ n1: count(1), n2: count(2), n3: count(3) }, art, stages), { headers: {
      "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=600",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=86400, stale-while-revalidate=3600" } });
  }
  const pr = all[slug];
  // Not a project with a budget (or Impact): send the project's usual picture instead.
  if (!showsProgress(pr) && !showsImpact(pr)) return Response.redirect(new URL(`/img/share/default.jpg`, url.origin), 302);
  // Impact: a picture from the day when there is one (photos shared with the parents' agreement), else the drawing.
  const art = showsImpact(pr) && pr!.pic.startsWith("/") ? (await picData(url.origin, pr!.pic)) || (await artData(url.origin, pr!)) : await artData(url.origin, pr!);
  const img = renderCard(pr!, art);
  return new Response(img, { headers: {
    "Content-Type": "image/jpeg",
    // Browsers and apps keep it 10 minutes; Netlify's own cache keeps each ?v= for a day (a new % = a new address).
    "Cache-Control": "public, max-age=600",
    "Netlify-CDN-Cache-Control": "public, durable, s-maxage=86400, stale-while-revalidate=3600",
  } });
};

export const config: Config = { path: "/api/share-card/:slug", method: ["GET"] };
