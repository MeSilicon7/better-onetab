import type { TabGroup } from "../model";
import type { Settings } from "../settings";

export interface ImportResult {
  /** "backup" for Better OneTab JSON, "text" for Markdown or any text with links. */
  kind: "backup" | "text";
  /** Groups with fresh ids, ready to be added. */
  groups: TabGroup[];
  /** Links that were dropped because they can't be reopened (about:, file:, …). */
  skipped: number;
  /** Only present in JSON backups. */
  settings?: Settings | undefined;
}

/** A problem with the imported content, with a message meant for the user. */
export class ImportError extends Error {
  override name = "ImportError";
}
