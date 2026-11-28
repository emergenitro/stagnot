"use client";

import { useActionState } from "react";
import { claimDevice } from "../actions";

export function PairForm() {
  const [state, action, pending] = useActionState(claimDevice, null);
  return (
    <form action={action} className="form-grid">
      <div className="field">
        <label htmlFor="pairing_code">Pairing code</label>
        <input id="pairing_code" name="pairing_code" className="input code" maxLength={6} autoComplete="off" required autoFocus />
      </div>
      <div className="field">
        <label htmlFor="name">Name</label>
        <input id="name" name="name" className="input" placeholder="Kitchen vase" maxLength={40} required />
      </div>
      <div className="field">
        <label htmlFor="type">Type</label>
        <select id="type" name="type" className="input" defaultValue="vase">
          <option value="vase">Vase watcher: alerts only</option>
          <option value="tray">Self-draining tray: drains itself</option>
        </select>
      </div>
      {state?.error && <div className="msg msg-error" role="alert">{state.error}</div>}
      <button className="btn btn-primary btn-block" disabled={pending}>{pending ? "Adding..." : "Add device"}</button>
    </form>
  );
}
