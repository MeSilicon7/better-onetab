/**
 * The extension manifest, written to dist/manifest.json at build time
 * (see vite.config.ts). The version comes from package.json.
 */
export function createManifest(version: string): browser._manifest.WebExtensionManifest {
  return {
    manifest_version: 3,
    name: "Better OneTab",
    version,
    description:
      "Save open tabs into tidy groups, restore them later, and back them up as JSON or Markdown.",
    icons: ICONS,
    action: {
      default_title: "Better OneTab",
      default_popup: "popup/index.html",
      default_icon: { 16: ICONS[16], 32: ICONS[32] },
    },
    // Firefox runs MV3 background scripts as an event page (no service worker).
    background: { scripts: ["background.js"], type: "module" },
    permissions: [
      "tabs", // read tab URLs and titles to save them
      "tabGroups", // keep Firefox tab group names and colours
      "storage", // keep saved groups on this computer
      "menus", // right-click menu on tabs and the toolbar button
    ],
    commands: {
      "save-window": {
        suggested_key: { default: "Alt+Shift+S" },
        description: "Save all tabs in this window",
      },
      "open-manager": {
        suggested_key: { default: "Alt+Shift+M" },
        description: "Open Better OneTab",
      },
    },
    browser_specific_settings: {
      gecko: {
        // Never change this after the first AMO upload: the listing, updates and
        // users' saved groups are tied to it. e2e/firefox.ts repeats it.
        id: "better-onetab@mesilicon7.github.io",
        // tabGroups needs 139+; data_collection_permissions needs 140+ on desktop
        // and 142+ on Android, so 142 keeps web-ext lint clean for both.
        strict_min_version: "142.0",
        // Required for new add-ons since Nov 2025. Nothing leaves the browser.
        data_collection_permissions: { required: ["none"] },
      },
    },
  };
}

const ICONS = {
  16: "icons/icon-16.png",
  32: "icons/icon-32.png",
  48: "icons/icon-48.png",
  96: "icons/icon-96.png",
  128: "icons/icon-128.png",
};
