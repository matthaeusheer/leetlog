/** The Extension's Manifest V3, built per LeetLog environment (`LEETLOG_URL`, ADR 0018). */

const ICON_SIZES = [16, 32, 48, 128] as const;

/** The one LeetLog origin a build talks to. */
export function leetlogOrigin(leetlogUrl: string | undefined): string {
  const url = new URL(leetlogUrl?.trim() || "https://leetlog.dev");
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`LEETLOG_URL must be http(s): ${leetlogUrl}`);
  }
  return url.origin;
}

export function manifest({ leetlogUrl, version }: { leetlogUrl: string; version: string }) {
  const icons = Object.fromEntries(ICON_SIZES.map((size) => [size, `icons/${size}.png`]));
  return {
    manifest_version: 3,
    name: "leetlog.dev",
    description: "Log LeetCode and NeetCode attempts in LeetLog.",
    version,
    icons,
    action: {
      default_popup: "panel.html?mode=popup",
      default_title: "Log an attempt",
      default_icon: icons,
    },
    background: { service_worker: "background.js", type: "module" },
    permissions: ["storage"],
    host_permissions: [
      `${leetlogOrigin(leetlogUrl)}/*`,
      "https://leetcode.com/*",
      "https://neetcode.io/*",
    ],
  };
}
