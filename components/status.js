"use client";

import { hoursSitting, riskFor, RISK_LABEL, fmtDuration } from "@/lib/time";
import { useNow } from "./live";

export function RiskBadge({ risk }) {
  return <span className={`badge badge-${risk}`}>{RISK_LABEL[risk]}</span>;
}

export function useDeviceClock(device, profile) {
  const now = useNow(profile?.demo_mode ? 250 : 15000);
  const hours = hoursSitting(device, profile, now);
  const risk = riskFor(device, hours);
  return { hours, risk };
}

export function ThresholdBar({ device, hours }) {
  const isTray = device.type === "tray";
  const alert = Number(device.alert_hours);
  const danger = Number(device.danger_hours);
  const drain = Number(device.drain_hours);
  const max = Math.max(danger * 1.15, hours * 1.05, 1);
  const pct = (h) => `${Math.min(100, (h / max) * 100)}%`;
  const risk = riskFor(device, hours);
  const color = { dry: "var(--p-line)", safe: "var(--ok)", due: "var(--due)", danger: "var(--danger)" }[risk];
  const marks = isTray
    ? [{ h: drain, label: "Drain" }, { h: danger, label: "Risk" }]
    : [{ h: alert, label: "Change" }, { h: danger, label: "Risk" }];
  return (
    <div className="tbar" aria-label={`${fmtDuration(hours)} of ${fmtDuration(danger)} before breeding risk`}>
      <div className="tbar-track">
        <div className="tbar-fill" style={{ width: device.is_wet ? pct(hours) : "0%", background: color }} />
      </div>
      {marks.map((m) => (
        <div key={m.label} className="tbar-mark" style={{ left: pct(m.h) }} />
      ))}
      <div className="tbar-labels">
        {marks.map((m) => (
          <span key={m.label} style={{ left: pct(m.h) }}>
            {m.label} {fmtDuration(m.h)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Timer({ device, hours, big = false }) {
  if (!device.is_wet) {
    return (
      <div>
        <div className={`timer ${big ? "timer-big" : ""}`}>Dry</div>
        <div className="timer-label">No standing water</div>
      </div>
    );
  }
  return (
    <div>
      <div className={`timer ${big ? "timer-big" : ""}`}>{fmtDuration(hours)}</div>
      <div className="timer-label">Water has been sitting</div>
    </div>
  );
}
