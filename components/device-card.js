"use client";

import Link from "next/link";
import { RiskBadge, ThresholdBar, Timer, useDeviceClock } from "./status";
import { TrayIcon, VaseIcon } from "./icons";
import { useNow } from "./live";

export function ago(iso, now) {
  if (!iso) return "never";
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.round(s)}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export function DeviceCard({ device, profile }) {
  const { hours, risk } = useDeviceClock(device, profile);
  const now = useNow(5000);
  const Icon = device.type === "tray" ? TrayIcon : VaseIcon;
  return (
    <Link href={`/devices/${encodeURIComponent(device.id)}`} className="card device-card">
      <div className="card-head" style={{ marginBottom: 0 }}>
        <span className="type">
          <Icon /> {device.type === "tray" ? "Self-draining tray" : "Vase watcher"}
        </span>
        <RiskBadge risk={risk} />
      </div>
      <div className="name">{device.name || device.id}</div>
      <Timer device={device} hours={hours} />
      <ThresholdBar device={device} hours={hours} />
      <div className="meta-row">
        <span className="mono">{device.id}</span>
        <span>Checked in {ago(device.last_seen, now)}</span>
      </div>
    </Link>
  );
}
