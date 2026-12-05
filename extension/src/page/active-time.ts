/**
 * Active time: how long a problem's page was visible. The content script keeps one clock per
 * page and hands its whole seconds to the background, which sums them per problem.
 */
export type Clock = {
  /** When the page last became visible; null while hidden. */
  visibleSince: number | null;
  /** Visible milliseconds not handed out yet. */
  carriedMs: number;
};

export const startClock = (visible: boolean, now: number): Clock => ({
  visibleSince: visible ? now : null,
  carriedMs: 0,
});

function counted(clock: Clock, now: number): number {
  return (
    clock.carriedMs + (clock.visibleSince === null ? 0 : Math.max(0, now - clock.visibleSince))
  );
}

/** The page became visible or hidden. */
export function turned(clock: Clock, visible: boolean, now: number): Clock {
  if (visible === (clock.visibleSince !== null)) return clock;
  return visible
    ? { visibleSince: now, carriedMs: clock.carriedMs }
    : { visibleSince: null, carriedMs: counted(clock, now) };
}

/** The whole visible seconds since the last take, and the clock that keeps the rest. */
export function takeSeconds(clock: Clock, now: number): [number, Clock] {
  const ms = counted(clock, now);
  const seconds = Math.floor(ms / 1000);
  return [
    seconds,
    { visibleSince: clock.visibleSince === null ? null : now, carriedMs: ms - seconds * 1000 },
  ];
}
