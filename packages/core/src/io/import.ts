import { parseBackupValue } from "./backup";
import { parseLinksText, type TextImportOptions } from "./markdown";
import { ImportError, type ImportResult } from "./types";

/**
 * One entry point for every import: Better OneTab JSON backups, Markdown exports,
 * OneTab-style `URL | Title` lines, or any text that contains web links.
 */
export function parseImport(text: string, options: TextImportOptions = {}): ImportResult {
  const trimmed = text.trim();
  if (!trimmed) throw new ImportError("There's nothing to import: the text is empty.");

  const json = tryParseJson(trimmed);
  if (json.ok) {
    const result = parseBackupValue(json.value, options.now);
    if (result.groups.length === 0)
      throw new ImportError("This backup has no tabs that can be reopened.");
    return result;
  }
  if (trimmed.startsWith("{")) {
    throw new ImportError("This looks like JSON but it's damaged, so it can't be read.");
  }

  const result = parseLinksText(text, options);
  if (result.groups.length === 0) {
    throw new ImportError(
      "No web links found. Paste text that contains http:// or https:// links.",
    );
  }
  return result;
}

function tryParseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  // Markdown may start with "[" too ("[title](url)"), so only a successful parse counts.
  if (!text.startsWith("{") && !text.startsWith("[")) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}
