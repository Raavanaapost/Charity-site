// GET /api/waiting: the "waiting for a smile" round-up for raavanaa.org/waiting (SURESH 15 Dec 2026): the Initiated
// projects still waiting, the season headline and the ready WhatsApp message. Public; no names or numbers of people.
import type { Config } from "@netlify/functions";
import { roundup } from "../lib/roundup.mts";

export default async (req: Request) => {
  const url = new URL(req.url);
  const r = await roundup(url.origin, url.searchParams.get("gifts") === "live" && !/(^|\.)raavanaa\.org$/.test(url.hostname));
  return Response.json({
    headline: r.headline, season: r.season.when, emoji: r.season.emoji, count: r.count, link: r.link, message: r.message, v: r.v,
    projects: r.projects.map((p) => ({ slug: p.slug, title: p.title, place: p.place, blurb: p.blurb, cover: p.cover, goal: p.goal, pct: p.pct, currency: p.currency })),
  }, { headers: { "Cache-Control": "public, max-age=120" } });
};

export const config: Config = { path: "/api/waiting", method: ["GET"] };
