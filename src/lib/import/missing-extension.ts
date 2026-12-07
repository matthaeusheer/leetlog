import { PRODUCTION_ORIGIN } from "@/lib/seo/site";

/**
 * The Import page's text when no Extension answers. Each site has its own copy (ADR 0018), so
 * off Production it names the site (`host`, e.g. `window.location.host`) whose copy is needed.
 */
export function missingExtensionText(host: string): string {
  const install =
    host === new URL(PRODUCTION_ORIGIN).host
      ? "Install or update it in Settings"
      : `Install the copy for ${host} in Settings`;
  return `It reads your history on LeetCode and NeetCode. ${install}, then reload this page.`;
}
