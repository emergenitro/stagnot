import { NextResponse } from "next/server";
import { createAdmin } from "@/lib/supabase/admin";
import { authDevice } from "@/lib/device-auth";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "send JSON" }, { status: 400 });
  }
  const auth = await authDevice(request, body);
  if (auth.error) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  const device = auth.device;

  const db = createAdmin();
  const now = new Date().toISOString();
  const success = body.ok !== false;
  const { data: cmd } = await db
    .from("commands")
    .update({ status: success ? "done" : "failed", done_at: now })
    .eq("id", Number(body.command_id))
    .eq("device_id", device.id)
    .select("id, kind, arg")
    .maybeSingle();
  if (!cmd) return NextResponse.json({ ok: false, error: "no such command" }, { status: 404 });

  const why = body.error ? `: ${String(body.error).slice(0, 120)}` : ".";
  const events = [];

  if (cmd.kind === "drain") {
    if (!success) {
      events.push({ kind: "drain_failed", reason: `The tray reported the drain failed${why}` });
    } else {
      events.push({ kind: "drained", reason: "Valve opened. Tray drained into the sealed reservoir." });
      // Close the loop: send the drained water back up to the plant.
      if (device.has_pump && device.reservoir_wet !== false) {
        const secs = Number(device.pump_seconds) || 3;
        await db.from("commands").insert({ device_id: device.id, kind: "water", arg: secs, source: "auto" });
        events.push({ kind: "water_queued", reason: `Sending the drained water back to the plant: pump for ${secs}s.` });
      }
    }
  } else if (cmd.kind === "water" || cmd.kind === "water_force") {
    const err = String(body.error || "");
    if (success) {
      await db.from("devices").update({ last_watered_at: now, ...(err.includes("ran dry") ? { reservoir_wet: false } : {}) }).eq("id", device.id);
      events.push({
        kind: "watered",
        reason: err.includes("ran dry")
          ? `Watered the plant, but the reservoir ${err.replace("reservoir ", "")}, so the pump stopped early.`
          : `Pumped ${cmd.arg ?? "?"}s of water from the reservoir back to the plant${cmd.kind === "water_force" ? " (forced)" : ""}.`,
      });
    } else if (err.includes("reservoir empty")) {
      await db.from("devices").update({ reservoir_wet: false }).eq("id", device.id);
      events.push({ kind: "water_skipped", reason: "Skipped watering: the reservoir is empty, so the pump stayed off." });
    } else {
      events.push({ kind: "drain_failed", reason: `The pump reported a problem${why}` });
    }
  }

  if (events.length) await db.from("events").insert(events.map((e) => ({ device_id: device.id, ...e })));
  return NextResponse.json({ ok: true });
}
