import "server-only";
import { cookies } from "next/headers";

/** `format` in the viewer's time zone (the `tz` cookie), in UTC when it is missing or unknown. */
async function inViewerTimeZone(format: (timeZone: string) => string): Promise<string> {
  const tz = (await cookies()).get("tz")?.value;
  try {
    return format(tz || "UTC");
  } catch {
    return format("UTC");
  }
}

/** The viewer's IANA time zone (the `tz` cookie), "UTC" when it is missing. */
export async function viewerTimeZone(): Promise<string> {
  return (await cookies()).get("tz")?.value || "UTC";
}

/** The calendar day (ISO) of an instant in the viewer's time zone (the `tz` cookie). */
export async function viewerDay(instant: Date): Promise<string> {
  return inViewerTimeZone((timeZone) => instant.toLocaleDateString("en-CA", { timeZone }));
}

/** The viewer's "today" (ISO), using the `tz` cookie set by <TimezoneCookie />. */
export async function viewerToday(): Promise<string> {
  return viewerDay(new Date());
}

/** The time of day (`14:32`) of an instant in the viewer's time zone (the `tz` cookie). */
export async function viewerClock(instant: Date): Promise<string> {
  return inViewerTimeZone((timeZone) =>
    instant.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone }),
  );
}
