import { NextResponse } from "next/server";
import { appUrl, safeEqual } from "@/lib/util";

// One-off: GET /api/telegram/setup?key=ADMIN_KEY points the bot's webhook at this deployment.
export async function GET(request) {
  const key = request.nextUrl.searchParams.get("key") || "";
  if (!process.env.ADMIN_KEY || !safeEqual(key, process.env.ADMIN_KEY)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return NextResponse.json({ ok: false, error: "TELEGRAM_BOT_TOKEN missing" }, { status: 500 });

  const url = `${appUrl()}/api/telegram/webhook`;
  const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url, secret_token: process.env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ["message"] }),
  });
  await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ commands: [{ command: "status", description: "Every device and its water" }, { command: "stop", description: "Stop alerts here" }] }),
  });
  return NextResponse.json({ url, telegram: await res.json() });
}
