import { describe, expect, test } from "bun:test";
import {
  BACKUP_FORMAT,
  DEFAULT_SETTINGS,
  ImportError,
  createBackup,
  newGroup,
  parseImport,
  stringifyBackup,
  toSavedTab,
  type SavedTab,
} from "../src";

function tab(url: string, title = ""): SavedTab {
  return toSavedTab({ url, title })!;
}

describe("JSON backup", () => {
  test("round-trips groups, colours, flags and settings with fresh ids", () => {
    const group = newGroup({
      name: "Research",
      color: "purple",
      tabs: [tab("https://a.test/", "A"), { ...tab("https://b.test/", "B"), pinned: true }],
      now: 1_700_000_000_000,
    });
    group.starred = true;
    group.locked = true;

    const settings = { ...DEFAULT_SETTINGS, theme: "dark" as const, accent: "violet" as const };
    const text = stringifyBackup(
      createBackup([group], {
        now: new Date("2026-12-02T02:00:00Z"),
        settings,
        appVersion: "0.1.0",
      }),
    );
    expect(JSON.parse(text)).toMatchObject({
      format: BACKUP_FORMAT,
      version: 1,
      exportedAt: "2026-12-02T02:00:00.000Z",
    });

    const result = parseImport(text);
    expect(result.kind).toBe("backup");
    expect(result.skipped).toBe(0);
    expect(result.settings).toEqual(settings);

    const [imported] = result.groups;
    expect(imported).toMatchObject({
      name: "Research",
      color: "purple",
      starred: true,
      locked: true,
      createdAt: 1_700_000_000_000,
    });
    expect(imported!.tabs.map((t) => [t.url, t.title, t.pinned])).toEqual([
      ["https://a.test/", "A", undefined],
      ["https://b.test/", "B", true],
    ]);
    expect(imported!.id).not.toBe(group.id);
    expect(imported!.tabs[0]!.id).not.toBe(group.tabs[0]!.id);
  });

  test("is lenient with hand-edited files", () => {
    const text = JSON.stringify({
      groups: [
        {
          name: 42,
          color: "chartreuse",
          createdAt: "2025-01-02T03:04:05Z",
          tabs: [{ url: "https://ok.test" }, { url: "about:config" }, { title: "no url" }, "junk"],
        },
        { name: "Only bad", tabs: [{ url: "file:///etc/passwd" }] },
      ],
      settings: { theme: "neon", lazyRestore: false },
    });

    const result = parseImport(text);
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0]).toMatchObject({
      name: "",
      createdAt: Date.parse("2025-01-02T03:04:05Z"),
    });
    expect(result.groups[0]).not.toHaveProperty("color");
    // about:config, the tab without a URL, "junk", and the file:// tab in the second group.
    expect(result.skipped).toBe(4);
    expect(result.settings).toMatchObject({ theme: "system", lazyRestore: false });
  });

  test("accepts a bare array of groups", () => {
    const result = parseImport(JSON.stringify([{ name: "x", tabs: [{ url: "https://x.test" }] }]));
    expect(result.groups[0]!.tabs[0]!.url).toBe("https://x.test/");
  });

  test("explains what's wrong with unusable files", () => {
    expect(() => parseImport('{"groups": [')).toThrow(ImportError);
    expect(() => parseImport('{"hello": "world"}')).toThrow(/no saved groups/);
    expect(() => parseImport('{"groups": [{"tabs": [{"url": "about:blank"}]}]}')).toThrow(
      /no tabs/,
    );
  });
});
