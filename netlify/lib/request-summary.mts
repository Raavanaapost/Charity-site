// One neat summary of a request (SURESH 30 Nov 2026: "Have it in a neat layout. Title and content ... show them the
// same to the submitter. Send a reply back to the requester in this format"). The same title and labelled parts are
// used in four places, so everyone sees the same thing:
//   1. the alert email to the Raavanaa team,
//   2. the "we received your request" email (and WhatsApp text) to the person who sent it,
//   3. the "being reviewed by Raavanaa" message,
//   4. the card on the page after sending (site.js requestSummary keeps the same labels, in the browser).
// Only what the person chose or wrote is shown, never the whole list of choices. Empty parts are left out.
import { escHtml } from "./mail.mts";

type Row = Record<string, any>;
export type Part = { label: string; value: string };
export type Summary = { ref: string; title: string; when: string; tamil: boolean; parts: Part[] };

const ASK = "To ask on the call";
const L = {
  en: { moment: "The moment", words: "In their words", files: "Voice notes, photos or files", where: "Where", many: "How many will take part",
    charge: "Who is in charge", sender: "Sent by", reach: "Phone, WhatsApp or email", ref: "Request number", when: "Sent on",
    self: "The person who sent it", nowords: "No words written", filesN: (n: number) => `${n} sent with the request`, filesSome: "Sent with the request" },
  ta: { moment: "நிகழ்வு", words: "அவர்களின் வார்த்தைகளில்", files: "குரல் பதிவு, படங்கள் அல்லது கோப்புகள்", where: "இடம்", many: "எத்தனை பேர் பங்கேற்பார்கள்",
    charge: "பொறுப்பானவர்", sender: "அனுப்பியவர்", reach: "தொலைபேசி, WhatsApp அல்லது மின்னஞ்சல்", ref: "கோரிக்கை எண்", when: "அனுப்பிய நாள்",
    self: "அனுப்பியவரே", nowords: "எழுத்தில் எதுவும் இல்லை", filesN: (n: number) => `${n} கோப்புகள் அனுப்பப்பட்டன`, filesSome: "கோரிக்கையுடன் அனுப்பப்பட்டன" },
};

// Sri Lanka time, e.g. "30 Nov 2026, 4:58 am".
export const slTime = (d: unknown) => {
  const t = d ? new Date(String(d)) : new Date();
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(isNaN(+t) ? new Date() : t);
};

// The words a person wrote, without the line the website adds when they wrote nothing.
const ownWords = (r: Row) => {
  const d = String(r.description || "").trim();
  if (!d || d === String(r.kind || r.focus?.[0] || "").trim() || /^Sent by .* on the Send us your need page/.test(d)) return "";
  return d;
};

// you: written to the person who sent it ("In your words" instead of "In their words").
export function summaryOf(r: Row, opts: { files?: number; tamil?: boolean; you?: boolean } = {}): Summary {
  const tamil = opts.tamil ?? /Sent in Tamil/.test(String(r.additional || ""));
  const t = { ...(tamil ? L.ta : L.en) };
  if (opts.you) t.words = tamil ? "உங்கள் வார்த்தைகளில்" : "In your words";
  const kind = String(r.kind || (Array.isArray(r.focus) ? r.focus[0] : "") || "").trim();
  const real = (v: unknown) => { const s = String(v ?? "").trim(); return s && s !== ASK ? s : ""; };
  const place = [real(r.village), real(r.city)].filter(Boolean).join(", ") || real(r.location);
  const name = String(r.contact || "").trim();
  const reach = [String(r.reach || "").trim(), r.member_email && !String(r.reach || "").includes(r.member_email) ? r.member_email : ""].filter(Boolean).join(" · ");
  const charge = r.request_type === "referred" && r.incharge_name
    ? [r.incharge_name, r.incharge_phone, r.incharge_email].filter(Boolean).join(" · ")
    : t.self;
  const words = ownWords(r);
  // Files: the count when known (just sent), else "sent with the request" when the request expected uploads.
  const files = Number(opts.files ?? 0);
  const someFiles = !files && opts.files === undefined && !!r.upload_nonce;
  const parts: Part[] = [
    { label: t.moment, value: kind || real(r.title) },
    // To the sender, nothing written means the part is left out; the team sees "No words written".
    { label: t.words, value: words || (files || someFiles || opts.you ? "" : t.nowords) },
    { label: t.files, value: files ? t.filesN(files) : someFiles ? t.filesSome : "" },
    { label: t.where, value: place },
    { label: t.many, value: real(r.children) },
    { label: t.charge, value: charge },
    { label: t.sender, value: name },
    { label: t.reach, value: reach },
  ].filter((p) => p.value);
  const title = [kind || real(r.title) || "A request", place].filter(Boolean).join(tamil ? ", " : " in ");
  return { ref: String(r.ref || ""), title, when: slTime(r.received_at), tamil, parts };
}

