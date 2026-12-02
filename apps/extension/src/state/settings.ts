import type { Settings } from "@better-onetab/core";
import { applyTheme, onSystemThemeChange } from "@better-onetab/ui";
import { useEffect, useSyncExternalStore } from "react";
import { loadSettings, onSettingsChanged, updateSettings } from "../services/store";
import { createExternalStore } from "./external-store";

const settingsStore = createExternalStore(loadSettings, onSettingsChanged);

/** Settings, live. `undefined` until the first load finishes. */
export function useSettings(): Settings | undefined {
  return useSyncExternalStore(settingsStore.subscribe, settingsStore.getSnapshot);
}

export async function changeSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = await updateSettings(patch);
  settingsStore.set(next);
  return next;
}

/** Keeps <html data-theme / data-accent> in step with the settings and the OS. */
export function useApplyTheme(settings: Settings | undefined): void {
  const mode = settings?.theme;
  const accent = settings?.accent;
  useEffect(() => {
    if (!mode || !accent) return;
    const apply = () => applyTheme({ mode, accent });
    apply();
    return mode === "system" ? onSystemThemeChange(apply) : undefined;
  }, [mode, accent]);
}
