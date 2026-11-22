"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const readParam = (key: string) => new URLSearchParams(window.location.search).get(key);

/**
 * One search parameter as state. Setting it shows at once and rewrites the URL through the History
 * API: no server round trip, the page already has everything. `useSearchParams` alone would follow
 * such a change only in a low-priority render, which a large table makes visibly late.
 */
export function useUrlParam(key: string): [string | null, (value: string | null) => void] {
  const param = useSearchParams().get(key);
  const [value, setValue] = useState(param);

  // A link changed the URL. Our own earlier change arriving late is no news.
  useEffect(() => {
    if (param === readParam(key)) setValue(param);
  }, [param, key]);

  const set = useCallback(
    (next: string | null) => {
      setValue(next);
      const url = new URL(window.location.href);
      if (next) url.searchParams.set(key, next);
      else url.searchParams.delete(key);
      window.history.replaceState(null, "", url.pathname + url.search);
    },
    [key],
  );
  return [value, set];
}
