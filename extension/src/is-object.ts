/** A plain object (not null, not an array): for reading untrusted JSON field by field. */
export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
