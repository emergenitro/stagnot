import { getUser } from "@/lib/supabase/server";
import { updateSettings, unlinkTelegram } from "../actions";
import { TelegramLink } from "./telegram-link";
import { AutoSubmit } from "./auto-submit";

export const metadata = { title: "Settings" };

function Switch({ name, checked, label }) {
  return (
    <span className="switch">
      <input type="checkbox" name={name} defaultChecked={checked} aria-label={label} />
      <span />
    </span>
  );
}

export default async function SettingsPage() {
  const { supabase, user } = await getUser();
  const { data: p } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  return (
    <>
      <div className="page-head" data-enter>
        <div>
          <h1>Settings</h1>
          <p>Where alerts go, and the demo controls for showing Stagnot off.</p>
        </div>
      </div>

      <div className="split">
        <form action={updateSettings} className="stack">
          <AutoSubmit />
          <section className="card" data-enter="2">
            <div className="card-head"><h2>Demo mode</h2></div>
            <div className="toggle">
              <div>
                <h3>Speed up time</h3>
                <p>Clocks run fast so a two-day wait plays out in a minute. Devices check in every 5 seconds.</p>
              </div>
              <Switch name="demo_mode" checked={p?.demo_mode} label="Speed up time" />
            </div>
            <div className="toggle">
              <div>
                <h3>Speed</h3>
                <p>How long one day lasts in demo mode.</p>
              </div>
              <select name="time_scale" className="input" style={{ width: 150 }} defaultValue={String(p?.time_scale ?? 2880)}>
                <option value="8640">1 day = 10 s</option>
                <option value="2880">1 day = 30 s</option>
                <option value="1440">1 day = 60 s</option>
              </select>
            </div>
            <div className="toggle">
              <div>
                <h3>Pretend it is raining</h3>
                <p>Trays hold off draining while it rains. Turn this on to show that without waiting for real rain.</p>
              </div>
              <Switch name="simulate_rain" checked={p?.simulate_rain} label="Pretend it is raining" />
            </div>
          </section>

          <section className="card" data-enter="3">
            <div className="card-head"><h2>Email alerts</h2></div>
            <div className="toggle">
              <div>
                <h3>Email me</h3>
                <p>Alerts go to {user.email}.</p>
              </div>
              <Switch name="email_alerts" checked={p?.email_alerts} label="Email alerts" />
            </div>
          </section>
        </form>

        <div className="stack">
          <section className="card" data-enter="3">
            <div className="card-head"><h2>Telegram</h2></div>
            {p?.telegram_chat_id ? (
              <>
                <p className="small" style={{ marginTop: 0 }}>Linked. Alerts arrive in Telegram, and <code>/status</code> lists every device.</p>
                <form action={unlinkTelegram}>
                  <button className="btn btn-ghost btn-sm">Unlink Telegram</button>
                </form>
              </>
            ) : (
              <TelegramLink />
            )}
          </section>
          <section className="card" data-enter="3">
            <div className="card-head"><h2>Account</h2></div>
            <p className="small muted" style={{ marginTop: 0 }}>Signed in as {user.email}</p>
            <form action="/api/auth/signout" method="post">
              <button className="btn btn-ghost btn-sm">Sign out</button>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}
