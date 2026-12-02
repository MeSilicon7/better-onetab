import { createId } from "./ids";
import type { GroupColor, SavedTab, TabGroup, TabsData } from "./model";
import { sanitizeFavIconUrl, toRestorableUrl } from "./urls";

/** The minimum a browser tab (or an imported link) needs to be saved. */
export interface TabInput {
  url?: string | undefined | null;
  title?: string | undefined | null;
  favIconUrl?: string | undefined | null;
  pinned?: boolean | undefined;
}

/** Returns `null` when the URL can't be reopened later (about:, file:, …). */
export function toSavedTab(input: TabInput): SavedTab | null {
  const url = toRestorableUrl(input.url);
  if (!url) return null;

  const tab: SavedTab = { id: createId(), url, title: (input.title ?? "").trim() };
  const favIconUrl = sanitizeFavIconUrl(input.favIconUrl);
  if (favIconUrl) tab.favIconUrl = favIconUrl;
  if (input.pinned) tab.pinned = true;
  return tab;
}

export interface GroupInput {
  name?: string | undefined;
  color?: GroupColor | undefined;
  tabs: SavedTab[];
  now?: number | undefined;
}

export function newGroup({ name, color, tabs, now = Date.now() }: GroupInput): TabGroup {
  const group: TabGroup = {
    id: createId(),
    name: (name ?? "").trim(),
    createdAt: now,
    updatedAt: now,
    tabs,
  };
  if (color) group.color = color;
  return group;
}

/** Every URL that is already saved somewhere. */
export function savedUrls(data: TabsData): Set<string> {
  return new Set(data.groups.flatMap((group) => group.tabs.map((tab) => tab.url)));
}

/** Drops tabs whose URL is in `seen` or appeared earlier in the list. */
export function dedupeTabs<T extends { url: string }>(
  tabs: readonly T[],
  seen: Set<string> = new Set(),
): T[] {
  const known = new Set(seen);
  return tabs.filter((tab) => {
    if (known.has(tab.url)) return false;
    known.add(tab.url);
    return true;
  });
}

export function findGroup(data: TabsData, groupId: string): TabGroup | undefined {
  return data.groups.find((group) => group.id === groupId);
}

export function countTabs(groups: readonly TabGroup[]): number {
  return groups.reduce((total, group) => total + group.tabs.length, 0);
}

/** Starred groups first, then newest first. Doesn't mutate. */
export function sortGroups(groups: readonly TabGroup[]): TabGroup[] {
  return groups.toSorted(
    (a, b) => Number(!!b.starred) - Number(!!a.starred) || b.createdAt - a.createdAt,
  );
}

/** Adds new groups at the top. Empty groups are ignored. */
export function addGroups(data: TabsData, groups: readonly TabGroup[]): TabsData {
  const nonEmpty = groups.filter((group) => group.tabs.length > 0);
  if (nonEmpty.length === 0) return data;
  return { ...data, groups: [...nonEmpty, ...data.groups] };
}

export interface GroupPatch {
  name?: string;
  color?: GroupColor | undefined;
  starred?: boolean;
  locked?: boolean;
}

export function updateGroup(
  data: TabsData,
  groupId: string,
  patch: GroupPatch,
  now = Date.now(),
): TabsData {
  return mapGroup(data, groupId, (group) => {
    const next: TabGroup = { ...group, updatedAt: now };
    if (patch.name !== undefined) next.name = patch.name.trim();
    if ("color" in patch) {
      if (patch.color) next.color = patch.color;
      else delete next.color;
    }
    if (patch.starred !== undefined) setFlag(next, "starred", patch.starred);
    if (patch.locked !== undefined) setFlag(next, "locked", patch.locked);
    return next;
  });
}

export function removeGroup(data: TabsData, groupId: string): TabsData {
  return { ...data, groups: data.groups.filter((group) => group.id !== groupId) };
}

/** Removes one tab. A group that becomes empty is removed too. */
export function removeTab(
  data: TabsData,
  groupId: string,
  tabId: string,
  now = Date.now(),
): TabsData {
  const groups: TabGroup[] = [];
  for (const group of data.groups) {
    if (group.id !== groupId) {
      groups.push(group);
      continue;
    }
    const tabs = group.tabs.filter((tab) => tab.id !== tabId);
    if (tabs.length > 0) groups.push({ ...group, tabs, updatedAt: now });
  }
  return { ...data, groups };
}

/** Undo for `removeGroup`: puts the group back unless it already exists. */
export function reinsertGroup(data: TabsData, group: TabGroup): TabsData {
  if (findGroup(data, group.id)) return data;
  return { ...data, groups: [group, ...data.groups] };
}

/**
 * Undo for `removeTab`: puts the tab back at its old position. If its group
 * was removed in the meantime (it was the last tab), the group comes back.
 */
export function reinsertTab(
  data: TabsData,
  group: TabGroup,
  tab: SavedTab,
  index: number,
  now = Date.now(),
): TabsData {
  const existing = findGroup(data, group.id);
  if (!existing) return reinsertGroup(data, { ...group, tabs: [tab], updatedAt: now });
  if (existing.tabs.some((t) => t.id === tab.id)) return data;

  return mapGroup(data, group.id, (current) => {
    const tabs = [...current.tabs];
    tabs.splice(Math.min(index, tabs.length), 0, tab);
    return { ...current, tabs, updatedAt: now };
  });
}

function mapGroup(data: TabsData, groupId: string, fn: (group: TabGroup) => TabGroup): TabsData {
  let changed = false;
  const groups = data.groups.map((group) => {
    if (group.id !== groupId) return group;
    changed = true;
    return fn(group);
  });
  return changed ? { ...data, groups } : data;
}

function setFlag(group: TabGroup, key: "starred" | "locked", value: boolean): void {
  if (value) group[key] = true;
  else delete group[key];
}
