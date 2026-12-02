/**
 * Background event page. Firefox loads it when one of these events fires and
 * unloads it when idle, so every listener is registered synchronously at the
 * top level, and nothing important is kept in memory between events.
 */
import { isMessage } from "../services/messages";
import { openManager, saveTabs } from "../services/tabs";
import { handleMessage } from "./handle-message";
import { onMenuClicked, reportError, setUpMenus } from "./menus";

browser.runtime.onInstalled.addListener(() => void setUpMenus().catch(reportError));
browser.runtime.onStartup.addListener(() => void setUpMenus().catch(reportError));

browser.menus.onClicked.addListener(onMenuClicked);

browser.commands.onCommand.addListener((command, tab) => {
  const windowId = tab?.windowId;
  if (command === "save-window") saveTabs({ scope: "window", windowId }).catch(reportError);
  if (command === "open-manager") openManager(windowId).catch(reportError);
});

browser.runtime.onMessage.addListener((message: unknown) =>
  // Returning undefined tells Firefox this listener doesn't answer.
  isMessage(message) ? handleMessage(message) : undefined,
);
