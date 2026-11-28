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

  const db = createAdmin();
  const id = Number(body.command_id);
  const success = body.ok !== false;
  const { data: cmd } = await db
    .from("commands")
    .update({ status: success ? "done" : "failed", done_at: new Date().toISOString() })
    .eq("id", id)
    .eq("device_id", auth.device.id)
    .select("id, kind")
    .maybeSingle();
  if (!cmd) return NextResponse.json({ ok: false, error: "no such command" }, { status: 404 });

  await db.from("events").insert({
    device_id: auth.device.id,
    kind: success ? "drained" : "drain_failed",
    reason: success
      ? "Valve opened. Tray drained into the sealed reservoir."
      : `The tray reported the drain failed${body.error ? `: ${String(body.error).slice(0, 120)}` : "."}`,
  });
  return NextResponse.json({ ok: true });
}
