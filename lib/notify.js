import { Resend } from "resend";
import { appUrl } from "./util";

const FROM = process.env.RESEND_FROM || "Stagnot <alerts@stagnot.karthik.lol>";

export async function telegram(chatId, text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function email(to, subject, text, html) {
  if (!process.env.RESEND_API_KEY || !to) return false;
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({ from: FROM, to, subject, text, html });
    return !error;
  } catch {
    return false;
  }
}

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

// One alert, to every channel the owner has on.
export async function alertOwner(profile, device, headline, detail) {
  if (!profile) return;
  const name = device.name || device.id;
  const link = `${appUrl()}/devices/${encodeURIComponent(device.id)}`;
  const jobs = [];
  if (profile.telegram_chat_id) {
    jobs.push(telegram(profile.telegram_chat_id, `<b>${esc(name)}: ${esc(headline)}</b>\n${esc(detail)}\n\n${link}`));
  }
  if (profile.email_alerts && profile.email) {
    jobs.push(
      email(
        profile.email,
        `${name}: ${headline}`,
        `${detail}\n\n${link}`,
        `<div style="font-family:system-ui,sans-serif;color:#1f3038;max-width:480px">
          <p style="font-size:18px;margin:0 0 8px"><b>${esc(name)}: ${esc(headline)}</b></p>
          <p style="margin:0 0 16px;line-height:1.5">${esc(detail)}</p>
          <a href="${link}" style="display:inline-block;background:#0d7480;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Open ${esc(name)}</a>
        </div>`
      )
    );
  }
  await Promise.allSettled(jobs);
}
