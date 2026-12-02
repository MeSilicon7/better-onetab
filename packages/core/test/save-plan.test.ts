import { describe, expect, test } from "bun:test";
import { planSave, type OpenTab, type SavePlanOptions } from "../src";

const OPTIONS: SavePlanOptions = {
  includePinned: false,
  skipDuplicates: true,
  closeBlankTabs: true,
  ownUrlPrefix: "moz-extension://better-onetab/",
  now: 1_000,
};

let nextId = 1;
function open(url: string, extra: Partial<OpenTab> = {}): OpenTab {
  return { id: nextId++, windowId: 1, url, title: url, ...extra };
}

describe("planSave", () => {
  test("saves web pages, closes blanks, leaves pinned, private and browser pages open", () => {
    const tabs = [
      open("https://mail.test/", { pinned: true }),
      open("https://a.test/"),
      open("about:newtab"),
      open("about:preferences"),
      open("https://secret.test/", { incognito: true }),
      open("moz-extension://better-onetab/manager/index.html"),
      open("https://b.test/"),
    ];
    const plan = planSave(tabs, OPTIONS);

    expect(plan.groups).toHaveLength(1);
    expect(plan.groups[0]!.tabs.map((t) => t.url)).toEqual(["https://a.test/", "https://b.test/"]);
    expect(plan.closeTabIds).toEqual([tabs[1]!.id, tabs[2]!.id, tabs[6]!.id]);
    expect(plan.savedCount).toBe(2);
    expect(plan.leftOpen).toBe(3); // pinned, about:preferences, private
  });

  test("Firefox tab groups become their own named, coloured groups", () => {
    const tabs = [
      open("https://a.test/", { groupId: 7 }),
      open("https://loose.test/"),
      open("https://b.test/", { groupId: 7 }),
      open("https://c.test/", { groupId: 9 }),
    ];
    const plan = planSave(tabs, {
      ...OPTIONS,
      nativeGroups: new Map([
        [7, { title: "Research", color: "blue" }],
        [9, { title: "Odd colour", color: "chartreuse" }],
      ]),
    });

    expect(plan.groups.map((g) => [g.name, g.color, g.tabs.length])).toEqual([
      ["Research", "blue", 2],
      ["", undefined, 1],
      ["Odd colour", undefined, 1],
    ]);
    // Tab-strip order survives the newest-first sort.
    expect(plan.groups.map((g) => g.createdAt)).toEqual([1_000, 999, 998]);
  });

  test("each window gets its own group", () => {
    const plan = planSave(
      [open("https://a.test/", { windowId: 1 }), open("https://b.test/", { windowId: 2 })],
      OPTIONS,
    );
    expect(plan.groups).toHaveLength(2);
  });

  test("duplicates are closed but not saved twice", () => {
    const tabs = [open("https://a.test/"), open("https://a.test/"), open("https://saved.test/")];
    const plan = planSave(tabs, { ...OPTIONS, alreadySaved: new Set(["https://saved.test/"]) });

    expect(plan.groups[0]!.tabs.map((t) => t.url)).toEqual(["https://a.test/"]);
    expect(plan.closeTabIds).toHaveLength(3);
    expect(plan.savedCount).toBe(1);
    expect(plan.duplicates).toBe(2);
  });

  test("options: include pinned, keep duplicates, keep blank tabs", () => {
    const tabs = [
      open("https://p.test/", { pinned: true }),
      open("https://a.test/"),
      open("https://a.test/"),
      open("about:blank"),
    ];
    const plan = planSave(tabs, {
      ...OPTIONS,
      includePinned: true,
      skipDuplicates: false,
      closeBlankTabs: false,
    });

    expect(plan.groups[0]!.tabs.map((t) => [t.url, t.pinned])).toEqual([
      ["https://p.test/", true],
      ["https://a.test/", undefined],
      ["https://a.test/", undefined],
    ]);
    expect(plan.closeTabIds).toHaveLength(3);
  });

  test("nothing to save", () => {
    const plan = planSave([open("about:preferences")], OPTIONS);
    expect(plan).toEqual({
      groups: [],
      closeTabIds: [],
      savedCount: 0,
      duplicates: 0,
      leftOpen: 1,
    });
  });
});
