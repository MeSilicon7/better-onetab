import { newGroup, toSavedTab } from "./groups";
import { isGroupColor, type GroupColor, type SavedTab, type TabGroup } from "./model";
import { isBlankUrl } from "./urls";

/** What the plan needs to know about an open browser tab. */
export interface OpenTab {
  id: number;
  windowId: number;
  url?: string | undefined;
  title?: string | undefined;
  favIconUrl?: string | undefined;
  pinned?: boolean | undefined;
  incognito?: boolean | undefined;
  /** Firefox tab group id; -1 or missing when the tab isn't in a group. */
  groupId?: number | undefined;
}

/** Name and colour of a Firefox tab group, from `browser.tabGroups.get()`. */
export interface NativeGroup {
  title?: string | undefined;
  color?: string | undefined;
}

export interface SavePlanOptions {
  includePinned: boolean;
  skipDuplicates: boolean;
  /** Also close empty tabs (new tab page, about:blank): used when saving whole windows. */
  closeBlankTabs: boolean;
  /** URLs that are already saved (for skipDuplicates). */
  alreadySaved?: ReadonlySet<string>;
  nativeGroups?: ReadonlyMap<number, NativeGroup>;
  /** Tabs whose URL starts with this (the extension's own pages) are ignored. */
  ownUrlPrefix?: string;
  now?: number;
}

export interface SavePlan {
  /** New groups, in tab-strip order. */
  groups: TabGroup[];
  /** Tabs to close: everything saved, duplicates of saved tabs, and blank tabs. */
  closeTabIds: number[];
  /** Number of tabs written to the new groups. */
  savedCount: number;
  /** Web pages that close without being added again (already saved). */
  duplicates: number;
  /** Tabs left open because they can't or shouldn't be saved (pinned, private, about:…). */
  leftOpen: number;
}

/**
 * Decides what "save these tabs" does, without touching the browser.
 * Tabs in a Firefox tab group become their own group (same name and colour);
 * the other tabs of each window become one unnamed group.
 */
export function planSave(tabs: readonly OpenTab[], options: SavePlanOptions): SavePlan {
  const seen = new Set(options.skipDuplicates ? options.alreadySaved : undefined);
  const sections = new Map<
    string,
    { name: string; color: GroupColor | undefined; tabs: SavedTab[] }
  >();
  const closeTabIds: number[] = [];
  let leftOpen = 0;
  let savedCount = 0;
  let duplicates = 0;

  for (const tab of tabs) {
    if (options.ownUrlPrefix && tab.url?.startsWith(options.ownUrlPrefix)) continue;
    // Never write private browsing to disk.
    if (tab.incognito) {
      leftOpen += 1;
      continue;
    }
    if (tab.pinned && !options.includePinned) {
      leftOpen += 1;
      continue;
    }
    if (isBlankUrl(tab.url)) {
      if (options.closeBlankTabs) closeTabIds.push(tab.id);
      continue;
    }

    const saved = toSavedTab(tab);
    if (!saved) {
      leftOpen += 1;
      continue;
    }

    closeTabIds.push(tab.id);
    if (options.skipDuplicates) {
      if (seen.has(saved.url)) {
        duplicates += 1;
        continue;
      }
      seen.add(saved.url);
    }

    const nativeId = tab.groupId !== undefined && tab.groupId >= 0 ? tab.groupId : undefined;
    const key = `${tab.windowId}:${nativeId ?? "none"}`;
    let section = sections.get(key);
    if (!section) {
      const native = nativeId === undefined ? undefined : options.nativeGroups?.get(nativeId);
      const color = isGroupColor(native?.color) ? native.color : undefined;
      section = { name: native?.title ?? "", color, tabs: [] };
      sections.set(key, section);
    }
    section.tabs.push(saved);
    savedCount += 1;
  }

  const now = options.now ?? Date.now();
  const groups = [...sections.values()].map((section, index) =>
    // Slightly older timestamps keep tab-strip order when sorted newest-first.
    newGroup({ name: section.name, color: section.color, tabs: section.tabs, now: now - index }),
  );
  return { groups, closeTabIds, savedCount, duplicates, leftOpen };
}
