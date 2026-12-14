"use client";

import { useEffect, useState } from "react";
import { pageMessage, readExtensionMessage } from "@/lib/import/bridge";

export type ExtensionPresence = "detecting" | "missing" | "ready";

/** Whether the Extension answers on this page (the Import bridge's ping). */
export function useExtensionPresence(timeoutMs = 2500): ExtensionPresence {
  const [presence, setPresence] = useState<ExtensionPresence>("detecting");
  useEffect(() => {
    let ready = false;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      if (readExtensionMessage(event.data)?.type !== "ready") return;
      ready = true;
      setPresence("ready");
    };
    window.addEventListener("message", onMessage);
    const ping = () => window.postMessage(pageMessage("ping"), window.location.origin);
    ping();
    const pinger = window.setInterval(() => (ready ? window.clearInterval(pinger) : ping()), 300);
    const giveUp = window.setTimeout(() => {
      if (!ready) setPresence("missing");
    }, timeoutMs);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(pinger);
      window.clearTimeout(giveUp);
    };
  }, [timeoutMs]);
  return presence;
}
