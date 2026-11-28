import { createAdmin } from "./supabase/admin";
import { sha256, safeEqual, code } from "./util";

const ID_RE = /^[A-Za-z0-9_-]{3,40}$/;

// Finds the device and checks its key. Unknown ids register themselves (unclaimed) on first contact.
export async function authDevice(request, body, { register = false } = {}) {
  const id = String(body?.device_id || "").trim();
  const key = request.headers.get("x-device-key") || body?.key || "";
  if (!ID_RE.test(id)) return { error: "device_id must be 3-40 letters, numbers, - or _", status: 400 };
  if (String(key).length < 8) return { error: "send the device key in x-device-key (8+ characters)", status: 401 };

  const db = createAdmin();
  const { data: device } = await db.from("devices").select("*").eq("id", id).maybeSingle();

  if (!device) {
    if (!register) return { error: "unknown device", status: 404 };
    const type = body?.type === "tray" ? "tray" : "vase";
    for (let i = 0; i < 5; i++) {
      const { data, error } = await db
        .from("devices")
        .insert({ id, secret_hash: sha256(key), type, pairing_code: code(6) })
        .select("*")
        .single();
      if (!error) {
        await db.from("events").insert({ device_id: id, kind: "registered", reason: `New ${type} came online. Waiting to be claimed.` });
        return { device: data, created: true };
      }
      if (error.code !== "23505" || !String(error.message).includes("pairing")) {
        return { error: "could not register device", status: 500 };
      }
    }
    return { error: "could not register device", status: 500 };
  }

  if (!safeEqual(device.secret_hash, sha256(key))) return { error: "wrong device key", status: 401 };
  return { device };
}
