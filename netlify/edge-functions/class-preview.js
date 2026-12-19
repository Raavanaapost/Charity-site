// Link previews for class and workshop links (/c/<code>) in WhatsApp, email and messages (SURESH, 18 Dec 2026).
// The page itself is the normal app; this only fills in the preview title, text and a picture themed by the school's art.
// The anon key below is the same public key the app uses (config.js); the database rules protect the data.
const SUPA = "https://ppoxitvzimilqvywrwpf.supabase.co";
const KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBwb3hpdHZ6aW1pbHF2eXdyd3BmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQwMDc3NzEsImV4cCI6MjEwOTU4Mzc3MX0.qzDnXYh0uSrYpE_Pwu5bjw_9j6faIpqjfWCC-sAi7M4";
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const THEME = { silambam: "all", dance: "dance", flute: "music", violin: "music", piano: "music", veena: "music", mridangam: "music", vocal: "music",
  karlakattai: "karlakattai", art: "art", yoga: "yoga" };
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const time12 = t => { const [h, m] = String(t || "").split(":").map(Number); if (isNaN(h)) return ""; return ((h % 12) || 12) + ":" + String(m || 0).padStart(2, "0") + (h < 12 ? " am" : " pm"); };

export default async (req, ctx) => {
  const m = new URL(req.url).pathname.match(/^\/c\/([a-z0-9]{8,16})\/?$/i);
  const res = await ctx.next();
  if (!m || !(res.headers.get("content-type") || "").includes("text/html")) return res;
  let info = null;
  try {
    const r = await fetch(SUPA + "/rest/v1/rpc/class_preview", { method: "POST",
      headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" }, body: JSON.stringify({ code: m[1].toLowerCase() }), signal: AbortSignal.timeout(2500) });
    if (!r.ok) console.log("class-preview: lookup failed", r.status, await r.text());
    if (r.ok) info = (await r.json())[0] || null;
  } catch (e) { info = null; }
  console.log("class-preview:", m[1], info ? "found " + info.class_name + " (" + info.art_type + ")" : "not found");
  if (!info) return res;
  const origin = new URL(req.url).origin;
  const ws = info.kind === "workshop";
  const title = (ws ? "Workshop registration: " : "Class registration: ") + info.class_name;
  const when = ws && info.on_date ? new Date(info.on_date + "T12:00:00").toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" }) + " at " + time12(info.start_time)
    : DAYS[info.day_of_week] + "s at " + time12(info.start_time);
  const desc = [info.teacher_name ? "Teacher: " + info.teacher_name : "", when, info.group_name].filter(Boolean).join(" · ");
  const img = origin + "/og/class-" + (THEME[info.art_type] || "all") + ".jpg";
  let html = await res.text();
  const meta = '<meta property="og:title" content="' + esc(title) + '">\n<meta property="og:description" content="' + esc(desc) + '">\n' +
    '<meta property="og:image" content="' + img + '">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n' +
    '<meta property="og:url" content="' + esc(origin + "/c/" + m[1].toLowerCase()) + '">\n<meta name="twitter:card" content="summary_large_image">';
  html = html.replace(/<meta property="og:(title|description|image|url)"[^>]*>\s*/g, "").replace(/<title>[^<]*<\/title>/, "<title>" + esc(title) + "</title>\n" + meta);
  const h = new Headers(res.headers); h.delete("content-length"); h.delete("content-encoding"); h.delete("etag");
  h.set("content-type", "text/html; charset=utf-8"); h.set("cache-control", "public, max-age=300");
  console.log("class-preview: sent", title, img);
  return new Response(html, { status: res.status, headers: h });
};
export const config = { path: "/c/*" };
