/** Dates are stored as ISO `YYYY-MM-DD` strings (Postgres `date`) and handled in UTC. */

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Today in the user's local timezone, as ISO. */
export function todayIso(now: Date = new Date()): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function parseIsoDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function addDays(iso: string, days: number): string {
  return toIsoDate(new Date(parseIsoDate(iso).getTime() + days * 86_400_000));
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseIsoDate(toIso).getTime() - parseIsoDate(fromIso).getTime()) / 86_400_000);
}

/** `DD.MM.YYYY`, as in the original sheet. */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}.${month}.${year}`;
}

/** `DD.MM.`, for compact columns where the year is implied. */
export function formatDateShort(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${day}.${month}.`;
}

/** `DD.MM.` in the current year, `DD.MM.YYYY` in any other (docs/design.md, "Dates and years"). */
export function formatDateCompact(iso: string, today: string = todayIso()): string {
  return isOtherYear(iso, today) ? formatDate(iso) : formatDateShort(iso);
}

/** Whether a date falls in another year than today. */
export function isOtherYear(iso: string, today: string = todayIso()): boolean {
  return iso.slice(0, 4) !== today.slice(0, 4);
}

/**
 * `DD.MM.` in the current year, `MM.YYYY` in any other: the Tracker's narrow Date and Redo columns,
 * which show the whole date in a tooltip then (docs/design.md, "Dates and years").
 */
export function formatDateNarrow(iso: string, today: string = todayIso()): string {
  const [year, month] = iso.split("-");
  return isOtherYear(iso, today) ? `${month}.${year}` : formatDateShort(iso);
}

/** `Nov. 20th`: month abbreviation and day with ordinal suffix. */
export function formatDayOrdinal(iso: string): string {
  const date = parseIsoDate(iso);
  const day = date.getUTCDate();
  const month = date
    .toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })
    .replace("Sept", "Sep");
  const suffix =
    day % 100 >= 11 && day % 100 <= 13
      ? "th"
      : (({ 1: "st", 2: "nd", 3: "rd" } as const)[(day % 10) as 1 | 2 | 3] ?? "th");
  return `${month}${month === "May" ? "" : "."} ${day}${suffix}`;
}

/** `Sun, Nov. 22nd, 2026`: weekday, abbreviated month, ordinal day, year. */
export function formatDayFull(iso: string): string {
  const weekday = parseIsoDate(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    timeZone: "UTC",
  });
  return `${weekday}, ${formatDayOrdinal(iso)}, ${iso.slice(0, 4)}`;
}

export function formatDateLong(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
