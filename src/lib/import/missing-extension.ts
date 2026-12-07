import { offProductionHost } from "@/lib/seo/site";

/**
 * The Import page's text when no Extension answers. Each site has its own copy (ADR 0018), so
 * off Production it names the site (`origin`, e.g. `window.location.origin`) whose copy is needed.
 */
export function missingExtensionText(origin: string): string {
  const host = offProductionHost(origin);
  const install = host
    ? `Install the copy for ${host} in Settings`
    : "Install or update it in Settings";
  return `It reads your history on LeetCode and NeetCode. ${install}, then reload this page.`;
}
