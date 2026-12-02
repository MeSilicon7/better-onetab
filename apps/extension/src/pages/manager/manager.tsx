import { countTabs, searchGroups, sortGroups } from "@better-onetab/core";
import { Button, IconButton } from "@better-onetab/ui";
import { FolderInput, FolderOutput, Settings2 } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useTabsData } from "../../state/data";
import { useApplyTheme, useSettings } from "../../state/settings";
import { AppMark } from "../shared/app-mark";
import { plural, shortcutFor } from "../shared/format";
import { EmptyState } from "./components/empty-state";
import { ExportDialog } from "./components/export-dialog";
import { GroupCard } from "./components/group-card";
import { ImportDialog } from "./components/import-dialog";
import { SearchField } from "./components/search-field";
import { SettingsDialog } from "./components/settings-dialog";
import { useGroupActions } from "./use-group-actions";

type DialogName = "import" | "export" | "settings";

export function Manager() {
  const data = useTabsData();
  const settings = useSettings();
  useApplyTheme(settings);
  const actions = useGroupActions();

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [shortcut, setShortcut] = useState<string>();

  useEffect(() => {
    shortcutFor("save-window").then(setShortcut, () => setShortcut(undefined));
  }, []);

  const groups = useMemo(() => (data ? sortGroups(data.groups) : []), [data]);
  const matches = useMemo(() => searchGroups(groups, deferredQuery), [groups, deferredQuery]);
  const tabCount = countTabs(groups);
  const searching = deferredQuery.trim().length > 0;

  useEffect(() => {
    document.title = tabCount > 0 ? `Better OneTab (${tabCount})` : "Better OneTab";
  }, [tabCount]);

  if (!data || !settings) return null;

  const dialogProps = (name: DialogName) => ({
    open: dialog === name,
    onOpenChange: (open: boolean) => setDialog(open ? name : null),
  });

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <AppMark className="size-8" />
            <div>
              <h1 className="text-title font-bold text-ink">Better OneTab</h1>
              <p className="text-2xs text-ink-subtle">
                {tabCount > 0
                  ? `${plural(tabCount, "tab")} in ${plural(groups.length, "group")}`
                  : "No saved tabs"}
              </p>
            </div>
          </div>
          <SearchField
            value={query}
            onChange={setQuery}
            className="order-last w-full sm:order-none sm:w-auto sm:flex-1"
          />
          <div className="ml-auto flex items-center gap-1.5">
            <Button size="sm" onClick={() => setDialog("import")}>
              <FolderInput />
              Import
            </Button>
            <Button size="sm" disabled={groups.length === 0} onClick={() => setDialog("export")}>
              <FolderOutput />
              Export
            </Button>
            <IconButton label="Settings" onClick={() => setDialog("settings")}>
              <Settings2 />
            </IconButton>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-8 pb-16 sm:px-6">
        {groups.length === 0 ? (
          <EmptyState
            shortcut={shortcut}
            onSaveWindow={() => void actions.saveWindow()}
            onImport={() => setDialog("import")}
          />
        ) : matches.length === 0 ? (
          <div className="mt-16 text-center">
            <p className="text-body text-ink-muted">No saved tabs match “{query.trim()}”.</p>
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setQuery("")}>
              Clear search
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-8">
              {matches.map(({ group, tabs }) => (
                <GroupCard
                  key={group.id}
                  group={group}
                  tabs={tabs}
                  searching={searching}
                  actions={actions}
                />
              ))}
            </div>
            <p className="mt-12 text-center text-meta text-ink-subtle">
              Better OneTab stores your tabs only on this computer.{" "}
              <button
                type="button"
                className="rounded font-semibold text-accent-ink hover:underline"
                onClick={() => setDialog("export")}
              >
                Export a backup
              </button>{" "}
              now and then.
            </p>
          </>
        )}
      </main>

      <ImportDialog {...dialogProps("import")} settings={settings} />
      <ExportDialog {...dialogProps("export")} data={data} settings={settings} />
      <SettingsDialog {...dialogProps("settings")} settings={settings} />
    </>
  );
}
