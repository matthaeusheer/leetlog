/**
 * Readers for an untrusted JSON body (the `/api/extension/*` requests): each checks one value and
 * throws `Invalid` naming its path. `parse` turns the first fault into the answer.
 */
import { COLUMN_LIMITS } from "@/lib/limits";

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export class Invalid extends Error {}

export type Fields = Record<string, unknown>;

/** The database's text limits (src/lib/limits.ts). */
export const limit = (column: string) => COLUMN_LIMITS[column] as number;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function object(value: unknown, path: string): Fields {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Invalid(`${path} must be an object`);
  }
  return value as Fields;
}

export function nullable<T>(value: unknown, read: (value: unknown) => T): T | null {
  return value === null ? null : read(value);
}

export function uuid(value: unknown, path: string): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new Invalid(`${path} must be a uuid`);
  return value;
}

export function text(value: unknown, path: string, max: number, { required = false } = {}): string {
  if (typeof value !== "string") throw new Invalid(`${path} must be text`);
  if (value.length > max) throw new Invalid(`${path} must be at most ${max} characters`);
  if (required && !value.trim()) throw new Invalid(`${path} must not be empty`);
  return value;
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], path: string): T {
  if (!allowed.includes(value as T))
    throw new Invalid(`${path} must be one of ${allowed.join(", ")}`);
  return value as T;
}

export function wholeNumber(value: unknown, min: number, max: number): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
    ? value
    : undefined;
}

/** A calendar day that exists: not 2026-02-30, not 2026-13-01. */
export function isDay(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // Round-trips only for a day that exists.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isoDate(value: unknown, path: string): string {
  if (typeof value !== "string" || !isDay(value)) {
    throw new Invalid(`${path} must be a date (YYYY-MM-DD)`);
  }
  return value;
}

/** Runs a reader over the body: an `Invalid` becomes the answer, anything else is a bug. */
export function parse<T>(read: () => T): Parsed<T> {
  try {
    return { ok: true, value: read() };
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, error: error.message };
    throw error;
  }
}
