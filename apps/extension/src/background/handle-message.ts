import type { Message } from "../services/messages";
import { openManager, openSavedTab, restoreGroup, saveTabs } from "../services/tabs";

/** Routes a page's request to the matching tab action. */
export function handleMessage(message: Message): Promise<unknown> {
  switch (message.type) {
    case "save":
      return saveTabs(message);
    case "restore":
      return restoreGroup(message);
    case "open-tab":
      return openSavedTab(message);
    case "open-manager":
      return openManager(message.windowId);
  }
}
