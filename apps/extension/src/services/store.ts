import { parseSettings, sanitizeData, type Settings, type TabsData } from "@better-onetab/core";
import { withLock } from "./lock";

/**
 * Persistence in `browser.storage.local` (this computer only, no sync).
 * Writes go through a lock so the popup, manager tabs and background page
 * never overwrite each other's changes.
 */
const DATA_KEY = "data";
const SETTINGS_KEY = "settings";

export async function loadData(): Promise<TabsData> {
  const stored = await browser.storage.local.get(DATA_KEY);
  return sanitizeData(stored[DATA_KEY]);
}

/** Atomically applies `change` to the latest saved data. */
export async function updateData(change: (data: TabsData) => TabsData): Promise<TabsData> {
  return transact((data) => {
    const next = change(data);
    return { data: next, result: next };
  });
}

/**
 * Like `updateData`, but `change` also returns a result. Use it when a
 * decision must be made on the freshest data inside the lock.
 */
export function transact<R>(change: (data: TabsData) => { data: TabsData; result: R }): Promise<R> {
  return withLock("better-onetab:data", async () => {
    const current = await loadData();
    const { data, result } = change(current);
    if (data !== current) await browser.storage.local.set({ [DATA_KEY]: data });
    return result;
  });
}

export async function loadSettings(): Promise<Settings> {
  const stored = await browser.storage.local.get(SETTINGS_KEY);
  return parseSettings(stored[SETTINGS_KEY]);
}

export function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  return withLock("better-onetab:settings", async () => {
    const next = parseSettings({ ...(await loadSettings()), ...patch });
    await browser.storage.local.set({ [SETTINGS_KEY]: next });
    return next;
  });
}

export function onDataChanged(listener: (data: TabsData) => void): () => void {
  return onKeyChanged(DATA_KEY, (value) => listener(sanitizeData(value)));
}

export function onSettingsChanged(listener: (settings: Settings) => void): () => void {
  return onKeyChanged(SETTINGS_KEY, (value) => listener(parseSettings(value)));
}

function onKeyChanged(key: string, listener: (value: unknown) => void): () => void {
  const handler = (changes: Record<string, browser.storage.StorageChange>, area: string) => {
    const change = changes[key];
    if (area === "local" && change) listener(change.newValue);
  };
  browser.storage.onChanged.addListener(handler);
  return () => browser.storage.onChanged.removeListener(handler);
}
