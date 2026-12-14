/** Whether a value is shaped like a Supabase authorization id (letters and digits only). */
export const isAuthorizationId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9]{8,128}$/i.test(value);

/** Whether a value is a client id (a uuid). */
export const isClientId = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
