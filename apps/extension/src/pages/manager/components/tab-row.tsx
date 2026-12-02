import { hostnameOf, type SavedTab, type TabGroup } from "@better-onetab/core";
import { IconButton } from "@better-onetab/ui";
import { Pin, X } from "lucide-react";
import { useState, type MouseEvent } from "react";
import type { GroupActions } from "../use-group-actions";

interface TabRowProps {
  group: TabGroup;
  tab: SavedTab;
  actions: GroupActions;
}

export function TabRow({ group, tab, actions }: TabRowProps) {
  const host = hostnameOf(tab.url);

  // A plain click opens the tab through Better OneTab (and takes it off the list);
  // middle-click or Ctrl/Cmd-click opens it like any link and keeps it saved.
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    void actions.openTab(group, tab);
  };

  return (
    <li className="group/row flex h-10 items-center gap-3 pr-2 pl-4 transition-colors hover:bg-sunken">
      <Favicon src={tab.favIconUrl} host={host} />
      <a
        href={tab.url}
        title={tab.url}
        onClick={onClick}
        className="min-w-0 flex-1 truncate text-body text-ink decoration-line-strong underline-offset-[3px] hover:underline"
      >
        {tab.title || tab.url}
      </a>
      {tab.pinned ? (
        <Pin aria-label="Pinned" className="size-3.5 shrink-0 text-ink-subtle" />
      ) : null}
      <span className="hidden max-w-44 shrink-0 truncate text-meta text-ink-subtle sm:block">
        {host}
      </span>
      <IconButton
        size="sm"
        label="Remove from Better OneTab"
        className="opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"
        onClick={() => void actions.removeTab(group, tab)}
      >
        <X />
      </IconButton>
    </li>
  );
}

/** The saved favicon, or the site's first letter when there's none (or it fails). */
function Favicon({ src, host }: { src: string | undefined; host: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span
        aria-hidden="true"
        className="grid size-4 shrink-0 place-items-center rounded-[4px] bg-sunken text-[10px] leading-none font-bold text-ink-subtle uppercase ring-1 ring-line"
      >
        {host.charAt(0) || "?"}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="size-4 shrink-0 rounded-[3px]"
    />
  );
}
