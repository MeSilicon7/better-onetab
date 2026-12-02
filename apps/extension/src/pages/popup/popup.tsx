import {
  countTabs,
  planSave,
  savedUrls,
  type SavePlan,
  type Settings,
  type TabGroup,
  type TabsData,
} from "@better-onetab/core";
import { Button, Kbd } from "@better-onetab/ui";
import { AppWindow, FolderDown, FolderOpen, MousePointerClick, SquareStack } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { send } from "../../services/messages";
import { toOpenTabs, type SaveScope } from "../../services/tabs";
import { useTabsData } from "../../state/data";
import { useApplyTheme, useSettings } from "../../state/settings";
import { AppMark } from "../shared/app-mark";
import { groupTitle, plural, shortcutFor } from "../shared/format";

interface Snapshot {
  windowId: number;
  /** Tabs of every normal window (private windows only if allowed there). */
  tabs: browser.tabs.Tab[];
  shortcut: string | undefined;
}

function useSnapshot(): Snapshot | undefined {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [current, tabs, shortcut] = await Promise.all([
        browser.windows.getCurrent(),
        browser.tabs.query({ windowType: "normal" }),
        shortcutFor("save-window"),
      ]);
      if (!cancelled && current.id !== undefined)
        setSnapshot({ windowId: current.id, tabs, shortcut });
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return snapshot;
}

export function Popup() {
  const data = useTabsData();
  const settings = useSettings();
  const snapshot = useSnapshot();
  useApplyTheme(settings);

  if (!data || !settings || !snapshot) return <div className="h-72 w-[22rem]" />;
  return <PopupContent data={data} settings={settings} snapshot={snapshot} />;
}

function PopupContent({
  data,
  settings,
  snapshot,
}: {
  data: TabsData;
  settings: Settings;
  snapshot: Snapshot;
}) {
  const { windowId, tabs, shortcut } = snapshot;
  const plans = useMemo(() => {
    const plan = (subset: browser.tabs.Tab[], closeBlankTabs: boolean) =>
      planSave(toOpenTabs(subset, windowId), {
        includePinned: settings.includePinned,
        skipDuplicates: settings.skipDuplicates,
        closeBlankTabs,
        alreadySaved: savedUrls(data),
        ownUrlPrefix: browser.runtime.getURL(""),
      });
    const windowTabs = tabs.filter((tab) => tab.windowId === windowId);
    return {
      window: plan(windowTabs, true),
      tab: plan(
        windowTabs.filter((tab) => tab.active),
        false,
      ),
      selected: plan(
        windowTabs.filter((tab) => tab.highlighted),
        false,
      ),
      allWindows: plan(tabs, true),
      windowCount: new Set(tabs.map((tab) => tab.windowId)).size,
      selectedCount: windowTabs.filter((tab) => tab.highlighted).length,
    };
  }, [data, settings, tabs, windowId]);

  const save = async (scope: SaveScope) => {
    await send("save", { scope, windowId });
    window.close();
  };
  const restore = async (group: TabGroup) => {
    await send("restore", { groupId: group.id, windowId });
    window.close();
  };
  const openManager = async () => {
    await send("open-manager", { windowId });
    window.close();
  };

  const windowCount = toClose(plans.window);
  const recent = data.groups.toSorted((a, b) => b.createdAt - a.createdAt).slice(0, 4);

  return (
    <main className="w-[22rem] bg-canvas p-3 text-ink">
      <header className="flex items-center gap-2.5 px-1 pb-3">
        <AppMark className="size-6" />
        <h1 className="flex-1 text-title font-bold">Better OneTab</h1>
        <span className="text-meta text-ink-subtle">
          {plural(countTabs(data.groups), "tab")} saved
        </span>
      </header>

      <section className="rounded-xl border border-line bg-surface p-3 shadow-paper">
        <Button
          variant="primary"
          size="lg"
          className="w-full justify-between"
          disabled={windowCount === 0}
          onClick={() => void save("window")}
        >
          <span className="flex items-center gap-2">
            <FolderDown />
            {windowCount === 0 ? "No tabs to save here" : `Save ${plural(windowCount, "tab")}`}
          </span>
          {shortcut && windowCount > 0 ? (
            <Kbd className="border-accent-fg/25 bg-accent-fg/10 text-accent-fg">{shortcut}</Kbd>
          ) : null}
        </Button>
        <p className="mt-2 px-0.5 text-meta text-ink-muted">{windowNote(plans.window)}</p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="sm" disabled={toClose(plans.tab) === 0} onClick={() => void save("tab")}>
            <MousePointerClick />
            This tab
          </Button>
          {plans.selectedCount > 1 ? (
            <Button
              size="sm"
              disabled={toClose(plans.selected) === 0}
              onClick={() => void save("selected")}
            >
              <SquareStack />
              {plural(plans.selectedCount, "selected tab")}
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={plans.windowCount < 2 || toClose(plans.allWindows) === 0}
              title={plans.windowCount < 2 ? "Only one window is open" : undefined}
              onClick={() => void save("all-windows")}
            >
              <AppWindow />
              {plans.windowCount > 1 ? `All ${plans.windowCount} windows` : "All windows"}
            </Button>
          )}
        </div>
      </section>

      <section className="mt-4" aria-labelledby="recent-heading">
        <div className="flex items-baseline justify-between px-1 pb-1.5">
          <h2 id="recent-heading" className="text-meta font-semibold text-ink-muted">
            Recently saved
          </h2>
          <button
            type="button"
            className="rounded-md text-meta font-semibold text-accent-ink hover:underline"
            onClick={() => void openManager()}
          >
            Open Better OneTab
          </button>
        </div>
        {recent.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-5 text-center text-meta text-ink-muted">
            Groups you save show up here.
          </p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-paper">
            {recent.map((group) => (
              <li
                key={group.id}
                data-group-color={group.color ?? "none"}
                className="flex items-center gap-2.5 py-1.5 pr-1.5 pl-3"
              >
                <span aria-hidden="true" className="h-7 w-1 shrink-0 rounded-full bg-(--group)" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-semibold">{groupTitle(group)}</p>
                  <p className="text-2xs text-ink-subtle">{plural(group.tabs.length, "tab")}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => void restore(group)}>
                  <FolderOpen />
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

/** Tabs a save would close, excluding empty new-tab pages. */
function toClose(plan: SavePlan): number {
  return plan.savedCount + plan.duplicates;
}

function windowNote(plan: SavePlan): string {
  const base = "They close and wait in Better OneTab until you restore them.";
  if (plan.leftOpen === 0) return base;
  return `${base} ${plural(plan.leftOpen, "pinned or browser tab")} stay${plan.leftOpen === 1 ? "s" : ""} open.`;
}
