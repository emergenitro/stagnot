"use client";

import { useActionState } from "react";

export function DeviceSettings({ device, action }) {
  const [state, formAction, pending] = useActionState(action, null);
  const isTray = device.type === "tray";
  return (
    <form action={formAction} className="form-grid">
      <div className="field">
        <label htmlFor="name">Name</label>
        <input id="name" name="name" className="input" defaultValue={device.name || ""} maxLength={40} />
      </div>
      <div className="form-row">
        {!isTray && (
          <div className="field">
            <label htmlFor="alert_hours">Remind after (h)</label>
            <input id="alert_hours" name="alert_hours" type="number" min="1" step="1" className="input" defaultValue={device.alert_hours} />
          </div>
        )}
        {isTray && (
          <div className="field">
            <label htmlFor="drain_hours">Drain after (h)</label>
            <input id="drain_hours" name="drain_hours" type="number" min="1" step="1" className="input" defaultValue={device.drain_hours} />
          </div>
        )}
        {isTray && device.has_pump && (
          <div className="field">
            <label htmlFor="pump_seconds">Pump dose (s)</label>
            <input id="pump_seconds" name="pump_seconds" type="number" min="0.5" max="15" step="0.1" className="input" defaultValue={device.pump_seconds} />
          </div>
        )}
        <div className="field">
          <label htmlFor="danger_hours">Risk after (h)</label>
          <input id="danger_hours" name="danger_hours" type="number" min="1" step="1" className="input" defaultValue={device.danger_hours} />
        </div>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        NEA advises clearing vases and plant plates on alternate days, so 48 h is the default. An egg takes about a week to become a biting adult.
        {isTray && device.has_pump && " The pump dose shrinks on its own if watering keeps running through to the plate."}
      </p>
      {state?.ok && <div className="msg msg-ok">{state.ok}</div>}
      <div>
        <button className="btn btn-ghost" disabled={pending}>{pending ? "Saving..." : "Save settings"}</button>
      </div>
    </form>
  );
}
