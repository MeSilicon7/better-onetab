import { isRecord, oneOf } from "./guards";

export const THEME_MODES = ["system", "light", "dark"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const ACCENTS = ["blue", "green", "violet", "amber"] as const;
export type Accent = (typeof ACCENTS)[number];

export interface Settings {
  theme: ThemeMode;
  accent: Accent;
  /** Save pinned tabs too (by default they're skipped and stay open). */
  includePinned: boolean;
  /** Don't save a tab whose URL is already saved; it still closes. */
  skipDuplicates: boolean;
  /** Keep groups and tabs in the list after restoring them. */
  keepAfterRestore: boolean;
  /** Restored tabs load only when you switch to them (Firefox only). */
  lazyRestore: boolean;
  /** Show the Better OneTab page after saving tabs. */
  openManagerAfterSave: boolean;
}

/** The on/off settings. */
type FlagKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  theme: "system",
  accent: "blue",
  includePinned: false,
  skipDuplicates: true,
  keepAfterRestore: false,
  lazyRestore: true,
  openManagerAfterSave: true,
});

/**
 * Each field falls back to its default when missing or invalid, so old or
 * hand-edited settings never break the extension. Unknown keys are dropped.
 */
export function parseSettings(raw: unknown): Settings {
  const input = isRecord(raw) ? raw : {};
  const flag = (key: FlagKey): boolean => {
    const value = input[key];
    return typeof value === "boolean" ? value : DEFAULT_SETTINGS[key];
  };
  return {
    theme: oneOf(THEME_MODES, input.theme, DEFAULT_SETTINGS.theme),
    accent: oneOf(ACCENTS, input.accent, DEFAULT_SETTINGS.accent),
    includePinned: flag("includePinned"),
    skipDuplicates: flag("skipDuplicates"),
    keepAfterRestore: flag("keepAfterRestore"),
    lazyRestore: flag("lazyRestore"),
    openManagerAfterSave: flag("openManagerAfterSave"),
  };
}
