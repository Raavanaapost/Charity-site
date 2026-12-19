// Link previews in WhatsApp, email and messages for every link the app shares (SURESH, 18 and 19 Dec 2026):
// class and workshop links /c/<code>, teacher invites /staff/<token>, student registration links /register|join|consent/<token>,
// practice buddy invites /buddy/<token> and school pages /g/<slug>.
// The page itself is the normal app; this only fills in the preview title, text and a picture themed by the school's art.
// The anon key below is the same public key the app uses (config.js); the database rules protect the data.
const SUPA = "https://ppoxitvzimilqvywrwpf.supabase.co";
const KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBwb3hpdHZ6aW1pbHF2eXdyd3BmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQwMDc3NzEsImV4cCI6MjEwOTU4Mzc3MX0.qzDnXYh0uSrYpE_Pwu5bjw_9j6faIpqjfWCC-sAi7M4";
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const THEME = { silambam: "silambam", karlakattai: "karlakattai", mridangam: "mridangam", violin: "violin", flute: "flute", dance: "dance",
  yoga: "yoga", art: "art", veena: "music", vocal: "music", piano: "music" };
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const time12 = t => { const [h, m] = String(t || "").split(":").map(Number); if (isNaN(h)) return ""; return ((h % 12) || 12) + ":" + String(m || 0).padStart(2, "0") + (h < 12 ? " am" : " pm"); };

const ROLE = { teacher: "a teacher", assistant: "an assistant", substitute: "a substitute teacher" };
const lookup = async (fn, args) => {
  try {
    const r = await fetch(SUPA + "/rest/v1/rpc/" + fn, { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
      body: JSON.stringify(args), signal: AbortSignal.timeout(2500) });
    if (!r.ok) { console.log("share-preview: lookup failed", fn, r.status, await r.text()); return null; }
    return (await r.json())[0] || null;
  } catch (e) { console.log("share-preview: lookup error", fn, String(e)); return null; }
};
const theme = a => THEME[a] || "all";

// What the preview says for each kind of link. Never a student's name.
async function previewFor(path) {
  let m;
  if ((m = path.match(/^\/c\/([a-z0-9]{8,16})\/?$/i))) {
    const i = await lookup("class_preview", { code: m[1].toLowerCase() }); if (!i) return null;
    const ws = i.kind === "workshop";
    const when = ws && i.on_date ? new Date(i.on_date + "T12:00:00").toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" }) + " at " + time12(i.start_time)
      : DAYS[i.day_of_week] + "s at " + time12(i.start_time);
    return { title: (ws ? "Workshop registration: " : "Class registration: ") + i.class_name,
      desc: [i.teacher_name ? "Teacher: " + i.teacher_name : "", when, i.group_name].filter(Boolean).join(" · "),
      img: "class-" + theme(i.art_type), poster: i.poster_key && i.class_id ? `${SUPA}/storage/v1/object/public/class-posters/${i.class_id}/${i.poster_key}.jpg` : "" };
  }
  if ((m = path.match(/^\/staff\/([a-f0-9]{24,64})\/?$/i))) {
    const i = await lookup("share_preview", { kind: "staff", token: m[1] }); if (!i) return null;
    return { title: "Teacher invitation: " + i.school,
      desc: `${i.teacher || i.school} invites you to join ${i.school} as ${ROLE[i.role] || "a teacher"}${i.class_name ? " for " + i.class_name : ""}. Open to accept.`, img: "invite-teacher" };
  }
  if ((m = path.match(/^\/(?:register|join|consent)\/([a-z0-9-]{24,64})\/?$/i))) {
    const i = await lookup("share_preview", { kind: "register", token: m[1] }); if (!i) return null;
    return { title: "Student registration: " + (i.class_name || i.school),
      desc: [i.teacher ? "Teacher: " + i.teacher : "", i.day_of_week != null ? DAYS[i.day_of_week] + "s at " + time12(i.start_time) : "", i.school].filter(Boolean).join(" · "), img: "student-invite" };
  }
  if ((m = path.match(/^\/buddy\/([a-f0-9]{24,64})\/?$/i))) {
    const i = await lookup("share_preview", { kind: "buddy", token: m[1] }); if (!i) return null;
    return { title: "Practice buddy invitation", desc: "Practise together and keep each other going. " + (i.class_name ? i.class_name + " · " : "") + i.school, img: "buddy" };
  }
  if ((m = path.match(/^\/g\/([a-z0-9-]{3,40})\/?$/i))) {
    const i = await lookup("share_preview", { kind: "school", token: m[1] }); if (!i) return null;
    return { title: i.school, desc: ["Classes and registration", i.location, i.teacher ? "with " + i.teacher : ""].filter(Boolean).join(" · "), img: "school-" + theme(i.art) };
  }
  return null;
}

export default async (req, ctx) => {
  const url = new URL(req.url);
  const res = await ctx.next();
  if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
  const p = await previewFor(url.pathname);
  console.log("share-preview:", url.pathname, p ? "sent " + p.title + " (" + p.img + ")" : "no preview");
  if (!p) return res;
  const img = p.poster || (url.origin + "/og/" + p.img + ".jpg");   // the class's own poster (name, teacher, time) when it has one
  let html = await res.text();
  const meta = '<meta property="og:title" content="' + esc(p.title) + '">\n<meta property="og:description" content="' + esc(p.desc) + '">\n' +
    '<meta property="og:image" content="' + img + '">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n' +
    '<meta property="og:url" content="' + esc(url.origin + url.pathname) + '">\n<meta property="og:site_name" content="Gurushishya">\n<meta name="twitter:card" content="summary_large_image">';
  html = html.replace(/<meta property="og:(title|description|image|url)"[^>]*>\s*/g, "").replace(/<title>[^<]*<\/title>/, "<title>" + esc(p.title) + "</title>\n" + meta);
  const h = new Headers(res.headers); h.delete("content-length"); h.delete("content-encoding"); h.delete("etag");
  h.set("content-type", "text/html; charset=utf-8"); h.set("cache-control", "public, max-age=300");
  return new Response(html, { status: res.status, headers: h });
};
export const config = { path: ["/c/*", "/staff/*", "/register/*", "/join/*", "/consent/*", "/buddy/*", "/g/*"] };
