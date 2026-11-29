import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { drainNow, forceWater, markChanged, releaseDevice, updateDevice, waterNow } from "../../actions";
import { DeviceHero } from "@/components/device-hero";
import { EventLog } from "@/components/event-log";
import { WaterChart } from "@/components/water-chart";
import { DeviceSettings } from "@/components/device-settings";
import { LiveRefresh } from "@/components/live";

export async function generateMetadata({ params }) {
  const { id } = await params;
  return { title: decodeURIComponent(id) };
}

export default async function DevicePage({ params }) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const { supabase, user } = await getUser();
  const { data: device } = await supabase.from("devices").select("*").eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (!device) notFound();

  const [{ data: profile }, { data: events }, { data: readings }, { count: pending }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("events").select("*").eq("device_id", id).order("created_at", { ascending: false }).limit(40),
    supabase.from("readings").select("wet, level, created_at").eq("device_id", id).order("created_at", { ascending: false }).limit(200),
    supabase.from("commands").select("id", { count: "exact", head: true }).eq("device_id", id).eq("kind", "drain").in("status", ["pending", "sent"]),
  ]);

  const isTray = device.type === "tray";

  return (
    <>
      <div className="page-head" data-enter>
        <div>
          <p className="small" style={{ margin: "0 0 6px" }}>
            <Link href="/dashboard" className="muted">Dashboard</Link> <span className="muted">/</span>{" "}
            <span className="mono muted">{device.id}</span>
          </p>
          <h1>{device.name || device.id}</h1>
        </div>
        <LiveRefresh />
      </div>

      <div className="split">
        <div className="stack">
          <DeviceHero device={device} profile={profile} pending={pending || 0}>
            {isTray ? (
              <>
                {device.has_pump && (
                  <>
                    <form action={forceWater.bind(null, device.id)}>
                      <button className="btn btn-dashed btn-sm" title="Pumps even if the reservoir probe reads empty">Force water</button>
                    </form>
                    <form action={waterNow.bind(null, device.id)}>
                      <button className="btn btn-ghost btn-sm">Water plant</button>
                    </form>
                  </>
                )}
                <form action={drainNow.bind(null, device.id)}>
                  <button className="btn btn-primary btn-sm">Drain now</button>
                </form>
              </>
            ) : (
              <form action={markChanged.bind(null, device.id)}>
                <button className="btn btn-ghost btn-sm">I changed the water</button>
              </form>
            )}
          </DeviceHero>

          <section className="card" data-enter="3">
            <div className="card-head"><h2>Water history</h2></div>
            <WaterChart readings={readings} />
          </section>

          <section className="card" data-enter="3">
            <div className="card-head"><h2>Settings</h2></div>
            <DeviceSettings device={device} action={updateDevice.bind(null, device.id)} />
          </section>
        </div>

        <div className="stack">
          <section className="card" data-enter="3">
            <div className="card-head"><h2>Decision log</h2></div>
            <EventLog events={events} />
          </section>
          <section className="card" data-enter="3">
            <div className="card-head"><h2>Remove device</h2></div>
            <p className="small muted" style={{ marginTop: 0 }}>
              Frees it for another account. Its history stays with the device.
            </p>
            <form action={releaseDevice.bind(null, device.id)}>
              <button className="btn btn-danger btn-sm">Remove from my account</button>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}
