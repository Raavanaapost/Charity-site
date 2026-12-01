// Emails from the website (SURESH, 17 Nov 2026): a note to the person who pledged, and a copy to the team.
// Sent through Resend (free up to 3,000 emails a month) once these are set in Netlify:
//   RESEND_API_KEY   the key from resend.com (raavanaa.org must be added and checked there first)
//   MAIL_FROM        who it is from, e.g. "Raavanaa <info@raavanaa.org>"
//   MAIL_TEAM        where the team copy goes (defaults to the email in site.json)
// Until RESEND_API_KEY is set nothing is sent and nothing breaks: the pledge is still saved, shown on the project,
// and copied to Netlify Forms ("give-request"), whose own email notification can tell the team.
// Never put bank details in these emails: they go only in a volunteer's personal reply.
//
// Second way, no new account (30 Nov 2026): send through the Raavanaa Gmail (raavanaa.org@gmail.com), which already
// sends as info@ / request@raavanaa.org ("Send mail as", 26 Nov). Set in Netlify (Project configuration > Environment
// variables):
//   GMAIL_USER          raavanaa.org@gmail.com
//   GMAIL_APP_PASSWORD  a Google app password for that account (16 letters; Google Account > Security > App passwords),
//                       saved as a secret for Production AND Branch deploys (a new deploy is needed after a change)
//                       If Google answers "535 Username and Password not accepted", the app password was removed or the
//                       Gmail password changed: make a new app password and redeploy (1 Dec 2026). Netlify's own form
//                       alert still arrives meanwhile, so no request is missed.
// Gmail is used when both are set; otherwise Resend when RESEND_API_KEY is set; otherwise nothing is sent.
// Gmail allows about 500 emails a day, plenty for now. The From address must be one of the "Send mail as" addresses.
import siteData from "../../site.json" with { type: "json" };
import nodemailer from "nodemailer";

const env = (k: string) => (Netlify.env.get(k) || "").trim();
const gmailOn = () => !!(env("GMAIL_USER") && env("GMAIL_APP_PASSWORD"));
export const mailOn = () => gmailOn() || !!env("RESEND_API_KEY");
export const teamEmail = () => env("MAIL_TEAM") || String((siteData as { email?: string }).email || "");
export const escHtml = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

let smtp: ReturnType<typeof nodemailer.createTransport> | null = null;
async function viaGmail(from: string, to: string, subject: string, text: string, html: string, replyTo: string): Promise<boolean> {
  smtp ||= nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: env("GMAIL_USER"), pass: env("GMAIL_APP_PASSWORD").replace(/\s+/g, "") } });
  try {
    await smtp.sendMail({ from, to, subject, text, html, ...(replyTo ? { replyTo } : {}) });
    return true;
  } catch (e) {
    console.log("email not sent (gmail):", (e as Error).message);
    return false;
  }
}

// from: optional, e.g. "Raavanaa <request@raavanaa.org>"; defaults to MAIL_FROM or info@raavanaa.org.
export async function sendMail(to: string, subject: string, text: string, html: string, replyTo = "", from = ""): Promise<boolean> {
  if (!mailOn() || !to) return false;
  const sender = from || env("MAIL_FROM") || "Raavanaa <info@raavanaa.org>";
  if (gmailOn()) return viaGmail(sender, to, subject, text, html, replyTo);
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: sender, to: [to], subject, text, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    if (!r.ok) console.log("email not sent:", r.status, (await r.text()).slice(0, 200));
    return r.ok;
  } catch (e) {
    console.log("email not sent:", (e as Error).message);
    return false;
  }
}
