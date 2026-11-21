"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Stores the browser's IANA timezone in a cookie so the server knows "today". */
export function TimezoneCookie() {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!document.cookie.split("; ").includes(`tz=${tz}`)) {
      // biome-ignore lint/suspicious/noDocumentCookie: tiny non-sensitive preference cookie
      document.cookie = `tz=${tz}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    }
  }, [router]);
  return null;
}
