import { openManager, saveTabs } from "../services/tabs";

const ITEMS = {
  saveTab: "save-tab",
  saveWindow: "save-window",
  saveAllWindows: "save-all-windows",
  openManager: "open-manager",
} as const;

/** Right-click menus on tabs and on the toolbar button. */
export async function setUpMenus(): Promise<void> {
  // Menus can outlive an unloaded event page; start from a clean slate.
  await browser.menus.removeAll();
  browser.menus.create({ id: ITEMS.saveTab, title: "Save to Better OneTab", contexts: ["tab"] });
  browser.menus.create({
    id: ITEMS.saveWindow,
    title: "Save all tabs in this window",
    contexts: ["tab", "action"],
  });
  browser.menus.create({
    id: ITEMS.saveAllWindows,
    title: "Save tabs from all windows",
    contexts: ["action"],
  });
  browser.menus.create({
    id: ITEMS.openManager,
    title: "Open Better OneTab",
    contexts: ["action"],
  });
}

export function onMenuClicked(info: browser.menus.OnClickData, tab?: browser.tabs.Tab): void {
  const windowId = tab?.windowId;
  let action: Promise<unknown> | undefined;
  switch (info.menuItemId) {
    case ITEMS.saveTab:
      action = saveTabs({ scope: "tab", windowId, tabId: tab?.id });
      break;
    case ITEMS.saveWindow:
      action = saveTabs({ scope: "window", windowId });
      break;
    case ITEMS.saveAllWindows:
      action = saveTabs({ scope: "all-windows", windowId });
      break;
    case ITEMS.openManager:
      action = openManager(windowId);
      break;
  }
  action?.catch(reportError);
}

export function reportError(error: unknown): void {
  console.error("Better OneTab:", error);
}
