// Nearest-station rainfall from data.gov.sg (5-minute totals, mm).
const URL_RAIN = "https://api-open.data.gov.sg/v2/real-time/api/rainfall";
const HOME = {
  lat: Number(process.env.RAIN_LAT || 1.3413),
  lng: Number(process.env.RAIN_LNG || 103.9638),
};

export async function rainNow() {
  try {
    const res = await fetch(URL_RAIN, { signal: AbortSignal.timeout(3500), cache: "no-store" });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const { data } = await res.json();
    const reading = data.readings?.[0];
    let best = null;
    for (const s of data.stations || []) {
      const d = (s.location.latitude - HOME.lat) ** 2 + (s.location.longitude - HOME.lng) ** 2;
      if (!best || d < best.d) best = { d, s };
    }
    const mm = reading?.data?.find((r) => r.stationId === best?.s.id)?.value ?? 0;
    return { ok: true, raining: mm > 0, mm, station: best?.s.name ?? "nearest station" };
  } catch (e) {
    return { ok: false, raining: false, mm: 0, station: null, error: String(e.message || e) };
  }
}
