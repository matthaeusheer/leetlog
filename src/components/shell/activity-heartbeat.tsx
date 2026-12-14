"use client";

import { useEffect } from "react";
import { HEARTBEAT_MS, shouldPing } from "@/lib/activity/heartbeat";
import { createClient } from "@/lib/supabase/client";

const INPUT_EVENTS = ["pointerdown", "keydown", "scroll", "touchstart", "wheel"] as const;

/** Records Minutes in app and Visits (ADR 0026): on open, each used visible minute, on return. */
export function ActivityHeartbeat() {
  useEffect(() => {
    const supabase = createClient();
    let lastInputAt: number | null = null;

    const ping = () => {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      // Best effort: a lost Minute is not worth an error.
      supabase.rpc("record_activity", { p_tz: tz }).then(
        () => undefined,
        () => undefined,
      );
    };
    const onInput = () => {
      lastInputAt = Date.now();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") ping();
    };
    const tick = () => {
      const visible = document.visibilityState === "visible";
      if (shouldPing({ visible, lastInputAt, now: Date.now() })) ping();
    };

    ping();
    // Capture phase so scroll inside any scroll container counts too.
    for (const event of INPUT_EVENTS) {
      window.addEventListener(event, onInput, { passive: true, capture: true });
    }
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(tick, HEARTBEAT_MS);

    return () => {
      for (const event of INPUT_EVENTS) {
        window.removeEventListener(event, onInput, { capture: true });
      }
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(interval);
    };
  }, []);
  return null;
}
