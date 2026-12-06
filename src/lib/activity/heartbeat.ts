/** Heartbeat cadence: one ping per minute the tab is visible and used (ADR 0026). */
export const HEARTBEAT_MS = 60_000;

/** Whether a periodic tick should record a Minute in app. */
export function shouldPing({
  visible,
  lastInputAt,
  now,
}: {
  visible: boolean;
  lastInputAt: number | null;
  now: number;
}): boolean {
  return visible && lastInputAt !== null && now - lastInputAt <= HEARTBEAT_MS;
}
