"use client";

import { useEffect, useRef, useState } from "react";

// Saves the settings form as soon as a switch or select changes.
export function AutoSubmit() {
  const ref = useRef(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onChange = () => {
      form.requestSubmit();
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    };
    form.addEventListener("change", onChange);
    return () => form.removeEventListener("change", onChange);
  }, []);
  return (
    <span ref={ref} className="small muted" aria-live="polite" style={{ minHeight: 0, height: 0, overflow: "visible" }}>
      {saved ? "Saved" : ""}
    </span>
  );
}
