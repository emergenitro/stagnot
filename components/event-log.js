"use client";

import { EVENT_ICON, DotIcon } from "./icons";
import { useNow } from "./live";
import { ago } from "./device-card";

export function EventLog({ events, names }) {
  const now = useNow(10000);
  if (!events?.length) return <p className="muted small">Nothing yet. Decisions show up here as they happen.</p>;
  return (
    <ul className="log">
      {events.map((e) => {
        const Icon = EVENT_ICON[e.kind] || DotIcon;
        return (
          <li key={e.id} className={`k-${e.kind}`}>
            <span className="dot"><Icon /></span>
            <div>
              <p>
                {names && <span className="who">{names[e.device_id] || e.device_id}: </span>}
                {e.reason}
              </p>
              <time dateTime={e.created_at} title={new Date(e.created_at).toLocaleString("en-SG")}>
                {ago(e.created_at, now)}
              </time>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
