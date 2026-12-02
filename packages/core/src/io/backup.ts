import { newGroup, toSavedTab } from "../groups";
import { isRecord } from "../guards";
import { isGroupColor, type SavedTab, type TabGroup } from "../model";
import { parseSettings, type Settings } from "../settings";
import { ImportError, type ImportResult } from "./types";

export const BACKUP_FORMAT = "better-onetab-backup";
export const BACKUP_VERSION = 1;

/** The JSON file written by "Export → Backup". Restores everything exactly. */
export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  app?: { name: string; version: string } | undefined;
  settings?: Settings | undefined;
  groups: TabGroup[];
}

export interface BackupOptions {
  now?: Date;
  settings?: Settings | undefined;
  appVersion?: string | undefined;
}

export function createBackup(groups: readonly TabGroup[], options: BackupOptions = {}): Backup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: (options.now ?? new Date()).toISOString(),
    app: options.appVersion ? { name: "Better OneTab", version: options.appVersion } : undefined,
    settings: options.settings,
    groups: [...groups],
  };
}

export function stringifyBackup(backup: Backup): string {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

/**
 * Reads a parsed backup leniently: unknown fields are ignored, bad links are
 * counted as skipped, and every group and tab gets a fresh id so importing
 * the same file twice never collides.
 */
export function parseBackupValue(value: unknown, now = Date.now()): ImportResult {
  const rawGroups = Array.isArray(value)
    ? value
    : isRecord(value) && Array.isArray(value.groups)
      ? value.groups
      : null;
  if (!rawGroups) {
    throw new ImportError("This JSON has no saved groups. Choose a Better OneTab backup file.");
  }

  let skipped = 0;
  const groups: TabGroup[] = [];
  for (const raw of rawGroups) {
    if (!isRecord(raw)) continue;

    const tabs: SavedTab[] = [];
    for (const rawTab of Array.isArray(raw.tabs) ? raw.tabs : []) {
      const tab = isRecord(rawTab)
        ? toSavedTab({
            url: asString(rawTab.url),
            title: asString(rawTab.title),
            favIconUrl: asString(rawTab.favIconUrl),
            pinned: rawTab.pinned === true,
          })
        : null;
      if (tab) tabs.push(tab);
      else skipped += 1;
    }
    if (tabs.length === 0) continue;

    const createdAt = asTimestamp(raw.createdAt) ?? now;
    const group = newGroup({
      name: asString(raw.name),
      color: isGroupColor(raw.color) ? raw.color : undefined,
      tabs,
      now: createdAt,
    });
    group.updatedAt = Math.max(asTimestamp(raw.updatedAt) ?? createdAt, createdAt);
    if (raw.starred === true) group.starred = true;
    if (raw.locked === true) group.locked = true;
    groups.push(group);
  }

  const settings =
    isRecord(value) && isRecord(value.settings) ? parseSettings(value.settings) : undefined;
  return { kind: "backup", groups, skipped, settings };
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asTimestamp(value: unknown): number | undefined {
  const time = typeof value === "string" ? Date.parse(value) : value;
  return typeof time === "number" && Number.isFinite(time) && time >= 0
    ? Math.trunc(time)
    : undefined;
}
