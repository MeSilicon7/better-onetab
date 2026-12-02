import { describe, expect, test } from "bun:test";
import {
  DEFAULT_SETTINGS,
  addGroups,
  emptyData,
  newGroup,
  toSavedTab,
  type SavedTab,
  type Settings,
  type TabGroup,
} from "@better-onetab/core";
import { handleMessage } from "../src/background/handle-message";
import {
  createFakeBrowser,
  type FakeBrowser,
  type FakeBrowserOptions,
} from "../src/dev/fake-browser";
import { isMessage } from "../src/services/messages";
import { loadData, updateData } from "../src/services/store";

const BASE = "moz-extension://better-onetab-test/";
const MANAGER = `${BASE}manager/index.html`;

function install(options: FakeBrowserOptions = {}): FakeBrowser {
  const fake = createFakeBrowser({ baseUrl: BASE, ...options });
  Object.assign(globalThis, { browser: fake.api });
  return fake;
}

function tab(url: string, title = ""): SavedTab {
  return toSavedTab({ url, title })!;
}

function stored(groups: TabGroup[], settings: Partial<Settings> = {}) {
  return { data: { version: 1, groups }, settings: { ...DEFAULT_SETTINGS, ...settings } };
}

describe("saving tabs", () => {
  test("saves web pages into groups, leaves the rest open, and shows Better OneTab", async () => {
    const fake = install({
      windows: [
        [
          { url: "https://mail.test/", pinned: true },
          { url: "https://a.test/", title: "A", groupId: 7, active: true },
          { url: "https://b.test/", title: "B", groupId: 7 },
          { url: "https://c.test/", title: "C" },
          { url: "about:preferences" },
          { url: "about:newtab" },
          { url: "https://c.test/", title: "C again" },
        ],
      ],
      tabGroups: [{ id: 7, title: "Research", color: "blue" }],
    });

    expect(await handleMessage({ type: "save", scope: "window", windowId: 1 })).toEqual({
      saved: 3,
      groups: 2,
      leftOpen: 2,
    });

    const data = await loadData();
    expect(data.groups.map((g) => [g.name, g.color ?? null, g.tabs.map((t) => t.title)])).toEqual([
      ["Research", "blue", ["A", "B"]],
      ["", null, ["C"]],
    ]);

    const [window] = fake.state.windows();
    expect(window!.tabs.map((t) => t.url)).toEqual([
      "https://mail.test/",
      "about:preferences",
      MANAGER,
    ]);
    expect(window!.tabs.at(-1)!.active).toBe(true);
  });

  test("keeps the window open even when Better OneTab isn't set to show itself", async () => {
    const fake = install({
      windows: [[{ url: "https://a.test/", active: true }]],
      storage: stored([], { openManagerAfterSave: false }),
    });
    await handleMessage({ type: "save", scope: "window", windowId: 1 });
    expect(fake.state.windows()[0]!.tabs.map((t) => t.url)).toEqual([MANAGER]);
  });

  test("right-clicking one of several selected tabs saves the selection", async () => {
    // In Firefox the active tab is always part of the selection.
    const fake = install({
      windows: [
        [
          { url: "https://a.test/", active: true },
          { url: "https://b.test/" },
          { url: "https://c.test/", highlighted: true },
        ],
      ],
    });
    const c = fake.state.windows()[0]!.tabs[2];
    await handleMessage({ type: "save", scope: "tab", windowId: 1, tabId: c!.id });
    expect((await loadData()).groups[0]!.tabs.map((t) => t.url)).toEqual([
      "https://a.test/",
      "https://c.test/",
    ]);
  });

  test("doesn't save the same page twice", async () => {
    const existing = newGroup({ tabs: [tab("https://a.test/")] });
    install({
      windows: [[{ url: "https://a.test/", active: true }, { url: "https://b.test/" }]],
      storage: stored([existing]),
    });
    const result = await handleMessage({ type: "save", scope: "window", windowId: 1 });
    expect(result).toMatchObject({ saved: 1 });
    expect((await loadData()).groups).toHaveLength(2);
  });
});

