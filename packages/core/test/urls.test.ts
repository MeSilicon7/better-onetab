import { describe, expect, test } from "bun:test";
import { hostnameOf, isBlankUrl, toRestorableUrl, unwrapReaderUrl } from "../src";

describe("toRestorableUrl", () => {
  test("keeps web pages and normalises them", () => {
    expect(toRestorableUrl("https://Example.com")).toBe("https://example.com/");
    expect(toRestorableUrl("  http://example.com/a?b=1#c ")).toBe("http://example.com/a?b=1#c");
  });

  test("rejects pages an extension can't reopen", () => {
    for (const url of [
      "about:preferences",
      "about:newtab",
      "file:///home/me/notes.txt",
      "javascript:alert(1)",
      "data:text/html,hi",
      "moz-extension://abc/manager/index.html",
      "view-source:https://example.com",
      "not a url",
      "",
      undefined,
      null,
    ]) {
      expect(toRestorableUrl(url)).toBeNull();
    }
  });

  test("unwraps Firefox Reader View URLs", () => {
    const reader = "about:reader?url=https%3A%2F%2Fexample.com%2Farticle";
    expect(unwrapReaderUrl(reader)).toBe("https://example.com/article");
    expect(toRestorableUrl(reader)).toBe("https://example.com/article");
  });
});

describe("small helpers", () => {
  test("isBlankUrl", () => {
    expect(isBlankUrl("about:newtab")).toBe(true);
    expect(isBlankUrl("about:blank")).toBe(true);
    expect(isBlankUrl(undefined)).toBe(true);
    expect(isBlankUrl("https://example.com/")).toBe(false);
    expect(isBlankUrl("about:preferences")).toBe(false);
  });

  test("hostnameOf strips www", () => {
    expect(hostnameOf("https://www.example.com/a")).toBe("example.com");
    expect(hostnameOf("nope")).toBe("");
  });
});
