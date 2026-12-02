import {
  reinsertGroup,
  reinsertTab,
  removeGroup,
  removeTab,
  toMarkdown,
  updateGroup,
  type GroupPatch,
  type SavedTab,
  type TabGroup,
} from "@better-onetab/core";
import { useToast } from "@better-onetab/ui";
import { useMemo } from "react";
import { send } from "../../services/messages";
import { changeData } from "../../state/data";
import { groupExportTitle, groupTitle, plural } from "../shared/format";

async function currentWindowId(): Promise<number | undefined> {
  return (await browser.windows.getCurrent()).id;
}

function shorten(text: string, max = 48): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Every action on a group or saved tab, with feedback and undo. */
export function useGroupActions() {
  const toast = useToast();

  return useMemo(() => {
    /** Runs a task and turns failures into a toast instead of a silent console error. */
    const attempt = async (task: () => Promise<unknown>): Promise<void> => {
      try {
        await task();
      } catch (error) {
        console.error("Better OneTab:", error);
        toast({ message: errorMessage(error), tone: "danger" });
      }
    };

    return {
      restore: (group: TabGroup, newWindow = false) =>
        attempt(async () => {
          const windowId = newWindow ? undefined : await currentWindowId();
          const result = await send("restore", { groupId: group.id, windowId, newWindow });
          toast({ message: `Restored ${plural(result.restored, "tab")}` });
        }),

      openTab: (group: TabGroup, tab: SavedTab) =>
        attempt(async () =>
          send("open-tab", { groupId: group.id, tabId: tab.id, windowId: await currentWindowId() }),
        ),

      removeTab: (group: TabGroup, tab: SavedTab) =>
        attempt(async () => {
          const index = group.tabs.findIndex((candidate) => candidate.id === tab.id);
          await changeData((data) => removeTab(data, group.id, tab.id));
          toast({
            message: `Removed “${shorten(tab.title || tab.url)}”`,
            action: {
              label: "Undo",
              onAction: () =>
                void attempt(() => changeData((data) => reinsertTab(data, group, tab, index))),
            },
          });
        }),

      removeGroup: (group: TabGroup) =>
        attempt(async () => {
          await changeData((data) => removeGroup(data, group.id));
          toast({
            message: `Deleted “${shorten(groupTitle(group))}” and its ${plural(group.tabs.length, "tab")}`,
            action: {
              label: "Undo",
              onAction: () => void attempt(() => changeData((data) => reinsertGroup(data, group))),
            },
          });
        }),

      update: (group: TabGroup, patch: GroupPatch) =>
        attempt(() => changeData((data) => updateGroup(data, group.id, patch))),

      copyLinks: (group: TabGroup) =>
        attempt(async () => {
          await navigator.clipboard.writeText(toMarkdown([group], { label: groupExportTitle }));
          toast({ message: `Copied ${plural(group.tabs.length, "link")} as Markdown` });
        }),

      saveWindow: () =>
        attempt(async () => {
          const result = await send("save", { scope: "window", windowId: await currentWindowId() });
          toast({
            message:
              result.saved > 0
                ? `Saved ${plural(result.saved, "tab")}`
                : "This window has no other tabs to save",
          });
        }),
    };
  }, [toast]);
}

export type GroupActions = ReturnType<typeof useGroupActions>;

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "Something went wrong. Try again.";
}
