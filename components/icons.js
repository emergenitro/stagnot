export function Logo({ size = 26, inverted = false }) {
  const ink = inverted ? "#f7f9fa" : "#1f3038";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14.5" fill="none" stroke={ink} strokeOpacity="0.25" />
      <circle cx="16" cy="16" r="9.5" fill="none" stroke={ink} strokeOpacity="0.5" />
      <path d="M16 8.5c2.9 3.3 4.6 5.8 4.6 8a4.6 4.6 0 1 1-9.2 0c0-2.2 1.7-4.7 4.6-8Z" fill="#0d7480" />
      <path d="M9 9l14 14" stroke={inverted ? "#1f3038" : "#f7f9fa"} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M9 9l14 14" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

const base = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };

export const VaseIcon = (p) => (
  <svg {...base} {...p}><path d="M9 3h6M10 3c0 3-4 5-4 10a6 6 0 0 0 12 0c0-5-4-7-4-10" /><path d="M7 13h10" /></svg>
);
export const TrayIcon = (p) => (
  <svg {...base} {...p}><path d="M3 14h18l-2 5H5l-2-5Z" /><path d="M8 14V9a4 4 0 0 1 8 0v5" /><path d="M12 17v4" /></svg>
);
export const DropIcon = (p) => (
  <svg {...base} {...p}><path d="M12 3c3.5 4 6 7.2 6 10a6 6 0 1 1-12 0c0-2.8 2.5-6 6-10Z" /></svg>
);
export const BellIcon = (p) => (
  <svg {...base} {...p}><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z" /><path d="M10 21h4" /></svg>
);
export const ArrowDownIcon = (p) => (
  <svg {...base} {...p}><path d="M12 4v14M6 12l6 6 6-6" /></svg>
);
export const CloudIcon = (p) => (
  <svg {...base} {...p}><path d="M7 17a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6 1.5A3.5 3.5 0 0 1 17 17H7Z" /><path d="M9 20l-1 2M13 20l-1 2M17 20l-1 2" /></svg>
);
export const ResetIcon = (p) => (
  <svg {...base} {...p}><path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.6" /><path d="M4 4v4.6h4.6" /></svg>
);
export const DotIcon = (p) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="3" fill="currentColor" /></svg>
);
export const SunIcon = (p) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
);

export const EVENT_ICON = {
  detected: DropIcon,
  changed: ResetIcon,
  dried: SunIcon,
  alert: BellIcon,
  drain_queued: ArrowDownIcon,
  drained: ArrowDownIcon,
  drain_failed: BellIcon,
  rain_hold: CloudIcon,
  water_queued: DropIcon,
  watered: DropIcon,
  water_adjusted: ResetIcon,
  water_skipped: BellIcon,
  reservoir_empty: BellIcon,
  reservoir_filled: DropIcon,
};
