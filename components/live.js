"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Re-renders the server data whenever the hub writes something this user can see.
export function LiveRefresh({ tables = ["devices", "events", "readings", "commands"] }) {
  const router = useRouter();
  const timer = useRef(null);
  const key = tables.join(",");
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`live-${key}-${Math.random().toString(36).slice(2)}`);
    for (const table of key.split(",")) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => router.refresh(), 250);
      });
    }
    channel.subscribe();
    // Fallback in case realtime drops: refresh every 20 s.
    const poll = setInterval(() => router.refresh(), 20000);
    return () => {
      clearTimeout(timer.current);
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [key, router]);
  return <span className="live-dot">Live</span>;
}

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
