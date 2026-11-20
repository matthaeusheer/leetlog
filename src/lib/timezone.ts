import "server-only";
import { cookies } from "next/headers";

/** The viewer's "today" (ISO), using the `tz` cookie set by <TimezoneCookie />. */
export async function viewerToday(): Promise<string> {
  const tz = (await cookies()).get("tz")?.value;
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: tz || "UTC" });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}
