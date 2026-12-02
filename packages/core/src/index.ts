// Public API of @better-onetab/core. Anything not exported here is internal.

export {
  DATA_VERSION,
  GROUP_COLORS,
  emptyData,
  isGroupColor,
  sanitizeData,
  type GroupColor,
  type SavedTab,
  type TabGroup,
  type TabsData,
} from "./model";

export { createId } from "./ids";

export { hostnameOf, isBlankUrl, toRestorableUrl, unwrapReaderUrl } from "./urls";

export {
  addGroups,
  countTabs,
  dedupeTabs,
  findGroup,
  newGroup,
  reinsertGroup,
  reinsertTab,
  removeGroup,
  removeTab,
  savedUrls,
  sortGroups,
  toSavedTab,
  updateGroup,
  type GroupInput,
  type GroupPatch,
  type TabInput,
} from "./groups";

export {
  planSave,
  type NativeGroup,
  type OpenTab,
  type SavePlan,
  type SavePlanOptions,
} from "./save-plan";

export { searchGroups, type GroupMatch } from "./search";

export {
  ACCENTS,
  DEFAULT_SETTINGS,
  THEME_MODES,
  parseSettings,
  type Accent,
  type Settings,
  type ThemeMode,
} from "./settings";

export { BACKUP_FORMAT, createBackup, stringifyBackup, type Backup } from "./io/backup";
export { toMarkdown, type MarkdownOptions } from "./io/markdown";
export { parseImport } from "./io/import";
export { ImportError, type ImportResult } from "./io/types";
