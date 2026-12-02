import type { TabGroup, TabsData } from "@better-onetab/core";
import { useSyncExternalStore } from "react";
import { loadData, onDataChanged, transact, updateData } from "../services/store";
import { createExternalStore } from "./external-store";

const dataStore = createExternalStore(loadData, onDataChanged);

/** Saved groups, live. `undefined` until the first load finishes. */
export function useTabsData(): TabsData | undefined {
  return useSyncExternalStore(dataStore.subscribe, dataStore.getSnapshot);
}

/** Changes saved data atomically and updates this page immediately. */
export async function changeData(change: (data: TabsData) => TabsData): Promise<TabsData> {
  const next = await updateData(change);
  dataStore.set(next);
  return next;
}

/** Replaces every group; returns the data from before, for undo. */
export async function replaceGroups(groups: TabGroup[]): Promise<TabsData> {
  const previous = await transact((data) => ({ data: { ...data, groups }, result: data }));
  dataStore.set({ ...previous, groups });
  return previous;
}
