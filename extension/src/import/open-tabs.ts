/**
 * LeetLog tabs open when the Extension is installed or updated. Content scripts only start in
 * pages loaded after that, and an update silences the old ones, so such a tab can't reach the
 * Extension: Settings, where it was just installed, then Import reached without a page load, said
 * it was missing until a reload. The background starts the Import bridge in each of them instead;
 * the Import page keeps asking, so it finds it without a reload and nothing typed is lost.
 */

export type OpenTabsApi = {
  /** The open tabs at `url` (a match pattern; LeetLog's host permission lets it match). */
  query(url: string): Promise<{ id?: number }[]>;
  /** Runs the Import bridge's content script in the tab (`scripting` permission). */
  inject(tabId: number): Promise<void>;
};

/** `chrome.runtime.onInstalled`'s reason: a browser update leaves running scripts alive. */
export async function bridgeOpenTabs(
  api: OpenTabsApi,
  leetlogOrigin: string,
  reason: string,
): Promise<void> {
  if (reason !== "install" && reason !== "update") return;
  const open = await api.query(`${leetlogOrigin}/*`).catch(() => []);
  for (const tab of open) {
    if (tab.id === undefined) continue;
    // A tab still loading or showing an error page can't take a script; it gets one on load.
    await api.inject(tab.id).catch(() => {});
  }
}
