const hex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");

const randomRaw = () => hex(crypto.getRandomValues(new Uint8Array(32)).buffer);

/**
 * The nonce pair for Google Identity Services: Google puts `hashed` into the ID token,
 * and Supabase (`signInWithIdToken({ nonce: raw })`) checks it equals SHA-256(`raw`),
 * so a token can't be replayed outside the sign-in that asked for it.
 */
export async function createGoogleNonce(random: () => string = randomRaw) {
  const raw = random();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return { raw, hashed: hex(digest) };
}
