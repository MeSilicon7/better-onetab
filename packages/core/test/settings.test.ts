import { describe, expect, test } from "bun:test";
import { DEFAULT_SETTINGS, parseSettings } from "../src";

describe("settings", () => {
  test("defaults", () => {
    expect(DEFAULT_SETTINGS).toEqual({
      theme: "system",
      accent: "blue",
      includePinned: false,
      skipDuplicates: true,
      keepAfterRestore: false,
      lazyRestore: true,
      openManagerAfterSave: true,
    });
  });

  test("invalid values fall back to defaults; unknown keys are dropped", () => {
    expect(
      parseSettings({ theme: "neon", includePinned: "yes", extra: 1, accent: "green" }),
    ).toEqual({
      ...DEFAULT_SETTINGS,
      accent: "green",
    });
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
});
