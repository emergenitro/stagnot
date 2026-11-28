import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { hoursSitting, riskFor } from "@/lib/time";
import { DeviceCard } from "@/components/device-card";
import { EventLog } from "@/components/event-log";
import { LiveRefresh } from "@/components/live";
import { Logo } from "@/components/icons";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const { supabase, user } = await getUser();
  const [{ data: profile }, { data: devices }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("devices").select("*").eq("owner_id", user.id).order("created_at"),
  ]);
  const list = devices || [];
  const ids = list.map((d) => d.id);
  const { data: events } = ids.length
    ? await supabase.from("events").select("*").in("device_id", ids).order("created_at", { ascending: false }).limit(14)
    : { data: [] };

  const risks = list.map((d) => riskFor(d, hoursSitting(d, profile)));
  const count = (r) => risks.filter((x) => x === r).length;
  const names = Object.fromEntries(list.map((d) => [d.id, d.name || d.id]));

  return (
    <>
      <div className="page-head" data-enter>
        <div>
          <h1>Your water spots</h1>
          <p>Every vase and tray, how long its water has sat, and what Stagnot decided to do about it.</p>
        </div>
        <LiveRefresh />
      </div>

      {list.length === 0 ? (
        <div className="card empty" data-enter="2">
          <div className="ring"><Logo size={48} /></div>
          <h2>No devices yet</h2>
          <p>Power on a Stagnot sensor. It shows a 6-character pairing code in the serial monitor. Enter it to add the device here.</p>
          <Link href="/pair" className="btn btn-primary">Add a device</Link>
        </div>
      ) : (
        <>
          <div className="stat-row" data-enter="2">
            <div className="stat"><b>{list.length}</b><span>Devices</span></div>
            <div className="stat"><b style={{ color: "var(--ok)" }}>{count("safe") + count("dry")}</b><span>Safe or dry</span></div>
            <div className="stat"><b style={{ color: "var(--due)" }}>{count("due")}</b><span>Change due</span></div>
            <div className="stat"><b style={{ color: "var(--danger)" }}>{count("danger")}</b><span>Breeding risk</span></div>
          </div>
          <div className="split">
            <div className="grid grid-cards" data-enter="3">
              {list.map((d) => (
                <DeviceCard key={d.id} device={d} profile={profile} />
              ))}
            </div>
            <section className="card" data-enter="3">
              <div className="card-head">
                <h2>Decisions</h2>
              </div>
              <EventLog events={events} names={names} />
            </section>
          </div>
        </>
      )}
    </>
  );
}
