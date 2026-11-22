/** What the server stores: the browser shrinks every picture to about this size or less. */
export const MAX_AVATAR_BYTES = 100_000;
/** The largest picture a user may pick; the browser checks it before decoding. */
export const MAX_AVATAR_SOURCE_BYTES = 5_000_000;
export const AVATAR_TYPES = ["image/webp", "image/jpeg", "image/png"] as const;
export type AvatarType = (typeof AVATAR_TYPES)[number];

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, index) => bytes[offset + index] === byte);

/**
 * The image type by its first bytes, never by what the client claims. Only
 * WebP, JPEG and PNG are accepted: SVG can carry script.
 */
export function sniffImageType(bytes: Uint8Array): AvatarType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8))
    return "image/webp";
  return null;
}

export type AvatarCheck = { ok: true; type: AvatarType } | { ok: false; error: string };

export function checkAvatarBytes(bytes: Uint8Array): AvatarCheck {
  if (bytes.byteLength === 0) return { ok: false, error: "That file is empty." };
  if (bytes.byteLength > MAX_AVATAR_BYTES)
    return { ok: false, error: "That image is too large. Try a smaller one." };
  const type = sniffImageType(bytes);
  if (!type) return { ok: false, error: "Use a JPEG, PNG or WebP image." };
  return { ok: true, type };
}

/**
 * A stable look for the generated Avatar: two hues from `seed` (the user id, which never changes,
 * so renaming does not recolour it) and the initial of `name`.
 */
export function generatedAvatar(seed: string, name: string) {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) % 360_000;
  const from = hash % 360;
  return { from, to: (from + 50) % 360, initial: (name.slice(0, 1) || "?").toUpperCase() };
}
