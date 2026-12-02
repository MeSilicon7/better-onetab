import {
  GROUP_COLORS,
  isGroupColor,
  type GroupColor,
  type SavedTab,
  type TabGroup,
} from "@better-onetab/core";
import {
  Button,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from "@better-onetab/ui";
import {
  AppWindow,
  ClipboardCopy,
  Ellipsis,
  FolderOpen,
  Lock,
  LockOpen,
  Palette,
  Pencil,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { COLOR_NAMES, describeDate, groupTitle, plural } from "../../shared/format";
import type { GroupActions } from "../use-group-actions";
import { TabRow } from "./tab-row";

/** Long groups show this many tabs until expanded (searching shows every match). */
const COLLAPSED_LIMIT = 30;

interface GroupCardProps {
  group: TabGroup;
  /** The tabs to show (a subset while searching). */
  tabs: SavedTab[];
  searching: boolean;
  actions: GroupActions;
}

/**
 * A saved group drawn as a file folder: the tab on top carries the name and
 * the group's colour, the body lists the saved tabs.
 */
export function GroupCard({ group, tabs, searching, actions }: GroupCardProps) {
  const [renaming, setRenaming] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const title = groupTitle(group);
  const shown = searching || expanded ? tabs : tabs.slice(0, COLLAPSED_LIMIT);
  const hidden = tabs.length - shown.length;

  const finishRename = (name: string | null) => {
    setRenaming(false);
    if (name !== null && name.trim() !== group.name) void actions.update(group, { name });
  };

  return (
    <article
      data-group-color={group.color ?? "none"}
      aria-label={title}
      className="[contain-intrinsic-size:auto_24rem] [content-visibility:auto]"
    >
      <div className="flex items-end gap-3">
        <div className="relative z-10 -mb-px flex h-10 max-w-[min(32rem,70%)] min-w-0 items-center gap-2 rounded-t-xl border border-b-0 border-line bg-surface pr-3 pl-4 shadow-[inset_0_3px_0_var(--group)]">
          {renaming ? (
            <RenameField initial={group.name} onDone={finishRename} />
          ) : (
            <h2 className="min-w-0 truncate text-title font-bold text-ink">
              <button
                type="button"
                title={group.name ? "Rename" : "Name this group"}
                onClick={() => setRenaming(true)}
                className="max-w-full cursor-text truncate rounded-sm decoration-line-strong decoration-dotted underline-offset-4 hover:underline"
              >
                {title}
              </button>
            </h2>
          )}
          {group.starred ? (
            <Star aria-label="Starred" className="size-3.5 shrink-0 fill-current text-accent-ink" />
          ) : null}
          {group.locked ? (
            <span
              title="Locked: stays after restoring and can't be deleted"
              className="inline-flex shrink-0"
            >
              <Lock aria-label="Locked" className="size-3.5 text-ink-subtle" />
            </span>
          ) : null}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 pb-1.5">
          <Button size="sm" onClick={() => void actions.restore(group)}>
            <FolderOpen />
            Restore
          </Button>
          <GroupMenu group={group} actions={actions} onRename={() => setRenaming(true)} />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl rounded-tl-none border border-line bg-surface shadow-paper">
        <p className="border-b border-line px-4 py-2 text-meta text-ink-subtle">
          {searching && tabs.length !== group.tabs.length
            ? `${tabs.length} of ${plural(group.tabs.length, "tab")} match`
            : plural(group.tabs.length, "tab")}
          {group.name ? `, saved ${describeDate(group.createdAt, "inline")}` : null}
        </p>
        <ul className="py-1">
          {shown.map((tab) => (
            <TabRow key={tab.id} group={group} tab={tab} actions={actions} />
          ))}
        </ul>
        {hidden > 0 ? (
          <div className="border-t border-line px-2 py-1.5">
            <Button variant="ghost" size="sm" onClick={() => setExpanded(true)}>
              Show {plural(hidden, "more tab")}
            </Button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function GroupMenu({
  group,
  actions,
  onRename,
}: {
  group: TabGroup;
  actions: GroupActions;
  onRename: () => void;
}) {
  // When "Rename" is chosen, focus goes to the name field, not back to the menu button.
  const renaming = useRef(false);

  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton label={`More actions for “${groupTitle(group)}”`}>
          <Ellipsis />
        </IconButton>
      </MenuTrigger>
      <MenuContent
        onCloseAutoFocus={(event) => {
          if (renaming.current) {
            event.preventDefault();
            renaming.current = false;
          }
        }}
      >
        <MenuItem icon={<AppWindow />} onSelect={() => void actions.restore(group, true)}>
          Restore in a new window
        </MenuItem>
        <MenuItem
          icon={<Pencil />}
          onSelect={() => {
            renaming.current = true;
            onRename();
          }}
        >
          Rename
        </MenuItem>
        <MenuSub>
          <MenuSubTrigger icon={<Palette />}>Color</MenuSubTrigger>
          <MenuSubContent className="w-56">
            <MenuRadioGroup
              value={group.color ?? "none"}
              onValueChange={(value) =>
                void actions.update(group, { color: isGroupColor(value) ? value : undefined })
              }
            >
              <MenuRadioItem value="none">
                <ColorDot color="none" />
                No color
              </MenuRadioItem>
              {GROUP_COLORS.map((color) => (
                <MenuRadioItem key={color} value={color}>
                  <ColorDot color={color} />
                  {COLOR_NAMES[color]}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
            <MenuSeparator />
            <p className="px-2.5 py-1.5 text-2xs text-ink-subtle">
              A group with a color reopens as a Firefox tab group.
            </p>
          </MenuSubContent>
        </MenuSub>
        <MenuItem
          icon={<Star />}
          onSelect={() => void actions.update(group, { starred: !group.starred })}
        >
          {group.starred ? "Unstar" : "Star (keep at the top)"}
        </MenuItem>
        <MenuItem
          icon={group.locked ? <LockOpen /> : <Lock />}
          onSelect={() => void actions.update(group, { locked: !group.locked })}
        >
          {group.locked ? "Unlock" : "Lock (keep after restoring)"}
        </MenuItem>
        <MenuItem icon={<ClipboardCopy />} onSelect={() => void actions.copyLinks(group)}>
          Copy links as Markdown
        </MenuItem>
        <MenuSeparator />
        <MenuItem
          tone="danger"
          icon={<Trash2 />}
          disabled={group.locked}
          onSelect={() => void actions.removeGroup(group)}
        >
          {group.locked ? "Unlock to delete" : "Delete group"}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

function ColorDot({ color }: { color: GroupColor | "none" }) {
  return (
    <span
      aria-hidden="true"
      data-group-color={color}
      className="size-3 shrink-0 rounded-full bg-(--group) ring-1 ring-line-strong/40"
    />
  );
}

function RenameField({
  initial,
  onDone,
}: {
  initial: string;
  onDone: (name: string | null) => void;
}) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  // Enter/Escape finish first; the blur that follows must not finish again
  // (otherwise Escape would still save the edited name).
  const finished = useRef(false);
  const finish = (name: string | null) => {
    if (finished.current) return;
    finished.current = true;
    onDone(name);
  };

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  return (
    <input
      ref={input}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") finish(value);
        if (event.key === "Escape") finish(null);
      }}
      onBlur={() => finish(value)}
      aria-label="Group name"
      placeholder="Name this group"
      maxLength={120}
      className="h-7 w-64 max-w-full min-w-0 rounded-md border border-accent bg-surface px-2 text-title font-bold text-ink ring-3 ring-accent/20 outline-none placeholder:font-normal placeholder:text-ink-subtle"
    />
  );
}
