// "Just say it, we'll type it" on the Submit a request form /initiate (SURESH 24 Dec 2026: "they just talking and you
// just typing in, rather than they attaching the voice recorder note"). The phone records the person speaking (Tamil,
// English or both), sends the sound here, and Gemini writes down what they said, plus the moment, place and number
// of people if they said them. Nothing is kept: the sound is not saved, only the typed words go back to the form,
// where the person can change or clear them before sending.
import type { Config } from "@netlify/functions";

// Same list as the AI check (analyse-background.mts): the "-latest" names follow Google's newest models.
const MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest"];
const MAX_BYTES = 4 * 1024 * 1024; // a take is at most 90 seconds on the form (well under this)
const TYPES = /^audio\/(webm|ogg|mp4|mpeg|mp3|aac|wav|x-m4a|m4a)$/;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    heard: { type: "BOOLEAN" },
    words: { type: "STRING" },
    moment: { type: "STRING" },
    city: { type: "STRING" },
    village: { type: "STRING" },
    people: { type: "STRING" },
  },
  required: ["heard", "words", "moment", "city", "village", "people"],
};

const toB64 = (buf: Uint8Array) => {
  let s = ""; const CH = 0x8000;
  for (let i = 0; i < buf.length; i += CH) s += String.fromCharCode(...buf.subarray(i, i + CH));
  return btoa(s);
};

const prompt = (ta: boolean) => `Someone is asking the charity Raavanaa for help for children, mothers, elders, a family or a village, mostly in Sri Lanka. They pressed a button on a web form and spoke their request. Listen and write it down for them.

Rules:
- "words": what they said, written down faithfully in the language they spoke. Tamil in Tamil script, English in English, mixed speech as they mixed it. Do not translate. Leave out ums, false starts and repeated words, and add normal punctuation and paragraphs. Never add anything they did not say.
- "moment": in a few words (at most 8), what they want to make happen, e.g. "School trip to the zoo" or "Uniforms for prefects". Write it in ${ta ? "Tamil" : "English"}. Empty if they did not say.
- "city": the town, city or district they named, in English letters (e.g. Kilinochchi, Jaffna, Nuwara Eliya). Empty if not said.
- "village": the village, area or school place they named, in English letters. Empty if not said.
- "people": about how many people or children will take part, as digits (e.g. "35" or "25-50"). Empty if not said.
- "heard": false if the recording is silent, only noise, or no clear speech; then leave everything else empty.
Only use what you hear. Never guess a place or a number.`;

export default async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const key = Netlify.env.get("GEMINI_API_KEY");
  if (!key) return Response.json({ ok: false, error: "Typing by voice is not switched on yet. Please type in the box." }, { status: 503 });

  const type = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!TYPES.test(type)) return Response.json({ ok: false, error: "That sound could not be read." }, { status: 400 });
  const buf = new Uint8Array(await req.arrayBuffer());
  if (buf.length < 800) return Response.json({ ok: false, error: "We didn't hear anything. Tap and speak again." }, { status: 400 });
  if (buf.length > MAX_BYTES) return Response.json({ ok: false, error: "That was too long. Please speak in shorter parts." }, { status: 413 });
  const ta = new URL(req.url).searchParams.get("lang") === "ta";

  const parts = [{ text: prompt(ta) }, { inline_data: { mime_type: type === "audio/x-m4a" || type === "audio/m4a" ? "audio/mp4" : type, data: toB64(buf) } }];
  // Netlify stops a function after about 10 seconds, so only try again while there is time left.
  const t0 = Date.now();
  let last = "";
  for (const model of MODELS) {
    if (Date.now() - t0 > 5000) break;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.1 } }),
      }).catch(() => null);
      if (res && res.ok) {
        try {
          const out = await res.json();
          const text = out?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
          const r = JSON.parse(text);
          const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
          if (!r.heard || !s(r.words, 4000)) return Response.json({ ok: false, error: "We couldn't hear clear words. Hold the phone closer and try again." });
          return Response.json({ ok: true, words: s(r.words, 4000), moment: s(r.moment, 60), city: s(r.city, 60), village: s(r.village, 80), people: s(r.people, 30) });
        } catch { last = "bad answer"; break; }
      }
      const status = res ? res.status : 0;
      last = `${model}: ${status}`;
      console.log(`listen: ${model} answered ${status}`);
      if ((status === 429 || status === 500 || status === 503 || !status) && Date.now() - t0 < 5000) { await new Promise((r) => setTimeout(r, 1000)); continue; }
      break; // model not there (404) or not allowed: try the next one
    }
  }
  console.log(`listen: failed (${last})`);
  return Response.json({ ok: false, error: "We couldn't type it this time." }, { status: 502 });
};

export const config: Config = {
  path: "/api/listen",
  method: "POST",
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 10 },
};
