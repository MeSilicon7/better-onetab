import {
  addGroups,
  findGroup,
  planSave,
  removeGroup,
  removeTab,
  savedUrls,
  type NativeGroup,
  type OpenTab,
  type SavedTab,
  type TabGroup,
} from "@better-onetab/core";
import { loadData, loadSettings, transact, updateData } from "./store";

/** Everything that opens, closes or groups real browser tabs lives here. */

export type SaveScope = "window" | "all-windows" | "selected" | "tab";

export interface SaveRequest {
  scope: SaveScope;
  /** Window to save from; defaults to the last focused one. */
  windowId?: number | undefined;
  /** For scope "tab": which tab; defaults to the active one. */
  tabId?: number | undefined;
}

export interface SaveResult {
  saved: number;
  groups: number;
  leftOpen: number;
}

export async function saveTabs(request: SaveRequest): Promise<SaveResult> {
  const settings = await loadSettings();
  const windowId = request.windowId ?? (await lastFocusedWindowId());
  const tabs = await tabsToSave(request, windowId);
  const nativeGroups = await nativeGroupsOf(tabs);

  // Plan inside the lock so duplicate detection sees the latest saved data.
  const plan = await transact((data) => {
    const planned = planSave(tabs, {
      includePinned: settings.includePinned,
      skipDuplicates: settings.skipDuplicates,
      closeBlankTabs: request.scope === "window" || request.scope === "all-windows",
      alreadySaved: savedUrls(data),
      nativeGroups,
      ownUrlPrefix: browser.runtime.getURL(""),
    });
    return { data: addGroups(data, planned.groups), result: planned };
  });

  if (plan.closeTabIds.length > 0) {
    // Closing every tab of a window closes the window, so open Better OneTab in it first.
    const emptiesWindow = await wouldEmptyWindow(windowId, plan.closeTabIds);
    if (settings.openManagerAfterSave || emptiesWindow) await openManager(windowId);
    await browser.tabs.remove(plan.closeTabIds);
  }
  return { saved: plan.savedCount, groups: plan.groups.length, leftOpen: plan.leftOpen };
}

export interface RestoreRequest {
  groupId: string;
  windowId?: number | undefined;
  newWindow?: boolean | undefined;
}

export interface RestoreResult {
  restored: number;
  /** False when the group stays in the list (locked, or "keep after restoring"). */
  removed: boolean;
}

export async function restoreGroup({
  groupId,
  windowId,
  newWindow = false,
}: RestoreRequest): Promise<RestoreResult> {
  const [settings, data] = await Promise.all([loadSettings(), loadData()]);
  const group = findGroup(data, groupId);
  if (!group) return { restored: 0, removed: false };

  const created = await openTabs(group.tabs, {
    windowId: windowId ?? (await lastFocusedWindowId()),
    newWindow,
    lazy: settings.lazyRestore,
  });
  if (group.color) await recreateFirefoxGroup(created, group);

  const removed = !group.locked && !settings.keepAfterRestore;
  if (removed) await updateData((current) => removeGroup(current, groupId));
  return { restored: created.length, removed };
}

export interface OpenSavedTabRequest {
  groupId: string;
  tabId: string;
  windowId?: number | undefined;
}

/** Opens one saved tab (and removes it from its group, like OneTab). */
export async function openSavedTab({
  groupId,
  tabId,
  windowId,
}: OpenSavedTabRequest): Promise<void> {
  const [settings, data] = await Promise.all([loadSettings(), loadData()]);
  const group = findGroup(data, groupId);
  const tab = group?.tabs.find((candidate) => candidate.id === tabId);
  if (!group || !tab) return;

  await browser.tabs.create({
    url: tab.url,
    windowId: windowId ?? (await lastFocusedWindowId()),
    active: true,
  });
  if (!group.locked && !settings.keepAfterRestore) {
    await updateData((current) => removeTab(current, groupId, tabId));
  }
}

const MANAGER_PATH = "manager/index.html";

/** Shows the Better OneTab page in `windowId`, reusing an open one in that window. */
export async function openManager(windowId?: number): Promise<void> {
  const target = windowId ?? (await lastFocusedWindowId());
  const url = browser.runtime.getURL(MANAGER_PATH);
  const existing = (await browser.tabs.query({ windowId: target })).find((tab) =>
    tab.url?.startsWith(url),
  );
  if (existing?.id !== undefined) await browser.tabs.update(existing.id, { active: true });
  else await browser.tabs.create({ windowId: target, url, active: true });
}

// ---------------------------------------------------------------------------

async function lastFocusedWindowId(): Promise<number> {
  const window = await browser.windows.getLastFocused({ windowTypes: ["normal"] });
  if (window.id === undefined) throw new Error("No browser window is open.");
  return window.id;
}

