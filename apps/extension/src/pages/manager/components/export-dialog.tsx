import {
  countTabs,
  createBackup,
  sortGroups,
  stringifyBackup,
  toMarkdown,
  type Settings,
  type TabsData,
} from "@better-onetab/core";
import { Button, Dialog, Segmented, useToast } from "@better-onetab/ui";
import { Braces, ClipboardCopy, Download, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import { downloadText, fileDate } from "../../../services/files";
import { groupExportTitle, plural } from "../../shared/format";

type Format = "backup" | "markdown";

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: TabsData;
  settings: Settings;
}

export function ExportDialog({ open, onOpenChange, data, settings }: ExportDialogProps) {
  const toast = useToast();
  const [format, setFormat] = useState<Format>("backup");
  const groups = useMemo(() => sortGroups(data.groups), [data]);

  const file = useMemo(() => {
    if (!open) return null;
    return format === "backup"
      ? {
          name: `better-onetab-backup-${fileDate()}.json`,
          type: "application/json",
          text: stringifyBackup(
            createBackup(groups, { settings, appVersion: browser.runtime.getManifest().version }),
          ),
        }
      : {
          name: `better-onetab-${fileDate()}.md`,
          type: "text/markdown",
          text: toMarkdown(groups, { title: "Better OneTab", label: groupExportTitle }),
        };
  }, [open, format, groups, settings]);

  const download = () => {
    if (!file) return;
    downloadText(file.name, file.text, file.type);
    toast({ message: `Downloaded ${file.name}` });
    onOpenChange(false);
  };

  const copy = async () => {
    if (!file) return;
    try {
      await navigator.clipboard.writeText(file.text);
      toast({ message: format === "backup" ? "Copied the backup" : "Copied as Markdown" });
    } catch {
      toast({ message: "Firefox didn’t allow copying. Use Download instead.", tone: "danger" });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Export saved tabs"
      description={`${plural(groups.length, "group")} with ${plural(countTabs(groups), "tab")}.`}
      footer={
        <>
          <Button variant="ghost" onClick={() => void copy()}>
            <ClipboardCopy />
            Copy
          </Button>
          <Button variant="primary" onClick={download}>
            <Download />
            Download
          </Button>
        </>
      }
    >
      <Segmented
        label="Format"
        value={format}
        onValueChange={setFormat}
        options={[
          { value: "backup", label: "Backup (JSON)", icon: <Braces /> },
          { value: "markdown", label: "Markdown", icon: <FileText /> },
        ]}
        className="flex w-full"
      />

      {format === "backup" ? (
        <div className="mt-4 rounded-xl border border-line bg-sunken p-4">
          <p className="text-body font-semibold text-ink">Everything, exactly</p>
          <p className="mt-1 text-meta text-ink-muted">
            Groups, colors, stars, locks and your settings. Import it on another computer, or keep
            it somewhere safe: Better OneTab stores your tabs only on this computer.
          </p>
        </div>
      ) : (
        <div className="mt-4">
          <p className="text-meta text-ink-muted">
            A heading per group and a link per tab. It opens in any notes app, and Better OneTab can
            import it again (names, titles and links).
          </p>
          <pre className="mt-3 max-h-48 overflow-auto rounded-xl border border-line bg-sunken p-3 text-2xs leading-relaxed whitespace-pre-wrap text-ink-muted">
            {file?.text.split("\n").slice(0, 14).join("\n")}
            {file && file.text.split("\n").length > 14 ? "\n…" : ""}
          </pre>
        </div>
      )}
    </Dialog>
  );
}
