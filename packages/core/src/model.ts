import { isNonEmptyString, isRecord, isTimestamp } from "./guards";

/** Firefox's tab group colours (same names as `browser.tabGroups.Color`). */
export const GROUP_COLORS = [
  "grey",
  "blue",
  "purple",
  "cyan",
  "green",
  "yellow",
  "orange",
  "red",
  "pink",
] as const;

export type GroupColor = (typeof GROUP_COLORS)[number];

export function isGroupColor(value: unknown): value is GroupColor {
  return GROUP_COLORS.some((color) => color === value);
}

/** One tab saved inside a group. */
export interface SavedTab {
  id: string;
  url: string;
  title: string;
  favIconUrl?: string;
  pinned?: boolean;
}

/** A named list of saved tabs: the unit you save, restore and export. */
export interface TabGroup {
  id: string;
  /** May be empty: the UI then shows when it was saved instead. */
  name: string;
  /** A group with a colour reopens as a native Firefox tab group. */
  color?: GroupColor;
  /** Starred groups are listed first. */
  starred?: boolean;
  /** Locked groups stay after restoring and can't be deleted by accident. */
  locked?: boolean;
  createdAt: number;
  updatedAt: number;
  tabs: SavedTab[];
}

export const DATA_VERSION = 1;

/** Everything the extension persists about saved tabs. */
export interface TabsData {
  version: typeof DATA_VERSION;
  groups: TabGroup[];
}

export function emptyData(): TabsData {
  return { version: DATA_VERSION, groups: [] };
}

/**
 * Turns whatever is in storage into valid data without throwing. Broken
 * tabs and groups are dropped instead of failing the whole load, and
 * unknown fields are removed.
 */
export function sanitizeData(raw: unknown): TabsData {
  if (!isRecord(raw) || !Array.isArray(raw.groups)) return emptyData();
  return { version: DATA_VERSION, groups: raw.groups.flatMap((group) => readGroup(group) ?? []) };
}

function readGroup(raw: unknown): TabGroup | undefined {
  if (
    !isRecord(raw) ||
    !isNonEmptyString(raw.id) ||
    typeof raw.name !== "string" ||
    !isTimestamp(raw.createdAt) ||
    !isTimestamp(raw.updatedAt) ||
    !Array.isArray(raw.tabs)
  ) {
    return undefined;
  }
  const tabs = raw.tabs.flatMap((tab) => readTab(tab) ?? []);
  if (tabs.length === 0) return undefined;

  const group: TabGroup = {
    id: raw.id,
    name: raw.name,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    tabs,
  };
  if (isGroupColor(raw.color)) group.color = raw.color;
  if (raw.starred === true) group.starred = true;
  if (raw.locked === true) group.locked = true;
  return group;
}

function readTab(raw: unknown): SavedTab | undefined {
  if (
    !isRecord(raw) ||
    !isNonEmptyString(raw.id) ||
    !isNonEmptyString(raw.url) ||
    typeof raw.title !== "string"
  ) {
    return undefined;
  }
  const tab: SavedTab = { id: raw.id, url: raw.url, title: raw.title };
  if (typeof raw.favIconUrl === "string") tab.favIconUrl = raw.favIconUrl;
  if (raw.pinned === true) tab.pinned = true;
  return tab;
}
