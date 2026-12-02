import { ACCENTS, type Accent, type Settings } from "@better-onetab/core";
import { Button, Dialog, Kbd, Segmented, Switch, useToast } from "@better-onetab/ui";
import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { changeSettings } from "../../../state/settings";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: Settings;
}

const ACCENT_SWATCHES: Record<Accent, { name: string; color: string }> = {
  blue: { name: "Blue", color: "#0866ff" },
  green: { name: "Green", color: "#1d6a4e" },
  violet: { name: "Violet", color: "#6b42c9" },
  amber: { name: "Amber", color: "#9a5a0b" },
};

export function SettingsDialog({ open, onOpenChange, settings }: SettingsDialogProps) {
  const toast = useToast();
  const [commands, setCommands] = useState<browser.commands.Command[]>([]);

  useEffect(() => {
    if (open) browser.commands.getAll().then(setCommands, () => setCommands([]));
  }, [open]);

  const set = (patch: Partial<Settings>) => {
    changeSettings(patch).catch(() =>
      toast({ message: "The setting wasn’t saved. Try again.", tone: "danger" }),
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Settings">
      <Section title="Appearance" first>
        <Row label="Theme">
          <Segmented
            label="Theme"
            value={settings.theme}
            onValueChange={(theme) => set({ theme })}
            options={[
              { value: "system", label: "System", icon: <Monitor /> },
              { value: "light", label: "Light", icon: <Sun /> },
              { value: "dark", label: "Dark", icon: <Moon /> },
            ]}
          />
        </Row>
        <Row label="Accent color">
          <fieldset className="flex gap-2.5">
            <legend className="sr-only">Accent color</legend>
            {ACCENTS.map((accent) => (
              <label key={accent} className="cursor-pointer" title={ACCENT_SWATCHES[accent].name}>
                <input
                  type="radio"
                  name="accent"
                  value={accent}
                  checked={settings.accent === accent}
                  onChange={() => set({ accent })}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: ACCENT_SWATCHES[accent].color }}
                  className="block size-7 rounded-full ring-2 ring-transparent ring-offset-2 ring-offset-surface transition-shadow peer-checked:ring-ink peer-focus-visible:ring-accent"
                />
                <span className="sr-only">{ACCENT_SWATCHES[accent].name}</span>
              </label>
            ))}
          </fieldset>
        </Row>
      </Section>

      <Section title="When saving tabs">
        <Switch
          label="Include pinned tabs"
          description="When off, pinned tabs stay open."
          checked={settings.includePinned}
          onCheckedChange={(includePinned) => set({ includePinned })}
        />
        <Switch
          label="Skip tabs that are already saved"
          description="They still close, but aren’t added twice."
          checked={settings.skipDuplicates}
          onCheckedChange={(skipDuplicates) => set({ skipDuplicates })}
        />
        <Switch
          label="Show Better OneTab after saving"
          description="Opens this page in the window you saved from."
          checked={settings.openManagerAfterSave}
          onCheckedChange={(openManagerAfterSave) => set({ openManagerAfterSave })}
        />
      </Section>

      <Section title="When restoring">
        <Switch
          label="Load tabs only when you open them"
          description="Restored tabs show their titles but don’t load until you switch to them, which uses less memory."
          checked={settings.lazyRestore}
          onCheckedChange={(lazyRestore) => set({ lazyRestore })}
        />
        <Switch
          label="Keep groups after restoring"
          description="When off, a group leaves the list once restored. Locked groups always stay."
          checked={settings.keepAfterRestore}
          onCheckedChange={(keepAfterRestore) => set({ keepAfterRestore })}
        />
      </Section>

      <Section title="Keyboard shortcuts">
        <ul className="divide-y divide-line">
          {commands.map((command) => (
            <li key={command.name} className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-body text-ink">{command.description || command.name}</span>
              {command.shortcut ? (
                <Kbd>{command.shortcut}</Kbd>
              ) : (
                <span className="text-meta text-ink-subtle">Not set</span>
              )}
            </li>
          ))}
        </ul>
        {typeof browser.commands.openShortcutSettings === "function" ? (
          <Button
            size="sm"
            className="mt-2"
            onClick={() => void browser.commands.openShortcutSettings()}
          >
            Change shortcuts
          </Button>
        ) : (
          <p className="mt-2 text-meta text-ink-muted">
            Change them in Firefox under Add-ons and themes, then the gear menu, then Manage
            Extension Shortcuts.
          </p>
        )}
      </Section>
    </Dialog>
  );
}

function Section({
  title,
  first,
  children,
}: {
  title: string;
  first?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={first ? "" : "mt-5 border-t border-line pt-4"}>
      <h3 className="text-meta font-semibold text-ink-subtle">{title}</h3>
      <div className="mt-1">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <span className="text-body font-semibold text-ink">{label}</span>
      {children}
    </div>
  );
}
