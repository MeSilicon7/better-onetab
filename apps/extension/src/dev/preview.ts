import { createFakeBrowser } from "./fake-browser";
import { previewData, previewTabGroups, previewWindow } from "./seed";

const STORAGE_KEY = "better-onetab:preview-storage";

/**
 * Turns a plain web page into a Better OneTab page: installs the fake `browser`
 * API with sample data, and runs the background page's listeners here.
 * Saved data persists in localStorage; run `betterOneTabPreview.reset()` in the
 * console to start over.
 */
export async function installPreview(): Promise<void> {
  const fake = createFakeBrowser({
    baseUrl: `${location.origin}/`,
    windows: [previewWindow],
    tabGroups: previewTabGroups,
    storage: readSaved() ?? { data: previewData() },
    onStorageWrite: (storage) => localStorage.setItem(STORAGE_KEY, JSON.stringify(storage)),
  });

  Object.assign(globalThis, {
    browser: fake.api,
    betterOneTabPreview: {
      state: fake.state,
      reset() {
        localStorage.removeItem(STORAGE_KEY);
        location.reload();
      },
    },
  });

  await import("../background/index");
  console.info(
    "Better OneTab preview: fake browser API with sample data. betterOneTabPreview.reset() starts over.",
  );
}

function readSaved(): Record<string, unknown> | undefined {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return typeof saved === "object" && saved !== null
      ? (saved as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}
