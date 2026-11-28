"use client";

import { useState } from "react";
import { linkTelegram } from "../actions";

export function TelegramLink() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    const res = await linkTelegram();
    setState(res);
    setBusy(false);
    if (res?.url) window.open(res.url, "_blank", "noopener");
  }
  return (
    <>
      <p className="small muted" style={{ marginTop: 0 }}>Get alerts on your phone. Opens the Stagnot bot, then tap Start.</p>
      {state?.error && <div className="msg msg-error" style={{ marginBottom: 12 }}>{state.error}</div>}
      {state?.url && (
        <p className="small">
          Did not open? <a href={state.url} target="_blank" rel="noopener noreferrer">Open the bot</a>, then refresh this page once linked.
        </p>
      )}
      <button className="btn btn-primary btn-sm" onClick={go} disabled={busy}>{busy ? "Making link..." : "Link Telegram"}</button>
    </>
  );
}
