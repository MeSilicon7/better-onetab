/**
 * An in-memory stand-in for the parts of Firefox's `browser` API that Better OneTab
 * uses. It powers the UI preview (`bun run dev:ui`) and the unit tests, and
 * mimics the Firefox rules that matter here (e.g. a tab can only get a title
 * when created discarded; closing a window's last tab closes the window).
 * It is never part of the add-on build.
 */

type Tab = browser.tabs.Tab;
type TabGroupInfo = browser.tabGroups.TabGroup;
type StorageChanges = Record<string, browser.storage.StorageChange>;

export class FakeEvent<Args extends unknown[]> {
  readonly #listeners = new Set<(...args: Args) => unknown>();
  addListener = (listener: (...args: Args) => unknown): void => {
    this.#listeners.add(listener);
  };
  removeListener = (listener: (...args: Args) => unknown): void => {
    this.#listeners.delete(listener);
  };
  hasListener = (listener: (...args: Args) => unknown): boolean => this.#listeners.has(listener);
  emit = (...args: Args): unknown[] => [...this.#listeners].map((listener) => listener(...args));
}

export interface FakeTabSeed {
  url: string;
  title?: string;
  favIconUrl?: string;
  pinned?: boolean;
  active?: boolean;
  highlighted?: boolean;
  incognito?: boolean;
  /** Id of a group from `tabGroups`. */
  groupId?: number;
}

export interface FakeBrowserOptions {
  /** What `runtime.getURL()` resolves against. */
  baseUrl?: string;
  /** One array of tabs per window; the first window is focused. */
  windows?: FakeTabSeed[][];
  tabGroups?: Array<{ id: number; title: string; color: browser.tabGroups.Color }>;
  storage?: Record<string, unknown>;
  /** Called after every storage write (the preview persists to localStorage). */
  onStorageWrite?: (storage: Record<string, unknown>) => void;
}

interface FakeWindow {
  id: number;
  tabs: Tab[];
}

function copy<T>(value: T): T {
  return structuredClone(value);
}

export function createFakeBrowser(options: FakeBrowserOptions = {}) {
  const baseUrl = options.baseUrl ?? "moz-extension://better-onetab-test/";
  const windows = new Map<number, FakeWindow>();
  const groups = new Map<number, TabGroupInfo>();
  const storage: Record<string, unknown> = structuredClone(options.storage ?? {});
  let nextTabId = 1;
  let nextWindowId = 1;
  let nextGroupId = 1000;
  let focusedWindowId = -1;

  const allTabs = () => [...windows.values()].flatMap((window) => window.tabs);

  function findTab(tabId: number): Tab {
    const tab = allTabs().find((candidate) => candidate.id === tabId);
    if (!tab) throw new Error(`Invalid tab ID: ${tabId}`);
    return tab;
  }

  function windowOf(windowId: number | undefined): FakeWindow {
    const window = windows.get(
      windowId === undefined || windowId === -2 ? focusedWindowId : windowId,
    );
    if (!window) throw new Error(`Invalid window ID: ${windowId}`);
    return window;
  }

  function makeTab(windowId: number, seed: FakeTabSeed): Tab {
    return {
      id: nextTabId++,
      windowId,
      index: 0,
      url: seed.url,
      title: seed.title ?? seed.url,
      favIconUrl: seed.favIconUrl,
      pinned: seed.pinned ?? false,
      active: seed.active ?? false,
      highlighted: seed.highlighted ?? seed.active ?? false,
      incognito: seed.incognito ?? false,
      discarded: false,
      groupId: seed.groupId ?? -1,
    };
  }

  function reindex(window: FakeWindow) {
    window.tabs.forEach((tab, index) => (tab.index = index));
  }

  function activate(window: FakeWindow, tab: Tab) {
    for (const other of window.tabs) other.active = other.highlighted = false;
    tab.active = tab.highlighted = true;
  }

  function openWindow(seeds: FakeTabSeed[]): FakeWindow {
    const window: FakeWindow = { id: nextWindowId++, tabs: [] };
    windows.set(window.id, window);
    for (const seed of seeds.length > 0 ? seeds : [{ url: "about:newtab" }]) {
      window.tabs.push(makeTab(window.id, seed));
    }
    reindex(window);
    const first = window.tabs[0];
    if (first && !window.tabs.some((tab) => tab.active)) activate(window, first);
    for (const tab of window.tabs) {
      const group = groups.get(tab.groupId ?? -1);
      if (group) group.windowId = window.id;
    }
    return window;
  }

  function windowInfo(window: FakeWindow, populate = false): browser.windows.Window {
    return {
      id: window.id,
      focused: window.id === focusedWindowId,
      incognito: false,
      alwaysOnTop: false,
      type: "normal",
      tabs: populate ? window.tabs.map(copy) : undefined,
    };
  }

  for (const group of options.tabGroups ?? []) {
    groups.set(group.id, { ...group, collapsed: false, windowId: -1 });
  }
  for (const seeds of options.windows ?? [[]]) openWindow(seeds);
  focusedWindowId = windows.keys().next().value ?? -1;

  // --- tabs -----------------------------------------------------------------

  const tabs = {
    async query(info: Parameters<typeof browser.tabs.query>[0] = {}) {
      const windowId = info.windowId === -2 ? focusedWindowId : info.windowId;
      return allTabs()
        .filter(
          (tab) =>
            (windowId === undefined || tab.windowId === windowId) &&
            (info.currentWindow === undefined ||
              (tab.windowId === focusedWindowId) === info.currentWindow) &&
            (info.active === undefined || tab.active === info.active) &&
            (info.highlighted === undefined || tab.highlighted === info.highlighted) &&
            (info.pinned === undefined || tab.pinned === info.pinned),
        )
        .map(copy);
    },

    async get(tabId: number) {
      return copy(findTab(tabId));
    },

    async create(properties: Parameters<typeof browser.tabs.create>[0]) {
      const window = windowOf(properties.windowId);
      const url = properties.url ?? "about:newtab";
      if (/^(about:(?!blank|newtab)|file:|javascript:|data:|chrome:)/.test(url)) {
        throw new Error(`Illegal URL: ${url}`);
      }
      if (properties.title !== undefined && !properties.discarded) {
        throw new Error("Title may only be set for discarded tabs.");
      }
      if (properties.discarded && properties.active) {
        throw new Error("Active tabs cannot be created and discarded.");
      }
      const tab = makeTab(window.id, { url, title: properties.title, pinned: properties.pinned });
      tab.discarded = properties.discarded ?? false;
      window.tabs.splice(properties.index ?? window.tabs.length, 0, tab);
      reindex(window);
      if (properties.active ?? true) activate(window, tab);
      return copy(tab);
    },

    async update(tabId: number, properties: Parameters<typeof browser.tabs.update>[1]) {
      const tab = findTab(tabId);
      if (properties.active) activate(windowOf(tab.windowId), tab);
      if (properties.url !== undefined) tab.url = properties.url;
      if (properties.pinned !== undefined) tab.pinned = properties.pinned;
      return copy(tab);
    },

    async remove(tabIds: number | number[]) {
      const ids = new Set(Array.isArray(tabIds) ? tabIds : [tabIds]);
      // Deleting from a Map while iterating it is safe.
      for (const window of windows.values()) {
        const wasActiveRemoved = window.tabs.some((tab) => tab.active && ids.has(tab.id ?? -1));
        window.tabs = window.tabs.filter((tab) => !ids.has(tab.id ?? -1));
        reindex(window);
        const last = window.tabs.at(-1);
        // Like Firefox: closing a window's last tab closes the window.
        if (!last) windows.delete(window.id);
        else if (wasActiveRemoved) activate(window, last);
      }
      if (!windows.has(focusedWindowId)) focusedWindowId = windows.keys().next().value ?? -1;
    },

    async group({ tabIds, groupId, createProperties }: Parameters<typeof browser.tabs.group>[0]) {
      const ids = Array.isArray(tabIds) ? tabIds : [tabIds];
      const first = findTab(ids[0] ?? -1);
      const id = groupId ?? nextGroupId++;
      if (!groups.has(id)) {
        groups.set(id, {
          id,
          title: "",
          color: "grey",
          collapsed: false,
          windowId: createProperties?.windowId ?? first.windowId ?? -1,
        });
      }
      for (const tabId of ids) findTab(tabId).groupId = id;
      return id;
    },
  };

  const tabGroups = {
    async get(groupId: number) {
      const group = groups.get(groupId);
      if (!group) throw new Error(`No group with id: ${groupId}`);
      return { ...group };
    },
    async update(groupId: number, properties: Parameters<typeof browser.tabGroups.update>[1]) {
      const group = groups.get(groupId);
      if (!group) throw new Error(`No group with id: ${groupId}`);
      Object.assign(group, properties);
      return { ...group };
    },
    async query() {
      return [...groups.values()].map(copy);
    },
  };

  // --- windows --------------------------------------------------------------

  const windowsApi = {
    WINDOW_ID_NONE: -1,
    WINDOW_ID_CURRENT: -2,
    async getCurrent() {
      return windowInfo(windowOf(focusedWindowId));
    },
    async getLastFocused() {
      return windowInfo(windowOf(focusedWindowId));
    },
    async getAll() {
      return [...windows.values()].map((window) => windowInfo(window, true));
    },
    async create(properties: Parameters<typeof browser.windows.create>[0] = {}) {
      const urls =
        properties.url === undefined
          ? []
          : Array.isArray(properties.url)
            ? properties.url
            : [properties.url];
      const window = openWindow(urls.map((url) => ({ url })));
      focusedWindowId = window.id;
      return windowInfo(window, true);
    },
    async update(windowId: number, properties: Parameters<typeof browser.windows.update>[1]) {
      if (properties.focused) focusedWindowId = windowOf(windowId).id;
      return windowInfo(windowOf(windowId));
    },
  };

  // --- storage --------------------------------------------------------------

  const onStorageChanged = new FakeEvent<[StorageChanges, string]>();

  const local = {
    async get(keys?: string | string[] | Record<string, unknown> | null) {
      if (keys === undefined || keys === null) return copy(storage);
      const defaults = typeof keys === "object" && !Array.isArray(keys) ? keys : {};
      const names =
        typeof keys === "string" ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
      const result: Record<string, unknown> = {};
      for (const name of names) {
        if (name in storage) result[name] = copy(storage[name]);
        else if (name in defaults) result[name] = defaults[name];
      }
      return result;
    },
    async set(items: Record<string, unknown>) {
      const changes: StorageChanges = {};
      for (const [key, value] of Object.entries(items)) {
        changes[key] = { oldValue: storage[key], newValue: copy(value) };
        storage[key] = copy(value);
      }
      options.onStorageWrite?.(copy(storage));
      // Firefox notifies listeners asynchronously.
      queueMicrotask(() => onStorageChanged.emit(changes, "local"));
    },
    async remove(keys: string | string[]) {
      const changes: StorageChanges = {};
      for (const key of Array.isArray(keys) ? keys : [keys]) {
        changes[key] = { oldValue: storage[key] };
        delete storage[key];
      }
      options.onStorageWrite?.(copy(storage));
      queueMicrotask(() => onStorageChanged.emit(changes, "local"));
    },
  };

  // --- runtime, menus, commands ---------------------------------------------

  const onMessage = new FakeEvent<[unknown, browser.runtime.MessageSender]>();

  const runtime = {
    id: "better-onetab@preview",
    getURL: (path: string) => new URL(path.replace(/^\//, ""), baseUrl).href,
    getManifest: () => ({ manifest_version: 3, name: "Better OneTab", version: "0.0.0-preview" }),
    onMessage,
    onInstalled: new FakeEvent<[unknown]>(),
    onStartup: new FakeEvent<[]>(),
    async sendMessage(message: unknown) {
      // Like Firefox: the first listener that returns something answers.
      const answer = onMessage.emit(message, {}).find((result) => result !== undefined);
      if (answer === undefined) {
        throw new Error("Could not establish connection. Receiving end does not exist.");
      }
      return answer;
    },
  };

  const menus = {
    create: () => 0,
    removeAll: async () => undefined,
    onClicked: new FakeEvent<[browser.menus.OnClickData, Tab | undefined]>(),
  };

  const commands = {
    onCommand: new FakeEvent<[string, Tab | undefined]>(),
    getAll: async () => [
      { name: "save-window", shortcut: "Alt+Shift+S", description: "Save all tabs in this window" },
      { name: "open-manager", shortcut: "Alt+Shift+M", description: "Open Better OneTab" },
    ],
    openShortcutSettings: async () => undefined,
  };

  const api = {
    runtime,
    tabs,
    tabGroups,
    windows: windowsApi,
    storage: { local, onChanged: onStorageChanged },
    menus,
    commands,
  } as unknown as typeof browser;

  /** Read-only views of the fake's state, for tests. */
  const state = {
    windows: () =>
      [...windows.values()].map((window) => ({ id: window.id, tabs: window.tabs.map(copy) })),
    groups: () => [...groups.values()].map(copy),
    storage: () => copy(storage),
    focusedWindowId: () => focusedWindowId,
  };

  return { api, state };
}

export type FakeBrowser = ReturnType<typeof createFakeBrowser>;
