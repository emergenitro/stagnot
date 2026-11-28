// Shared by server and client. All clocks are the hub's; demo mode speeds them up.

export function scaleFor(profile) {
  return profile?.demo_mode ? Math.max(1, Number(profile.time_scale) || 1) : 1;
}

export function hoursSitting(device, profile, now = Date.now()) {
  if (!device?.is_wet || !device.water_since) return 0;
  const ms = now - new Date(device.water_since).getTime();
  return Math.max(0, (ms / 3_600_000) * scaleFor(profile));
}

export function riskFor(device, hours) {
  if (!device?.is_wet) return "dry";
  if (hours >= Number(device.danger_hours)) return "danger";
  if (hours >= Number(device.alert_hours)) return "due";
  return "safe";
}

export const RISK_LEVEL = { dry: 0, safe: 0, due: 1, danger: 2 };

export const RISK_LABEL = {
  dry: "Dry",
  safe: "Safe",
  due: "Change due",
  danger: "Breeding risk",
};

export function fmtDuration(hours) {
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 24) return `${hours.toFixed(1)} h`;
  const d = (hours / 24).toFixed(1);
  return `${d} ${d === "1.0" ? "day" : "days"}`;
}
