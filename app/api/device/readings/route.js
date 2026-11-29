import { NextResponse } from "next/server";
import { createAdmin } from "@/lib/supabase/admin";
import { authDevice } from "@/lib/device-auth";
import { think } from "@/lib/brain";

const truthy = (v) => v === true || v === 1 || v === "1" || v === "true" || v === "wet";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "send JSON" }, { status: 400 });
  }
  if (!("water" in (body || {}))) {
    return NextResponse.json({ ok: false, error: "missing water (true or false)" }, { status: 400 });
  }

  const auth = await authDevice(request, body, { register: true });
  if (auth.error) return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  const { device } = auth;

  const level = Number.isFinite(Number(body.level)) && body.level !== null && body.level !== "" ? Number(body.level) : null;
  const raw = Number.isInteger(Number(body.raw)) && body.raw !== null && body.raw !== "" ? Number(body.raw) : null;
  // The ESP32 has no real clock: its timestamp is kept for reference only when it looks like a real date.
  const ts = body.timestamp ? new Date(typeof body.timestamp === "number" && body.timestamp < 1e12 ? body.timestamp * 1000 : body.timestamp) : null;
  const deviceTs = ts && ts.getFullYear() > 2020 ? ts.toISOString() : null;

  const reading = { device_id: device.id, wet: truthy(body.water), level, raw, device_ts: deviceTs };
  await createAdmin().from("readings").insert(reading);

  const result = await think(device, reading, {
    pump: typeof body.pump === "boolean" ? body.pump : undefined,
    reservoir: typeof body.reservoir === "boolean" ? body.reservoir : undefined,
  });

  return NextResponse.json({
    ok: true,
    claimed: !!device.owner_id,
    ...(device.owner_id ? {} : { pairing_code: device.pairing_code }),
    ...result,
  });
}
