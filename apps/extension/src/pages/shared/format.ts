import type { GroupColor, TabGroup } from "@better-onetab/core";

/** Display text shared by the popup and the manager. Dates use the browser's locale. */

const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const weekday = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
});
const dayMonth = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const fullDate = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** "1 tab", "12 tabs" */
export function plural(count: number, noun: string): string {
  return `${count.toLocaleString()} ${noun}${count === 1 ? "" : "s"}`;
}

/** Title of a group: its name, or when it was saved. */
export function groupTitle(group: TabGroup, now = new Date()): string {
  return group.name || describeDate(group.createdAt, "title", now);
}

/** Heading used in exports: never relative ("today" would go stale in a file). */
export function groupExportTitle(group: TabGroup): string {
  return group.name || `Saved ${dateTime.format(group.createdAt)}`;
}

/**
 * title:  "Today, 8:07 AM" · "Yesterday, 9:14 PM" · "Tue, 1 Dec, 9:14 PM" · "1 Dec" · "1 Dec 2025"
 * inline: "today at 8:07 AM" · "yesterday at 9:14 PM" · "on Tue, 1 Dec" · "on 1 Dec 2025"
 */
export function describeDate(
  timestamp: number,
  style: "title" | "inline",
  now = new Date(),
): string {
  const date = new Date(timestamp);
  const days = daysBetween(date, now);
  const inline = style === "inline";

  if (days === 0) return inline ? `today at ${time.format(date)}` : `Today, ${time.format(date)}`;
  if (days === 1)
    return inline ? `yesterday at ${time.format(date)}` : `Yesterday, ${time.format(date)}`;
  const day =
    days > 1 && days < 7
      ? weekday.format(date)
      : date.getFullYear() === now.getFullYear()
        ? dayMonth.format(date)
        : fullDate.format(date);
  if (inline) return `on ${day}`;
  return days > 1 && days < 7 ? `${day}, ${time.format(date)}` : day;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function daysBetween(earlier: Date, later: Date): number {
  return Math.round((startOfDay(later).getTime() - startOfDay(earlier).getTime()) / 86_400_000);
}

export const COLOR_NAMES: Record<GroupColor, string> = {
  grey: "Grey",
  blue: "Blue",
  purple: "Purple",
  cyan: "Cyan",
  green: "Green",
  yellow: "Yellow",
  orange: "Orange",
  red: "Red",
  pink: "Pink",
};

/** "Alt+Shift+S" from `browser.commands.getAll()`, or undefined when unset. */
export async function shortcutFor(command: string): Promise<string | undefined> {
  const commands = await browser.commands.getAll();
  return commands.find((candidate) => candidate.name === command)?.shortcut || undefined;
}
