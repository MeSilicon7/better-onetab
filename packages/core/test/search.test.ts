import { describe, expect, test } from "bun:test";
import { newGroup, searchGroups, toSavedTab, type SavedTab } from "../src";

function tab(url: string, title: string): SavedTab {
  return toSavedTab({ url, title })!;
}

const groups = [
  newGroup({
    name: "Thesis reading",
    tabs: [
      tab("https://arxiv.org/abs/1706.03762", "Attention Is All You Need"),
      tab("https://www.jstor.org/stable/1", "Bowling Alone"),
    ],
  }),
  newGroup({
    name: "",
    tabs: [
      tab("https://news.example/today", "Morning news"),
      tab("https://arxiv.org/abs/2", "Scaling laws"),
    ],
  }),
];

describe("searchGroups", () => {
  test("empty query returns everything", () => {
    expect(searchGroups(groups, "  ")).toHaveLength(2);
  });

  test("matches titles and URLs, case-insensitively", () => {
    const result = searchGroups(groups, "ARXIV");
    expect(result.map((m) => m.tabs.length)).toEqual([1, 1]);
  });

  test("every word must match; a word may match the group name", () => {
    const result = searchGroups(groups, "thesis arxiv");
    expect(result).toHaveLength(1);
    expect(result[0]!.tabs.map((t) => t.title)).toEqual(["Attention Is All You Need"]);
  });

  test("a matching group name shows all its tabs", () => {
    const result = searchGroups(groups, "thesis");
    expect(result[0]!.tabs).toHaveLength(2);
  });

  test("no match returns nothing", () => {
    expect(searchGroups(groups, "zebra")).toEqual([]);
  });
});
