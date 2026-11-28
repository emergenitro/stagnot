// Wet/dry history as a step band, plus the water level line when the sensor reports one.
export function WaterChart({ readings }) {
  const pts = [...(readings || [])].reverse();
  if (pts.length < 2) return <p className="muted small">Not enough readings yet.</p>;
  const W = 600, H = 140, P = 4;
  const t0 = new Date(pts[0].created_at).getTime();
  const t1 = new Date(pts[pts.length - 1].created_at).getTime();
  const x = (t) => P + ((new Date(t).getTime() - t0) / Math.max(1, t1 - t0)) * (W - P * 2);
  let band = "";
  pts.forEach((r, i) => {
    const next = pts[i + 1];
    if (r.wet && next) band += `M${x(r.created_at)},${H - P} V${P + 30} H${x(next.created_at)} V${H - P} Z `;
  });
  const lv = pts.filter((r) => r.level != null);
  const line = lv.length > 1
    ? lv.map((r, i) => `${i ? "L" : "M"}${x(r.created_at)},${H - P - (Math.min(100, Math.max(0, r.level)) / 100) * (H - P * 2 - 30)}`).join(" ")
    : "";
  const fmt = (t) => new Date(t).toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" });
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Water history">
        <line x1={P} x2={W - P} y1={H - P} y2={H - P} stroke="var(--p-line)" />
        <path d={band} fill="var(--p-accent-soft)" />
        {line && <path d={line} fill="none" stroke="var(--p-accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="chart-legend">
        <span><i style={{ background: "var(--p-accent-soft)" }} />Water present</span>
        {line && <span><i style={{ background: "var(--p-accent)" }} />Level</span>}
        <span style={{ marginLeft: "auto" }} className="mono">{fmt(pts[0].created_at)} to {fmt(pts[pts.length - 1].created_at)}</span>
      </div>
    </>
  );
}
