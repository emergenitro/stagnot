import { NextResponse } from "next/server";
import { createAdmin } from "@/lib/supabase/admin";
import { telegram } from "@/lib/notify";
import { safeEqual } from "@/lib/util";
import { hoursSitting, riskFor, RISK_LABEL, fmtDuration } from "@/lib/time";

export async function POST(request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const given = request.headers.get("x-telegram-bot-api-secret-token") || "";
  if (!secret || !safeEqual(given, secret)) return NextResponse.json({ ok: false }, { status: 401 });

  const update = await request.json().catch(() => null);
  const msg = update?.message;
  const chatId = msg?.chat?.id;
  const text = String(msg?.text || "").trim();
  if (!chatId || !text) return NextResponse.json({ ok: true });

  const db = createAdmin();

  if (text.startsWith("/start")) {
    const token = text.split(/\s+/)[1];
    if (!token) {
      await telegram(chatId, "Open Stagnot, go to Settings and tap <b>Link Telegram</b> to connect this chat.");
      return NextResponse.json({ ok: true });
    }
    const { data: profile } = await db.from("profiles").select("id, email").eq("telegram_link_token", token).maybeSingle();
    if (!profile) {
      await telegram(chatId, "That link has expired. Make a new one in Settings.");
      return NextResponse.json({ ok: true });
    }
    await db.from("profiles").update({ telegram_chat_id: chatId, telegram_link_token: null }).eq("id", profile.id);
    await telegram(chatId, `Linked to ${profile.email}. Alerts about standing water will come here.\n\n/status shows every device.`);
    return NextResponse.json({ ok: true });
  }

  const { data: profile } = await db.from("profiles").select("*").eq("telegram_chat_id", chatId).maybeSingle();
  if (!profile) {
    await telegram(chatId, "This chat is not linked yet. Open Stagnot, go to Settings and tap <b>Link Telegram</b>.");
    return NextResponse.json({ ok: true });
  }

  if (text.startsWith("/status")) {
    const { data: devices } = await db.from("devices").select("*").eq("owner_id", profile.id).order("created_at");
    if (!devices?.length) {
      await telegram(chatId, "No devices yet. Add one from the dashboard.");
    } else {
      const lines = devices.map((d) => {
        const h = hoursSitting(d, profile);
        const r = riskFor(d, h);
        return `• <b>${d.name || d.id}</b>: ${RISK_LABEL[r]}${d.is_wet ? `, water for ${fmtDuration(h)}` : ""}`;
      });
      await telegram(chatId, lines.join("\n"));
    }
  } else if (text.startsWith("/stop")) {
    await db.from("profiles").update({ telegram_chat_id: null }).eq("id", profile.id);
    await telegram(chatId, "Unlinked. No more alerts here.");
  } else {
    await telegram(chatId, "/status shows every device. /stop unlinks this chat.");
  }
  return NextResponse.json({ ok: true });
}
