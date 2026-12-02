export type ColorMode = "system" | "light" | "dark";

export interface ThemeChoice {
  mode: ColorMode;
  /** Matches a `data-accent` block in theme.css. */
  accent: string;
}

const CACHE_KEY = "better-onetab:theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Sets `data-theme` and `data-accent` on <html>. "system" follows the OS.
 * The choice is cached in localStorage so the next page applies it before
 * React renders (no light flash in dark mode).
 */
export function applyTheme({ mode, accent }: ThemeChoice): void {
  const root = document.documentElement;
  const dark = mode === "dark" || (mode === "system" && matchMedia(DARK_QUERY).matches);
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.accent = accent;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ mode, accent }));
  } catch {
    // Storage can be unavailable (e.g. strict privacy settings); the theme still applies.
  }
}

/** Applies the last cached theme. Call this first thing in each page's entry file. */
export function applyCachedTheme(fallback: ThemeChoice = { mode: "system", accent: "blue" }): void {
  let choice = fallback;
  try {
    const cached: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (isThemeChoice(cached)) choice = cached;
  } catch {
    // Ignore a missing or corrupt cache.
  }
  applyTheme(choice);
}

/** Calls `listener` when the OS switches between light and dark. */
export function onSystemThemeChange(listener: () => void): () => void {
  const query = matchMedia(DARK_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function isThemeChoice(value: unknown): value is ThemeChoice {
  if (typeof value !== "object" || value === null) return false;
  const { mode, accent } = value as Record<string, unknown>;
  return (mode === "system" || mode === "light" || mode === "dark") && typeof accent === "string";
}
