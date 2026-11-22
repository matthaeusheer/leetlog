"use client";

import { useReportWebVitals } from "next/web-vitals";
import { track } from "@/lib/telemetry";

/** Module-level so the reference is stable: Next re-reports on a new function. */
function report(metric: { name: string; value: number; rating?: string }) {
  void track("web_vital", { name: metric.name, value: metric.value, rating: metric.rating });
}

/** Forwards Core Web Vitals to the telemetry seam (a no-op until a provider is set). */
export function WebVitals() {
  useReportWebVitals(report);
  return null;
}
