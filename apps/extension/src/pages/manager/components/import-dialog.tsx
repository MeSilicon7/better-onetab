import {
  addGroups,
  countTabs,
  ImportError,
  parseImport,
  type ImportResult,
  type Settings,
} from "@better-onetab/core";
import { Button, Dialog, Segmented, Textarea, cn, useToast } from "@better-onetab/ui";
import { ClipboardPaste, FileUp, TriangleAlert } from "lucide-react";
import { useMemo, useState, type DragEvent } from "react";
import { readTextFile } from "../../../services/files";
import { changeData, replaceGroups } from "../../../state/data";
import { changeSettings } from "../../../state/settings";
import { plural } from "../../shared/format";

type Source = "file" | "text";
type Mode = "add" | "replace";
type Parsed =
  | { status: "empty" }
  | { status: "ok"; result: ImportResult }
  | { status: "error"; message: string };

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Current settings, restored by Undo after a full replace. */
  settings: Settings;
}

export function ImportDialog({ open, onOpenChange, settings }: ImportDialogProps) {
  const toast = useToast();
  const [source, setSource] = useState<Source>("file");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string>();
  const [fileError, setFileError] = useState<string>();
  const [mode, setMode] = useState<Mode>("add");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  const parsed = useMemo<Parsed>(() => {
    if (fileError) return { status: "error", message: fileError };
    if (!text.trim()) return { status: "empty" };
    try {
      return { status: "ok", result: parseImport(text, { defaultName: "Imported" }) };
    } catch (error) {
      const message = error instanceof ImportError ? error.message : "This couldn't be read.";
      return { status: "error", message };
    }
  }, [text, fileError]);

  const clearInput = () => {
    setText("");
    setFileName(undefined);
    setFileError(undefined);
  };
  const close = () => {
    onOpenChange(false);
    clearInput();
    setSource("file");
    setMode("add");
  };

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    try {
      setFileError(undefined);
      setText(await readTextFile(file));
    } catch (error) {
      setText("");
      setFileError(error instanceof Error ? error.message : "This file couldn't be read.");
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void loadFile(event.dataTransfer.files[0]);
  };

  const runImport = async () => {
    if (parsed.status !== "ok") return;
    const { groups, settings: importedSettings } = parsed.result;
    const tabs = plural(countTabs(groups), "tab");
    setBusy(true);
    try {
      if (mode === "replace") {
        const previous = await replaceGroups(groups);
        if (importedSettings) await changeSettings(importedSettings);
        toast({
          message: `Replaced everything with ${tabs} in ${plural(groups.length, "group")}`,
          action: {
            label: "Undo",
            onAction: () => {
              void replaceGroups(previous.groups);
              if (importedSettings) void changeSettings(settings);
            },
          },
        });
      } else {
        const ids = new Set(groups.map((group) => group.id));
        await changeData((data) => addGroups(data, groups));
        toast({
          message: `Imported ${tabs} in ${plural(groups.length, "group")}`,
          action: {
            label: "Undo",
            onAction: () =>
              void changeData((data) => ({
                ...data,
                groups: data.groups.filter((g) => !ids.has(g.id)),
              })),
          },
        });
      }
      close();
    } catch (error) {
      console.error("Better OneTab:", error);
      toast({
        message: "The import didn't finish. Nothing was changed; try again.",
        tone: "danger",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="Import saved tabs"
      description="From a Better OneTab backup, a Markdown export, or any text that contains links."
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button
            variant={mode === "replace" ? "danger" : "primary"}
            disabled={parsed.status !== "ok" || busy}
            onClick={() => void runImport()}
          >
            {mode === "replace" ? "Replace and import" : "Import"}
          </Button>
        </>
      }
    >
      <Segmented
        label="Import from"
        value={source}
        onValueChange={(next) => {
          setSource(next);
          clearInput();
        }}
        options={[
          { value: "file", label: "A file", icon: <FileUp /> },
          { value: "text", label: "Pasted text", icon: <ClipboardPaste /> },
        ]}
        className="flex w-full"
      />

      {source === "file" ? (
        // Dropping a file is a shortcut; the file input inside is the accessible control.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <label
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "mt-4 flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-line-strong bg-sunken px-4 py-8 text-center transition-colors hover:border-accent has-focus-visible:border-accent",
            dragging && "border-accent bg-accent-soft",
          )}
        >
          <input
            type="file"
            accept=".json,.md,.markdown,.txt,application/json,text/markdown,text/plain"
            className="sr-only"
            onChange={(event) => void loadFile(event.target.files?.[0])}
          />
          <FileUp aria-hidden="true" className="mb-1 size-6 text-ink-subtle" />
          <span className="text-body font-semibold text-ink">
            {fileName ?? "Choose a file or drop it here"}
          </span>
          <span className="text-meta text-ink-muted">
            A Better OneTab backup (.json), Markdown (.md), or a text file of links
          </span>
        </label>
      ) : (
        <Textarea
          rows={8}
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label="Text to import"
          placeholder={
            "## Reading list\n- [A paper](https://example.com/paper)\nhttps://example.org/another-page"
          }
          className="mt-4"
        />
      )}

      <Summary parsed={parsed} />

      {parsed.status === "ok" ? (
        <fieldset className="mt-5">
          <legend className="text-meta font-semibold text-ink-muted">How to import</legend>
          <div className="mt-2 grid gap-2">
            <ModeOption
              value="add"
              mode={mode}
              onChange={setMode}
              title="Add to my saved tabs"
              description="Your current groups stay as they are."
            />
            <ModeOption
              value="replace"
              mode={mode}
              onChange={setMode}
              title="Replace everything"
              description={
                parsed.result.settings
                  ? "Deletes your current groups and uses this backup’s settings."
                  : "Deletes your current groups first."
              }
            />
          </div>
        </fieldset>
      ) : null}
    </Dialog>
  );
}

function Summary({ parsed }: { parsed: Parsed }) {
  if (parsed.status === "empty") return null;
  if (parsed.status === "error") {
    return (
      <p
        role="alert"
        className="mt-4 flex gap-2 rounded-lg bg-danger-soft px-3 py-2.5 text-meta text-danger-ink"
      >
        <TriangleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
        {parsed.message}
      </p>
    );
  }
  const { groups, skipped, kind } = parsed.result;
  return (
    <p
      className="mt-4 rounded-lg bg-accent-soft px-3 py-2.5 text-meta text-accent-ink"
      aria-live="polite"
    >
      Found {plural(groups.length, "group")} with {plural(countTabs(groups), "tab")}
      {kind === "backup" ? " in a Better OneTab backup" : ""}.
      {skipped > 0
        ? ` ${plural(skipped, "link")} can’t be reopened by Firefox (like about: or file: pages) and will be skipped.`
        : null}
    </p>
  );
}

function ModeOption({
  value,
  mode,
  onChange,
  title,
  description,
}: {
  value: Mode;
  mode: Mode;
  onChange: (mode: Mode) => void;
  title: string;
  description: string;
}) {
  return (
    <label className="grid cursor-pointer grid-cols-[auto_1fr] gap-x-3 rounded-xl border border-line p-3 transition-colors hover:border-line-strong has-checked:border-accent has-checked:bg-accent-soft/40">
      <input
        type="radio"
        name="import-mode"
        value={value}
        checked={mode === value}
        onChange={() => onChange(value)}
        className="row-span-2 mt-1 accent-accent"
      />
      <span className="text-body font-semibold text-ink">{title}</span>
      <span className="text-meta text-ink-muted">{description}</span>
    </label>
  );
}