describe("restoring", () => {
  test("reopens tabs unloaded, recreates the Firefox tab group, and removes the group", async () => {
    const group = newGroup({
      name: "Research",
      color: "blue",
      tabs: [tab("https://a.test/", "A"), tab("https://b.test/", "B")],
    });
    const fake = install({ windows: [[{ url: MANAGER, active: true }]], storage: stored([group]) });

    expect(await handleMessage({ type: "restore", groupId: group.id, windowId: 1 })).toEqual({
      restored: 2,
      removed: true,
    });

    const restored = fake.state.windows()[0]!.tabs.slice(1);
    expect(restored.map((t) => [t.url, t.title, t.discarded, t.active])).toEqual([
      ["https://a.test/", "A", true, false],
      ["https://b.test/", "B", true, false],
    ]);
    const [native] = fake.state.groups();
    expect(native).toMatchObject({ title: "Research", color: "blue" });
    expect(restored.every((t) => t.groupId === native!.id)).toBe(true);
    expect((await loadData()).groups).toEqual([]);
  });

  test("locked groups stay, and tabs load right away when lazy restore is off", async () => {
    const group = newGroup({ tabs: [tab("https://a.test/", "A")] });
    group.locked = true;
    const fake = install({
      windows: [[{ url: MANAGER, active: true }]],
      storage: stored([group], { lazyRestore: false }),
    });

    expect(await handleMessage({ type: "restore", groupId: group.id, windowId: 1 })).toEqual({
      restored: 1,
      removed: false,
    });
    expect(fake.state.windows()[0]!.tabs[1]!.discarded).toBe(false);
    expect(fake.state.groups()).toEqual([]); // no colour, so no Firefox tab group
    expect((await loadData()).groups).toHaveLength(1);
  });

  test("restores into a new window", async () => {
    const group = newGroup({ tabs: [tab("https://a.test/"), tab("https://b.test/")] });
    const fake = install({ windows: [[{ url: MANAGER, active: true }]], storage: stored([group]) });

    await handleMessage({ type: "restore", groupId: group.id, newWindow: true });
    const windows = fake.state.windows();
    expect(windows).toHaveLength(2);
    expect(windows[1]!.tabs.map((t) => t.url)).toEqual(["https://a.test/", "https://b.test/"]);
  });

  test("opening one saved tab takes it off the list", async () => {
    const group = newGroup({ tabs: [tab("https://a.test/"), tab("https://b.test/")] });
    const fake = install({ windows: [[{ url: MANAGER, active: true }]], storage: stored([group]) });

    await handleMessage({
      type: "open-tab",
      groupId: group.id,
      tabId: group.tabs[0]!.id,
      windowId: 1,
    });
    expect(fake.state.windows()[0]!.tabs.at(-1)).toMatchObject({
      url: "https://a.test/",
      active: true,
    });
    expect((await loadData()).groups[0]!.tabs.map((t) => t.url)).toEqual(["https://b.test/"]);
  });
});

describe("storage", () => {
  test("concurrent writes don't overwrite each other", async () => {
    install();
    await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        updateData((data) =>
          addGroups(data, [newGroup({ tabs: [tab(`https://site${i}.test/`)] })]),
        ),
      ),
    );
    expect((await loadData()).groups).toHaveLength(25);
  });

  test("broken stored data loads as empty instead of crashing", async () => {
    install({ storage: { data: "corrupted" } });
    expect(await loadData()).toEqual(emptyData());
  });
});

describe("background page", () => {
  test("isMessage only accepts known requests", () => {
    expect(isMessage({ type: "save", scope: "window" })).toBe(true);
    expect(isMessage({ type: "delete-everything" })).toBe(false);
    expect(isMessage("save")).toBe(false);
  });

  test("registers its listeners and answers runtime messages", async () => {
    const fake = install({
      windows: [[{ url: "https://a.test/", active: true }, { url: "https://b.test/" }]],
    });
    await import("../src/background/index");
    const result = await fake.api.runtime.sendMessage({ type: "save", scope: "tab", windowId: 1 });
    expect(result).toMatchObject({ saved: 1, groups: 1 });
  });
});