// Plain text (email text part). WhatsApp: labels in *bold*, which WhatsApp shows as bold.
export function summaryText(s: Summary, whatsapp = false): string {
  const t = s.tamil ? L.ta : L.en;
  const b = (x: string) => (whatsapp ? `*${x}*` : x.toUpperCase());
  const head = whatsapp ? `*${s.title}*` : s.title;
  const rows = s.parts.map((p) => `${b(p.label)}\n${p.value}`);
  return [head, ...rows, s.ref ? `${b(t.ref)}\n${s.ref} · ${s.when}` : `${b(t.when)}\n${s.when}`].join("\n\n");
}

// A small card for email, in the site's colours (cream, deep green, gold). Tables only, so every mail app shows it.
export function summaryHtml(s: Summary, heading = ""): string {
  const t = s.tamil ? L.ta : L.en;
  const row = (label: string, value: string) => `<tr><td style="padding:10px 0 0;font:600 11px/1.4 Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#a07a1c">${escHtml(label)}</td></tr>
    <tr><td style="padding:2px 0 10px;border-bottom:1px solid #eadfc4;font:16px/1.5 Georgia,serif;color:#1f2a24;white-space:pre-line">${escHtml(value)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf6ea;border:1px solid #eadfc4;border-radius:14px">
  <tr><td style="padding:18px 20px 6px">
    ${heading ? `<div style="font:600 12px/1.4 Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#1f7a47">${escHtml(heading)}</div>` : ""}
    <div style="font:700 21px/1.3 Georgia,serif;color:#1f4d3a;margin-top:4px">${escHtml(s.title)}</div>
    <div style="font:13px/1.5 Arial,sans-serif;color:#6b6b5e;margin-top:4px">${s.ref ? `${escHtml(t.ref)} <b style="color:#1f4d3a">${escHtml(s.ref)}</b> · ` : `${escHtml(t.when)} `}${escHtml(s.when)}</div>
  </td></tr>
  <tr><td style="padding:0 20px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${s.parts.map((p) => row(p.label, p.value)).join("")}</table></td></tr>
</table>`;
}

// A whole email: a short greeting or note, the card, then an optional button and closing lines.
export function emailHtml(intro: string[], s: Summary, heading: string, button?: { href: string; text: string }, outro: string[] = []): string {
  const p = (x: string) => `<p style="margin:0 0 12px;font:16px/1.55 Georgia,serif;color:#1f2a24;white-space:pre-line">${escHtml(x)}</p>`;
  return `<div style="background:#f3ecdb;padding:20px 12px"><div style="max-width:560px;margin:0 auto">
  <div style="font:700 20px/1 Georgia,serif;letter-spacing:.12em;color:#1f4d3a;margin:0 0 14px">RAAVANAA</div>
  ${intro.map(p).join("")}
  ${summaryHtml(s, heading)}
  ${button ? `<p style="margin:18px 0"><a href="${escHtml(button.href)}" style="display:inline-block;background:#1f4d3a;color:#fff;text-decoration:none;font:600 15px/1 Arial,sans-serif;padding:13px 20px;border-radius:999px">${escHtml(button.text)}</a></p>` : ""}
  <div style="margin-top:16px">${outro.map(p).join("")}</div>
</div></div>`;
}
