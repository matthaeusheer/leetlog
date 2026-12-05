/** The Settings cards a landing section links to (`id` on the card, `#<id>` opens it). */
export const SETUP_CARDS = {
  installApp: "install-app",
  connectAgent: "connect-agent",
  browserExtension: "browser-extension",
} as const;

export type SetupCardId = (typeof SETUP_CARDS)[keyof typeof SETUP_CARDS];

/** "Set up instructions": the card on Settings, through Log in when signed out. */
export function setupHref(card: SetupCardId, signedIn: boolean): string {
  const settings = `/settings#${card}`;
  return signedIn ? settings : `/login?next=${encodeURIComponent(settings)}`;
}
