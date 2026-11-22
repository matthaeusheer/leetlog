import "server-only";
import { cookies } from "next/headers";

/** The calendar day (ISO) of an instant in the viewer's time zone (the `tz` cookie). */
export async function viewerDay(instant: Date): Promise<string> {
  const tz = (await cookies()).get("tz")?.value;
  try {
    return instant.toLocaleDateString("en-CA", { timeZone: tz || "UTC" });
  } catch {
    return instant.toISOString().slice(0, 10);
  }
}

/** The viewer's "today" (ISO), using the `tz` cookie set by <TimezoneCookie />. */
export async function viewerToday(): Promise<string> {
  return viewerDay(new Date());
}
