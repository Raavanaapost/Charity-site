// AI helper on the Submit a request form /initiate (SURESH 24 Dec 2026: "they just talking and you just typing in";
// then: "if I make a mistake, it should correct it. I can even say it and correct it ... interactive AI").
// Each time the person speaks, the phone sends the sound plus what the form holds now. Gemini listens and acts like a
// helpful volunteer: it adds new facts, follows spoken corrections ("no, it's 40 children", "take out the part about
// buses"), writes the request out clearly in the person's language, fills Moment / Where / Village / How many, and
// answers in one or two short lines, asking for the most useful missing fact. Nothing is kept here: the sound is not
// saved, and only text goes back to the form, where the person can still change everything by hand.
import type { Config } from "@netlify/functions";

const MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest"];
const MAX_AUDIO = 3 * 1024 * 1024; // a take is at most 90 seconds on the form (well under this)
const TYPES = /^audio\/(webm|ogg|mp4|mpeg|mp3|aac|wav|x-m4a|m4a)$/;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    heard: { type: "BOOLEAN" },
    said: { type: "STRING" },
    words: { type: "STRING" },
    moment: { type: "STRING" },
    city: { type: "STRING" },
    village: { type: "STRING" },
    people: { type: "STRING" },
    reply: { type: "STRING" },
  },
  required: ["heard", "said", "words", "moment", "city", "village", "people", "reply"],
};

const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

const prompt = (ta: boolean, now: Record<string, string>) => `You are the friendly helper on Raavanaa's "Submit a request" form. Raavanaa is a volunteer charity that makes days of joy and small needs happen for children, mothers, elders, families and villages, mostly in Tamil areas of Sri Lanka. The person speaks to you instead of typing. Listen to the recording and update their request.

What the form holds right now (they may also have typed or changed it by hand; keep their changes):
- Request in their words: ${JSON.stringify(now.words || "")}
- Moment: ${JSON.stringify(now.moment || "")}
- Where (town, city or district): ${JSON.stringify(now.city || "")}
- Village or area: ${JSON.stringify(now.village || "")}
- About how many people: ${JSON.stringify(now.people || "")}

The recording can be new information, a correction ("no, it's 40, not 30", "the village is Valaippadu"), an instruction ("take out the part about the bus", "make it shorter", "start again"), or a mix. Do what they ask.

Return:
- "said": exactly what they said in this recording, in the language they spoke.
- "words": the whole request after this turn, written clearly as the person speaking ("I", "we", "our school"), in the language they mostly used (Tamil in Tamil script, English in English; mixed speech in the main one). Fix grammar, spelling, wrong words and repeats, and put things in a sensible order, but never add a fact, name, number or promise they did not give. Keep earlier facts unless they changed or removed them. If they say start again, use only this recording.
- "moment": a few words (at most 8) for what they want to make happen, in ${ta ? "Tamil" : "English"}.
- "city": the town, city or district in English letters (e.g. Kilinochchi, Jaffna, Nuwara Eliya).
- "village": the village, area or school place in English letters.
- "people": about how many take part, as digits (e.g. "35" or "25-50").
For moment, city, village and people: give the current value (keep what the form holds unless they changed it); empty only if still unknown.
- "reply": one or two short, warm sentences in ${ta ? "Tamil" : "English"}: say what you changed, then ask for the ONE most useful missing thing (who it is for, where, how many, when, or roughly what it costs). If nothing important is missing, tell them it looks ready and they can add a photo and send it. Never say "we will fund it" or promise anything.
- "heard": false if there is no clear speech (silence or noise); then return the form values unchanged and a reply asking them to try again closer to the phone.
Children's names are not needed: if they say a child's name, leave it out of "words".`;

export default async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const key = Netlify.env.get("GEMINI_API_KEY");
  if (!key) return Response.json({ ok: false, error: "The helper is not switched on yet. Please type in the box." }, { status: 503 });

  let b: Record<string, any>;
  try { b = await req.json(); } catch { return Response.json({ ok: false, error: "That could not be read." }, { status: 400 }); }
  const type = s(b.type, 40).split(";")[0].toLowerCase();
  const audio = s(b.audio, MAX_AUDIO * 1.4);
  if (!TYPES.test(type) || !audio) return Response.json({ ok: false, error: "That sound could not be read." }, { status: 400 });
  if (audio.length < 1000) return Response.json({ ok: false, error: "We didn't hear anything. Tap and speak again." }, { status: 400 });
  const ta = b.lang === "ta";
  const c = b.now || {};
  const now = { words: s(c.words, 3000), moment: s(c.moment, 60), city: s(c.city, 60), village: s(c.village, 80), people: s(c.people, 30) };

  const parts = [{ text: prompt(ta, now) }, { inline_data: { mime_type: type === "audio/x-m4a" || type === "audio/m4a" ? "audio/mp4" : type, data: audio } }];
  // Netlify stops a function after about 10 seconds, so only try again while there is time left.
  const t0 = Date.now();
  let last = "";
  for (const model of MODELS) {
    if (Date.now() - t0 > 5000) break;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.2 } }),
      }).catch(() => null);
      if (res && res.ok) {
        try {
          const out = await res.json();
          const text = out?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
          const r = JSON.parse(text);
          if (!r.heard) return Response.json({ ok: false, heard: false, error: s(r.reply, 300) || "We couldn't hear clear words. Hold the phone closer and try again." });
          return Response.json({ ok: true, said: s(r.said, 3000), words: s(r.words, 3000), moment: s(r.moment, 60), city: s(r.city, 60), village: s(r.village, 80), people: s(r.people, 30), reply: s(r.reply, 400) });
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
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 12 },
};
