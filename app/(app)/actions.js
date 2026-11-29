"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { createAdmin } from "@/lib/supabase/admin";
import { code } from "@/lib/util";
import { parseInterval } from "@/lib/time";

async function requireUser() {
  const { user } = await getUser();
  if (!user) redirect("/login");
  return user;
}

async function ownedDevice(userId, id) {
  const { data } = await createAdmin().from("devices").select("*").eq("id", id).eq("owner_id", userId).maybeSingle();
  if (!data) throw new Error("Device not found");
  return data;
}

const hours = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n <= 24 * 60 ? n : fallback;
};

export async function claimDevice(_prev, formData) {
  const user = await requireUser();
  const pairing = String(formData.get("pairing_code") || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const name = String(formData.get("name") || "").trim().slice(0, 40);
  const type = formData.get("type") === "tray" ? "tray" : "vase";
  if (pairing.length !== 6) return { error: "The pairing code is 6 characters." };
  if (!name) return { error: "Give the device a name, like Kitchen vase." };

  const db = createAdmin();
  const { data: device } = await db.from("devices").select("id, owner_id").eq("pairing_code", pairing).maybeSingle();
  if (!device) return { error: "No device has that code. Check the serial monitor or the sticker." };
  if (device.owner_id && device.owner_id !== user.id) return { error: "That device belongs to another account." };

  await db.from("devices").update({ owner_id: user.id, name, type }).eq("id", device.id);
  await db.from("events").insert({ device_id: device.id, kind: "claimed", reason: `Added as ${name} (${type}).` });
  revalidatePath("/dashboard");
  redirect(`/devices/${encodeURIComponent(device.id)}`);
}

export async function updateDevice(id, _prev, formData) {
  const user = await requireUser();
  const device = await ownedDevice(user.id, id);
  const name = String(formData.get("name") || "").trim().slice(0, 40) || device.name;
  const alert = hours(formData.get("alert_hours"), device.alert_hours);
  const danger = Math.max(alert, hours(formData.get("danger_hours"), device.danger_hours));
  const drain = hours(formData.get("drain_hours"), device.drain_hours);
  const pumpRaw = Number(formData.get("pump_seconds"));
  const pump = Number.isFinite(pumpRaw) && pumpRaw >= 0.5 && pumpRaw <= 15 ? pumpRaw : device.pump_seconds;
  let every = device.water_every_hours;
  if (formData.has("water_every")) {
    const parsed = parseInterval(formData.get("water_every"));
    if (parsed === undefined) return { error: "Water every: use something like 1d, 12h, 30m or off." };
    every = parsed;
  }
  await createAdmin()
    .from("devices")
    .update({ name, alert_hours: alert, danger_hours: danger, drain_hours: drain, pump_seconds: pump, water_every_hours: every, last_alert_level: 0 })
    .eq("id", id);
  revalidatePath(`/devices/${id}`);
  return { ok: "Saved." };
}

export async function drainNow(id) {
  const user = await requireUser();
  const device = await ownedDevice(user.id, id);
  if (device.type !== "tray") return;
  const db = createAdmin();
  await db.from("commands").insert({ device_id: id, kind: "drain", source: "manual" });
  await db.from("events").insert({ device_id: id, kind: "drain_queued", reason: "Drain requested from the dashboard. The tray picks it up on its next check-in." });
  revalidatePath(`/devices/${id}`);
}

export async function waterNow(id) {
  const user = await requireUser();
  const device = await ownedDevice(user.id, id);
  if (!device.has_pump) return;
  const db = createAdmin();
  if (device.reservoir_wet === false) {
    await db.from("events").insert({ device_id: id, kind: "water_skipped", reason: "Watering requested, but the reservoir is empty. Pump stays off." });
    revalidatePath(`/devices/${id}`);
    return;
  }
  const secs = Number(device.pump_seconds) || 3;
  await db.from("commands").insert({ device_id: id, kind: "water", arg: secs, source: "manual" });
  await db.from("events").insert({ device_id: id, kind: "water_queued", reason: `Watering requested from the dashboard: pump for ${secs}s on the next check-in.` });
  revalidatePath(`/devices/${id}`);
}

export async function forceWater(id) {
  const user = await requireUser();
  const device = await ownedDevice(user.id, id);
  if (!device.has_pump) return;
  const db = createAdmin();
  const secs = Number(device.pump_seconds) || 3;
  await db.from("commands").insert({ device_id: id, kind: "water_force", arg: secs, source: "manual" });
  await db.from("events").insert({ device_id: id, kind: "water_queued", reason: `Forced watering from the dashboard: pump for ${secs}s, ignoring the reservoir probe.` });
  revalidatePath(`/devices/${id}`);
}

export async function markChanged(id) {
  const user = await requireUser();
  const device = await ownedDevice(user.id, id);
  const db = createAdmin();
  await db
    .from("devices")
    .update({ water_since: device.is_wet ? new Date().toISOString() : null, last_alert_level: 0, risk: device.is_wet ? "safe" : "dry" })
    .eq("id", id);
  await db.from("events").insert({ device_id: id, kind: "changed", reason: "Marked as changed from the dashboard. Clock reset." });
  revalidatePath(`/devices/${id}`);
}

export async function releaseDevice(id) {
  const user = await requireUser();
  await ownedDevice(user.id, id);
  const db = createAdmin();
  await db.from("devices").update({ owner_id: null, name: null, pairing_code: code(6) }).eq("id", id);
  await db.from("events").insert({ device_id: id, kind: "released", reason: "Removed from the account. A new pairing code was made." });
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export async function updateSettings(formData) {
  const user = await requireUser();
  const scale = [1440, 2880, 8640].includes(Number(formData.get("time_scale"))) ? Number(formData.get("time_scale")) : 2880;
  await createAdmin()
    .from("profiles")
    .update({
      demo_mode: formData.get("demo_mode") === "on",
      time_scale: scale,
      simulate_rain: formData.get("simulate_rain") === "on",
      email_alerts: formData.get("email_alerts") === "on",
    })
    .eq("id", user.id);
  revalidatePath("/", "layout");
}

export async function linkTelegram() {
  const user = await requireUser();
  const token = code(16);
  await createAdmin().from("profiles").update({ telegram_link_token: token }).eq("id", user.id);
  const bot = process.env.TELEGRAM_BOT_USERNAME;
  if (!bot) return { error: "The Telegram bot is not set up yet." };
  return { url: `https://t.me/${bot}?start=${token}` };
}

export async function unlinkTelegram() {
  const user = await requireUser();
  await createAdmin().from("profiles").update({ telegram_chat_id: null, telegram_link_token: null }).eq("id", user.id);
  revalidatePath("/settings");
}
