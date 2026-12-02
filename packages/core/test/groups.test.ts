import { describe, expect, test } from "bun:test";
import {
  addGroups,
  dedupeTabs,
  emptyData,
  newGroup,
  reinsertGroup,
  reinsertTab,
  removeGroup,
  removeTab,
  sanitizeData,
  savedUrls,
  sortGroups,
  toSavedTab,
  updateGroup,
  type SavedTab,
  type TabsData,
} from "../src";

function tab(url: string, title = url): SavedTab {
  const saved = toSavedTab({ url, title });
  if (!saved) throw new Error(`not restorable: ${url}`);
  return saved;
}

function sample(): TabsData {
  return addGroups(emptyData(), [
    newGroup({ name: "Reading", tabs: [tab("https://a.test/"), tab("https://b.test/")], now: 100 }),
    newGroup({ name: "Shopping", tabs: [tab("https://c.test/")], now: 200 }),
  ]);
}

describe("toSavedTab", () => {
  test("returns null for pages that can't be reopened", () => {
    expect(toSavedTab({ url: "about:config" })).toBeNull();
  });

  test("keeps small favicons and the pinned flag", () => {
    const saved = toSavedTab({
      url: "https://a.test",
      title: "  A  ",
      favIconUrl: "https://a.test/favicon.ico",
      pinned: true,
    });
    expect(saved).toMatchObject({
      url: "https://a.test/",
      title: "A",
      favIconUrl: "https://a.test/favicon.ico",
      pinned: true,
    });
  });

  test("drops huge inline favicons", () => {
    const huge = `data:image/png;base64,${"A".repeat(20_000)}`;
    expect(toSavedTab({ url: "https://a.test", favIconUrl: huge })?.favIconUrl).toBeUndefined();
  });
});

describe("group operations", () => {
  test("addGroups puts new groups first and ignores empty ones", () => {
    const data = addGroups(sample(), [
      newGroup({ tabs: [] }),
      newGroup({ name: "New", tabs: [tab("https://d.test/")] }),
    ]);
    expect(data.groups.map((g) => g.name)).toEqual(["New", "Reading", "Shopping"]);
  });

  test("updateGroup renames, colours and clears flags", () => {
    const data = sample();
    const id = data.groups[0]!.id;
    let next = updateGroup(data, id, { name: "  Papers ", color: "blue", starred: true }, 999);
    expect(next.groups[0]).toMatchObject({
      name: "Papers",
      color: "blue",
      starred: true,
      updatedAt: 999,
    });

    next = updateGroup(next, id, { color: undefined, starred: false });
    expect(next.groups[0]).not.toHaveProperty("color");
    expect(next.groups[0]).not.toHaveProperty("starred");
  });

  test("removeTab drops a group once it's empty", () => {
    const data = sample();
    const shopping = data.groups[1]!;
    const next = removeTab(data, shopping.id, shopping.tabs[0]!.id);
    expect(next.groups.map((g) => g.name)).toEqual(["Reading"]);
  });

  test("reinsertTab undoes removeTab, even when the group was removed", () => {
    const data = sample();
    const reading = data.groups[0]!;
    const first = reading.tabs[0]!;

    const removed = removeTab(data, reading.id, first.id);
    const restored = reinsertTab(removed, reading, first, 0);
    expect(restored.groups[0]!.tabs.map((t) => t.url)).toEqual([
      "https://a.test/",
      "https://b.test/",
    ]);

    const shopping = data.groups[1]!;
    const gone = removeTab(data, shopping.id, shopping.tabs[0]!.id);
    const back = reinsertTab(gone, shopping, shopping.tabs[0]!, 0);
    expect(back.groups.map((g) => g.name)).toContain("Shopping");
  });

  test("reinsertGroup undoes removeGroup once", () => {
    const data = sample();
    const group = data.groups[0]!;
    const removed = removeGroup(data, group.id);
    const restored = reinsertGroup(removed, group);
    expect(restored.groups).toHaveLength(2);
    expect(reinsertGroup(restored, group).groups).toHaveLength(2);
  });

  test("sortGroups: starred first, then newest", () => {
    const data = sample();
    const sorted = sortGroups(data.groups);
    expect(sorted.map((g) => g.name)).toEqual(["Shopping", "Reading"]);

    const starred = updateGroup(data, data.groups[0]!.id, { starred: true });
    expect(sortGroups(starred.groups).map((g) => g.name)).toEqual(["Reading", "Shopping"]);
  });

  test("dedupeTabs skips URLs already saved or repeated", () => {
    const data = sample();
    const incoming = [tab("https://a.test/"), tab("https://x.test/"), tab("https://x.test/")];
    expect(dedupeTabs(incoming, savedUrls(data)).map((t) => t.url)).toEqual(["https://x.test/"]);
  });
});

describe("sanitizeData", () => {
  test("keeps valid groups and drops broken ones", () => {
    const good = sample().groups[0];
    const data = sanitizeData({ version: 1, groups: [good, { id: "x" }, "junk"] });
    expect(data.groups).toHaveLength(1);
  });

  test("returns empty data for garbage", () => {
    expect(sanitizeData(undefined)).toEqual(emptyData());
    expect(sanitizeData({ groups: "nope" })).toEqual(emptyData());
  });
});