async function tabsToSave({ scope, tabId }: SaveRequest, windowId: number): Promise<OpenTab[]> {
  let tabs: browser.tabs.Tab[];
  switch (scope) {
    case "window":
      tabs = await browser.tabs.query({ windowId });
      break;
    case "selected":
      tabs = await browser.tabs.query({ windowId, highlighted: true });
      break;
    case "all-windows":
      tabs = await browser.tabs.query({ windowType: "normal" });
      break;
    case "tab": {
      const tab =
        tabId !== undefined
          ? await browser.tabs.get(tabId)
          : (await browser.tabs.query({ windowId, active: true }))[0];
      // Right-clicking one of several selected tabs acts on the whole selection.
      const selection =
        tab?.highlighted && tab.windowId !== undefined
          ? await browser.tabs.query({ windowId: tab.windowId, highlighted: true })
          : [];
      tabs = selection.length > 1 ? selection : tab ? [tab] : [];
      break;
    }
  }

  return toOpenTabs(tabs, windowId);
}

/**
 * Browser tabs in the shape `planSave` needs: the given window first, then
 * the others, in tab-strip order inside each window.
 */
export function toOpenTabs(tabs: readonly browser.tabs.Tab[], firstWindowId?: number): OpenTab[] {
  const rank = (tab: browser.tabs.Tab) => (tab.windowId === firstWindowId ? 0 : 1);
  return tabs
    .toSorted(
      (a, b) => rank(a) - rank(b) || (a.windowId ?? 0) - (b.windowId ?? 0) || a.index - b.index,
    )
    .flatMap((tab) =>
      tab.id === undefined || tab.windowId === undefined
        ? []
        : [
            {
              id: tab.id,
              windowId: tab.windowId,
              url: tab.url,
              title: tab.title,
              favIconUrl: tab.favIconUrl,
              pinned: tab.pinned,
              incognito: tab.incognito,
              groupId: tab.groupId,
            },
          ],
    );
}

/** Names and colours of the Firefox tab groups these tabs belong to. */
async function nativeGroupsOf(tabs: readonly OpenTab[]): Promise<Map<number, NativeGroup>> {
  const groups = new Map<number, NativeGroup>();
  if (!browser.tabGroups) return groups;

  const ids = new Set(
    tabs.flatMap((tab) => (tab.groupId !== undefined && tab.groupId >= 0 ? [tab.groupId] : [])),
  );
  await Promise.all(
    [...ids].map(async (id) => {
      try {
        const group = await browser.tabGroups.get(id);
        groups.set(id, { title: group.title, color: group.color });
      } catch {
        // The group closed meanwhile: its tabs are saved without a name.
      }
    }),
  );
  return groups;
}

async function wouldEmptyWindow(windowId: number, closing: readonly number[]): Promise<boolean> {
  const closingIds = new Set(closing);
  const remaining = await browser.tabs.query({ windowId });
  return remaining.every((tab) => tab.id !== undefined && closingIds.has(tab.id));
}

async function openTabs(
  tabs: readonly SavedTab[],
  options: { windowId: number; newWindow: boolean; lazy: boolean },
): Promise<browser.tabs.Tab[]> {
  const created: browser.tabs.Tab[] = [];
  let windowId = options.windowId;
  let rest = tabs;

  const [first, ...others] = tabs;
  if (options.newWindow && first) {
    const window = await browser.windows.create({ url: first.url });
    if (window.id === undefined) throw new Error("Firefox didn't create the window.");
    windowId = window.id;
    if (window.tabs?.[0]) created.push(window.tabs[0]);
    rest = others;
  }

  // One at a time, so the tabs open in their saved order.
  for (const tab of rest) {
    // oxlint-disable-next-line eslint/no-await-in-loop
    created.push(await browser.tabs.create(createProperties(tab, windowId, options.lazy)));
  }
  return created;
}

function createProperties(
  tab: SavedTab,
  windowId: number,
  lazy: boolean,
): Parameters<typeof browser.tabs.create>[0] {
  const properties: Parameters<typeof browser.tabs.create>[0] = {
    windowId,
    url: tab.url,
    active: false,
  };
  if (tab.pinned) {
    properties.pinned = true;
  } else if (lazy) {
    // Firefox-only: the tab shows its title but loads when you switch to it.
    properties.discarded = true;
    if (tab.title) properties.title = tab.title;
  }
  return properties;
}

/** A coloured group reopens as a Firefox tab group with the same name and colour. */
async function recreateFirefoxGroup(created: readonly browser.tabs.Tab[], group: TabGroup) {
  if (!browser.tabGroups || !group.color) return;
  const tabIds = created.flatMap((tab) => (tab.id !== undefined && !tab.pinned ? [tab.id] : []));
  if (tabIds.length === 0) return;
  try {
    const nativeId = await browser.tabs.group({ tabIds });
    await browser.tabGroups.update(nativeId, { title: group.name, color: group.color });
  } catch (error) {
    console.warn("Better OneTab: couldn't recreate the Firefox tab group.", error);
  }
}
