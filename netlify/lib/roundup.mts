// The "waiting for a smile" round-up (SURESH 15 Dec 2026): one link, raavanaa.org/waiting, that always lists the
// Initiated projects still waiting, with a collage preview of the newest three and a ready WhatsApp message.
// Nothing to update by hand: it is worked out from the live projects each time, and the season line follows the date.
// No Node-only or Deno-only calls here: used by the edge function (preview tags), share-card (picture) and /api/waiting.
import { allProgress, type Progress } from "./share-progress.mts";

// The season, by the date in Sri Lanka. Plain words, no pitch.
// "word": a project whose title has it comes first in that season (the Christmas project at Christmas).
export function seasonOf(now = Date.now()) {
  const d = new Date(now + 5.5 * 3600e3), m = d.getUTCMonth() + 1, day = d.getUTCDate();
  if (m === 12 && day <= 25) return { key: "xmas", when: "This Christmas", emoji: "🎄", soft: "this Christmas", word: /christmas/i };
  if ((m === 12 && day > 25) || (m === 1 && day <= 2)) return { key: "newyear", when: "This New Year", emoji: "✨", soft: "this New Year", word: /new year/i };
  if (m === 1 && day <= 16) return { key: "pongal", when: "This Thai Pongal", emoji: "🌾", soft: "this Thai Pongal", word: /pongal/i };
  if (m === 4 && day <= 14) return { key: "puthandu", when: "This Tamil New Year", emoji: "🌼", soft: "this Tamil New Year", word: /tamil new year|puthandu/i };
  return { key: "any", when: "Right now", emoji: "😊", soft: "today", word: null as RegExp | null };
}

export type Roundup = { season: ReturnType<typeof seasonOf>; count: number; headline: string; projects: Progress[]; v: string; link: string; message: string; text: string };

export async function roundup(origin: string, liveGifts = false): Promise<Roundup> {
  const all = Object.values(await allProgress(origin, liveGifts));
  const season = seasonOf(), fits = (p: Progress) => (season.word && season.word.test(p.title) ? 1 : 0);
  // Newest first, as the Projects list, with a project that fits the season at the front.
  const projects = all.filter((p) => p.stage === 1 && p.pct < 100).sort((a, b) => fits(b) - fits(a) || b.listed - a.listed);
  const count = projects.length;
  const headline = `${season.when}, ${count} project${count === 1 ? " is" : "s are"} waiting for a smile`;
  // ?v= changes when the list or the season changes, so WhatsApp fetches a fresh preview for a new send.
  // The covers count too, so a new drawing for a project also brings a fresh picture.
  const sig = season.key + "|" + projects.map((p) => p.slug + ":" + p.cover).join(",");
  let h = 0; for (let i = 0; i < sig.length; i++) h = (h * 31 + sig.charCodeAt(i)) >>> 0;
  const v = h.toString(36).slice(0, 6);
  const link = `https://raavanaa.org/waiting?v=${v}`;
  const top = projects.slice(0, 3);
  const text = `Community projects in Sri Lanka waiting for someone to make them happen: ${top.map((p) => p.title).join(" · ")}${count > 3 ? ` and ${count - 3} more` : ""}.`;
  // SURESH's opening line style; never "thought of you" or "saw this" (read as spam, 18 Nov 2026).
  const message = [
    `${season.emoji} *${headline}*`,
    `Hi, this is from raavanaa.org. These community projects in Sri Lanka have just started and are waiting for someone to make them happen.`,
    ...top.map((p) => `• ${p.title}`),
    `If you'd like to create a smile ${season.soft}, have a look.`,
    link,
  ].join("\n");
  return { season, count, headline, projects, v, link, message, text };
}
