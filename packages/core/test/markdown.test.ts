import { describe, expect, test } from "bun:test";
import { ImportError, newGroup, parseImport, toMarkdown, toSavedTab, type SavedTab } from "../src";

function tab(url: string, title = ""): SavedTab {
  return toSavedTab({ url, title })!;
}

const label = (group: { name: string }) => group.name || "Untitled";

describe("toMarkdown", () => {
  test("writes a heading per group and a link per tab", () => {
    const groups = [
      newGroup({
        name: "Reading",
        tabs: [tab("https://a.test/x", "A [draft]"), tab("https://b.test/")],
      }),
      newGroup({ name: "", tabs: [tab("https://en.wikipedia.org/wiki/Foo_(bar)", "Foo")] }),
    ];
    expect(toMarkdown(groups, { title: "Better OneTab", label })).toBe(
      [
        "# Better OneTab",
        "",
        "## Reading",
        "",
        "- [A \\[draft\\]](https://a.test/x)",
        "- [https://b.test/](https://b.test/)",
        "",
        "## Untitled",
        "",
        "- [Foo](<https://en.wikipedia.org/wiki/Foo_(bar)>)",
        "",
      ].join("\n"),
    );
  });

  test("round-trips through parseImport", () => {
    const groups = [
      newGroup({
        name: "Reading",
        tabs: [tab("https://a.test/x", "A [draft] \\ (v2)"), tab("https://b.test/", "B")],
      }),
      newGroup({ name: "Wiki", tabs: [tab("https://en.wikipedia.org/wiki/Foo_(bar)", "Foo")] }),
    ];
    const result = parseImport(toMarkdown(groups, { title: "Better OneTab", label }));
    expect(result.kind).toBe("text");
    expect(result.groups.map((g) => g.name)).toEqual(["Reading", "Wiki"]);
    expect(result.groups.flatMap((g) => g.tabs.map((t) => [t.url, t.title]))).toEqual([
      ["https://a.test/x", "A [draft] \\ (v2)"],
      ["https://b.test/", "B"],
      ["https://en.wikipedia.org/wiki/Foo_(bar)", "Foo"],
    ]);
  });
});

describe("parseImport with text", () => {
  test("a plain URL list becomes one group", () => {
    const result = parseImport("https://a.test\n\nhttps://b.test/page\n", {
      defaultName: "Imported",
    });
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0]!.name).toBe("Imported");
    expect(result.groups[0]!.tabs.map((t) => t.url)).toEqual([
      "https://a.test/",
      "https://b.test/page",
    ]);
  });

  test("reads URL | Title lines (OneTab exports)", () => {
    const result = parseImport("https://a.test/ | Page A\nhttps://b.test/ | B | with pipe");
    expect(result.groups[0]!.tabs.map((t) => t.title)).toEqual(["Page A", "B | with pipe"]);
  });

  test("finds links inside prose and trims punctuation", () => {
    const text = "See https://a.test/x, and (https://b.test/y). Also <https://c.test/>.";
    const urls = parseImport(text).groups[0]!.tabs.map((t) => t.url);
    expect(urls).toEqual(["https://a.test/x", "https://b.test/y", "https://c.test/"]);
  });

  test("keeps the order of mixed links on a line and ignores images", () => {
    const text =
      "https://first.test ![logo](https://img.test/logo.png) [Second](https://second.test)";
    const urls = parseImport(text).groups[0]!.tabs.map((t) => t.url);
    expect(urls).toEqual(["https://first.test/", "https://second.test/"]);
  });

  test("counts links that can't be reopened", () => {
    const result = parseImport("- [Settings](about:preferences)\n- [Ok](https://ok.test)");
    expect(result.skipped).toBe(1);
    expect(result.groups[0]!.tabs).toHaveLength(1);
  });

  test("Markdown that starts with a link is not mistaken for JSON", () => {
    const result = parseImport("[A](https://a.test) and more");
    expect(result.kind).toBe("text");
  });

  test("headings with links use the link text as the group name", () => {
    const result = parseImport("## [Docs](https://docs.test) home\n- https://x.test");
    expect(result.groups[0]!.name).toBe("Docs home");
  });

  test("explains empty or link-free input", () => {
    expect(() => parseImport("   ")).toThrow(ImportError);
    expect(() => parseImport("just some words")).toThrow(/No web links/);
  });
});
