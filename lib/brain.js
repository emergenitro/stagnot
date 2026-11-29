import { createAdmin } from "./supabase/admin";
import { hoursSitting, riskFor, RISK_LEVEL, fmtDuration, fmtInterval, scaleFor } from "./time";
import { rainNow } from "./rain";
import { alertOwner } from "./notify";

// A dry spell shorter than this (real minutes) followed by water reads as "someone changed the water".
const CHANGE_WINDOW_MIN = 15;

async function log(db, deviceId, kind, reason) {
  await db.from("events").insert({ device_id: deviceId, kind, reason });
}

/**
 * Runs on every reading. Updates the device's state, logs every decision with its reason,
 * alerts the owner and queues a drain on a tray when it is due. Returns the command to send back.
 */
export async function think(device, reading, extra = {}) {
  const db = createAdmin();
  const now = new Date();
  const nowMs = now.getTime();

  let profile = null;
  if (device.owner_id) {
    const { data } = await db.from("profiles").select("*").eq("id", device.owner_id).maybeSingle();
    profile = data;
  }

  const patch = { last_seen: now.toISOString(), last_level: reading.level ?? null };
  if (typeof extra.pump === "boolean" && extra.pump !== device.has_pump) patch.has_pump = extra.pump;
  if (typeof extra.reservoir === "boolean" && extra.reservoir !== device.reservoir_wet) {
    patch.reservoir_wet = extra.reservoir;
    if (device.reservoir_wet !== null && device.reservoir_wet !== undefined) {
      await log(db, device.id, extra.reservoir ? "reservoir_filled" : "reservoir_empty",
        extra.reservoir ? "Reservoir has water again." : "Reservoir is empty. Watering is paused until it has water.");
    }
  }
  const reservoirEmpty = (patch.reservoir_wet ?? device.reservoir_wet) === false;
  const wet = !!reading.wet;
  const isTray = device.type === "tray";
  const label = isTray ? "tray" : "vase";

  // 1. State changes.
  if (wet && !device.is_wet) {
    const dryMin = device.dry_since ? (nowMs - new Date(device.dry_since).getTime()) / 60000 : Infinity;
    patch.is_wet = true;
    patch.water_since = now.toISOString();
    patch.last_alert_level = 0;
    const sinceWaterMs = device.last_watered_at ? nowMs - new Date(device.last_watered_at).getTime() : Infinity;
    const overflowWindowMs = (scaleFor(profile) > 1 ? 2 : 20) * 60000;
    if (isTray && device.has_pump && sinceWaterMs < overflowWindowMs) {
      const next = Math.max(1, Math.round(Number(device.pump_seconds) * 0.7 * 10) / 10);
      patch.pump_seconds = next;
      await log(
        db,
        device.id,
        "water_adjusted",
        `Water ran through to the plate ${Math.round(sinceWaterMs / 1000)}s after watering, so the plant had enough. Next dose cut from ${device.pump_seconds}s to ${next}s.`
      );
    }
    if (!isTray && dryMin < CHANGE_WINDOW_MIN) {
      await log(db, device.id, "changed", "Water was emptied and refilled. Clock reset.");
    } else {
      await log(db, device.id, "detected", `Water detected in the ${label}. Clock started.`);
    }
  } else if (!wet && device.is_wet) {
    const sat = hoursSitting(device, profile, nowMs);
    patch.is_wet = false;
    patch.water_since = null;
    patch.dry_since = now.toISOString();
    patch.last_alert_level = 0;
    await log(
      db,
      device.id,
      "dried",
      isTray ? `Tray is dry after ${fmtDuration(sat)}.` : `Vase emptied after ${fmtDuration(sat)}.`
    );
  }

  const state = { ...device, ...patch };
  const hours = hoursSitting(state, profile, nowMs);
  const risk = riskFor(state, hours);
  patch.risk = risk;

  // 2. Alerts, once per level.
  const level = RISK_LEVEL[risk];
  const lastLevel = patch.last_alert_level ?? device.last_alert_level;
  const alertable = isTray ? risk === "danger" : level > 0;
  if (alertable && level > lastLevel) {
    patch.last_alert_level = level;
    const headline = risk === "danger" ? "breeding risk" : "change the water";
    const detail =
      risk === "danger"
        ? `Water has sat for ${fmtDuration(hours)}. Aedes larvae could already be growing. ${isTray ? "The tray could not drain itself, check the valve." : "Empty and refill it now."}`
        : `Water has sat for ${fmtDuration(hours)}. NEA advises changing vase water on alternate days.`;
    await log(db, device.id, "alert", `Alert sent: ${detail}`);
    await alertOwner(profile, state, headline, detail);
  }

  // 3. Trays drain themselves. A drain the tray never confirmed within 2 minutes counts as failed.
  if (isTray) {
    const stale = new Date(nowMs - 120000).toISOString();
    const { data: lost } = await db
      .from("commands")
      .update({ status: "failed" })
      .eq("device_id", device.id)
      .eq("status", "sent")
      .lt("sent_at", stale)
      .select("id");
    if (lost?.length) await log(db, device.id, "drain_failed", "The tray never confirmed the last command. Will try again.");
  }
  if (isTray && state.is_wet && hours >= Number(device.drain_hours)) {
    const { data: open } = await db
      .from("commands")
      .select("id")
      .eq("device_id", device.id)
      .eq("kind", "drain")
      .in("status", ["pending", "sent"])
      .limit(1);
    if (!open?.length) {
      const rain = profile?.simulate_rain
        ? { ok: true, raining: true, mm: 0.6, station: "simulated" }
        : await rainNow();
      if (rain.raining) {
        const holdGapMs = (scaleFor(profile) > 1 ? 2 : 30) * 60000;
        const last = device.last_rain_hold_at ? new Date(device.last_rain_hold_at).getTime() : 0;
        if (nowMs - last > holdGapMs) {
          patch.last_rain_hold_at = now.toISOString();
          await log(
            db,
            device.id,
            "rain_hold",
            `Drain due after ${fmtDuration(hours)}, but it is raining (${rain.mm} mm in 5 min at ${rain.station}). Waiting for it to stop.`
          );
        }
      } else {
        await db.from("commands").insert({ device_id: device.id, kind: "drain", source: "auto" });
        await log(
          db,
          device.id,
          "drain_queued",
          `Water sat for ${fmtDuration(hours)} and it is not raining${rain.ok ? "" : " (rain data unavailable)"}. Draining the tray.`
        );
      }
    }
  }

  // 4. Scheduled watering from the reservoir.
  const every = device.water_every_hours != null ? Number(device.water_every_hours) : null;
  if (isTray && (patch.has_pump ?? device.has_pump) && every > 0) {
    const since = device.last_watered_at
      ? ((nowMs - new Date(device.last_watered_at).getTime()) / 3_600_000) * scaleFor(profile)
      : Infinity;
    if (since >= every && reservoirEmpty) {
      const lastSkip = device.last_reservoir_skip_at ? new Date(device.last_reservoir_skip_at).getTime() : 0;
      if (nowMs - lastSkip > (scaleFor(profile) > 1 ? 2 : 60) * 60000) {
        patch.last_reservoir_skip_at = now.toISOString();
        await log(db, device.id, "water_skipped", `Watering due (every ${fmtInterval(every)}), but the reservoir is empty. Skipping instead of running the pump dry.`);
      }
    } else if (since >= every) {
      const { data: openWater } = await db
        .from("commands")
        .select("id")
        .eq("device_id", device.id)
        .eq("kind", "water")
        .in("status", ["pending", "sent"])
        .limit(1);
      if (!openWater?.length) {
        const rain = profile?.simulate_rain
          ? { ok: true, raining: true, mm: 0.6, station: "simulated" }
          : await rainNow();
        if (rain.raining) {
          const holdGapMs = (scaleFor(profile) > 1 ? 2 : 30) * 60000;
          const last = device.last_rain_hold_at ? new Date(device.last_rain_hold_at).getTime() : 0;
          if (nowMs - last > holdGapMs) {
            patch.last_rain_hold_at = now.toISOString();
            await log(db, device.id, "rain_hold", `Watering due (every ${fmtInterval(every)}), but it is raining (${rain.mm} mm in 5 min at ${rain.station}). Skipping for now.`);
          }
        } else {
          const secs = Number(patch.pump_seconds ?? device.pump_seconds) || 3;
          await db.from("commands").insert({ device_id: device.id, kind: "water", arg: secs, source: "schedule" });
          await log(
            db,
            device.id,
            "water_queued",
            device.last_watered_at
              ? `Scheduled watering: last watered ${fmtDuration(since)} ago, set to every ${fmtInterval(every)}. Pumping ${secs}s.`
              : `Scheduled watering (every ${fmtInterval(every)}), first run. Pumping ${secs}s.`
          );
        }
      }
    }
  }

  await db.from("devices").update(patch).eq("id", device.id);

  // 5. Hand back the oldest pending command.
  const { data: cmds } = await db
    .from("commands")
    .select("id, kind, arg")
    .eq("device_id", device.id)
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(1);
  const command = cmds?.[0] ?? null;
  if (command) {
    await db.from("commands").update({ status: "sent", sent_at: now.toISOString() }).eq("id", command.id);
  }

  return {
    risk,
    hours: Math.round(hours * 100) / 100,
    command,
    next_check_sec: profile?.demo_mode ? 5 : 300,
  };
}
