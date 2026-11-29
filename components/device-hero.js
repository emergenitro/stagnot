"use client";

import { RiskBadge, ThresholdBar, Timer, useDeviceClock } from "./status";
import { TrayIcon, VaseIcon } from "./icons";
import { ago } from "./device-card";
import { useNow } from "./live";
import { fmtInterval } from "@/lib/time";

export function DeviceHero({ device, profile, pending, children }) {
  const { hours, risk } = useDeviceClock(device, profile);
  const now = useNow(5000);
  const Icon = device.type === "tray" ? TrayIcon : VaseIcon;
  const offline = !device.last_seen || now - new Date(device.last_seen).getTime() > (profile?.demo_mode ? 60_000 : 20 * 60_000);
  return (
    <section className="card" data-enter="2">
      <div className="card-head">
        <span className="device-card type" style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "var(--p-muted)", fontSize: 13 }}>
          <Icon /> {device.type === "tray" ? "Self-draining tray" : "Vase watcher"}
        </span>
        <RiskBadge risk={risk} />
      </div>
      <Timer device={device} hours={hours} big />
      <ThresholdBar device={device} hours={hours} />
      {pending > 0 && (
        <div className="msg msg-ok" style={{ marginTop: 16 }}>
          Drain queued. The tray opens its valve on its next check-in.
        </div>
      )}
      <div className="meta-row" style={{ alignItems: "center", flexWrap: "wrap" }}>
        <span>
          {offline ? "Offline, last" : "Online, checked in"} {ago(device.last_seen, now)}
          {device.last_level != null && <> · level {Number(device.last_level).toFixed(0)}%</>}
          {device.has_pump && device.reservoir_wet != null && <> · reservoir {device.reservoir_wet ? "has water" : "empty"}</>}
          {device.has_pump && device.water_every_hours != null && <> · waters every {fmtInterval(device.water_every_hours)}</>}
        </span>
        <div style={{ display: "flex", gap: 8 }}>{children}</div>
      </div>
    </section>
  );
}
