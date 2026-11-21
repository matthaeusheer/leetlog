/**
 * The user's profile picture from their auth metadata (Google sets both
 * `avatar_url` and `picture`): `avatar_url`, else `picture`, else none.
 */
export function avatarUrl(metadata: Record<string, unknown> | undefined): string | undefined {
  for (const key of ["avatar_url", "picture"]) {
    const value = metadata?.[key];
    if (typeof value === "string" && value) return value;
  }
  return undefined;
}
