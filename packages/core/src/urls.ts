/**
 * Only web pages can be reopened by an extension: Firefox refuses
 * `tabs.create()` for privileged schemes such as about:, file:, data: or
 * javascript:. Anything else is left open instead of being saved.
 */
const RESTORABLE_PROTOCOLS = new Set(["http:", "https:"]);

/** Empty tabs that can be closed when a whole window is saved. */
const BLANK_URLS = new Set(["about:blank", "about:newtab", "about:home", "about:privatebrowsing"]);

/** Firefox Reader View wraps the article: `about:reader?url=https%3A%2F%2F…`. */
export function unwrapReaderUrl(url: string): string {
  if (!url.startsWith("about:reader?")) return url;
  try {
    return new URL(url).searchParams.get("url") ?? url;
  } catch {
    return url;
  }
}

/**
 * Returns a normalised URL that can be reopened later, or `null` when the
 * tab can't be restored by an extension.
 */
export function toRestorableUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(unwrapReaderUrl(url.trim()));
  } catch {
    return null;
  }
  return RESTORABLE_PROTOCOLS.has(parsed.protocol) ? parsed.href : null;
}

export function isBlankUrl(url: string | undefined | null): boolean {
  return !url || BLANK_URLS.has(url);
}

/** `https://www.example.com/a` → `example.com` (empty string when invalid). */
export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

const MAX_INLINE_ICON_LENGTH = 12_000;

/**
 * Keeps favicons that are cheap to store: web URLs or small inline images.
 * Large `data:` icons would bloat storage and backups for little benefit.
 */
export function sanitizeFavIconUrl(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("https://") || url.startsWith("http://")) return url;
  if (url.startsWith("data:image/") && url.length <= MAX_INLINE_ICON_LENGTH) return url;
  return undefined;
}
