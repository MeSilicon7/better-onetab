import { newGroup, toSavedTab } from "../groups";
import type { SavedTab, TabGroup } from "../model";
import type { ImportResult } from "./types";

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export interface MarkdownOptions {
  /** Optional `# Title` line at the top. */
  title?: string;
  /** Heading text for a group (lets the UI supply a date for unnamed groups). */
  label: (group: TabGroup) => string;
}

/**
 * Writes one `## heading` per group and one `- [title](url)` line per tab.
 * Importing the result gives the same groups back (names, tabs, titles).
 */
export function toMarkdown(groups: readonly TabGroup[], options: MarkdownOptions): string {
  const lines: string[] = [];
  if (options.title) lines.push(`# ${singleLine(options.title)}`, "");
  for (const group of groups) {
    lines.push(`## ${singleLine(options.label(group))}`, "");
    for (const tab of group.tabs) {
      lines.push(
        `- [${escapeLinkText(singleLine(tab.title) || tab.url)}](${linkDestination(tab.url)})`,
      );
    }
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

function singleLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function escapeLinkText(text: string): string {
  return text.replace(/[\\[\]]/g, "\\$&");
}

function linkDestination(url: string): string {
  // CommonMark: wrap in <…> when the URL has spaces or parentheses.
  return /[\s()<>]/.test(url) ? `<${url.replace(/</g, "%3C").replace(/>/g, "%3E")}>` : url;
}

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

const HEADING = /^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
/**
 * `[text](url "title")` and `[text](<url>)`. Images (`![alt](src)`) match
 * too, so their URLs can be skipped instead of being picked up as bare URLs.
 */
const MARKDOWN_LINK =
  /(!?)\[((?:\\.|[^\\\]])*)\]\(\s*(?:<([^>\n]*)>|((?:[^\s()\\]|\\.|\((?:[^\s()\\]|\\.)*\))+))(?:\s+(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'))?\s*\)/g;
const BARE_URL = /\bhttps?:\/\/[^\s<>"'`]+/gi;
/** OneTab-style export line: `https://example.com | Example title`. */
const URL_PIPE_TITLE = /^(https?:\/\/\S+)\s+\|\s?(.*)$/i;

interface FoundLink {
  index: number;
  url: string;
  title: string;
}

export interface TextImportOptions {
  now?: number;
  /** Name for links that appear before any heading. */
  defaultName?: string;
}

/**
 * Reads Markdown or any pasted text. Headings start a new group; links
 * before the first heading go into one group. Recognises Markdown links,
 * bare URLs, and `URL | Title` lines.
 */
export function parseLinksText(text: string, options: TextImportOptions = {}): ImportResult {
  const now = options.now ?? Date.now();
  const sections: Array<{ name: string; tabs: SavedTab[] }> = [];
  let current: { name: string; tabs: SavedTab[] } | undefined;
  let skipped = 0;

  for (const line of text.split(/\r?\n/)) {
    const heading = HEADING.exec(line);
    if (heading) {
      current = { name: headingName(heading[1] ?? ""), tabs: [] };
      sections.push(current);
      continue;
    }
    for (const link of findLinks(line)) {
      const tab = toSavedTab(link);
      if (!tab) {
        skipped += 1;
        continue;
      }
      if (!current) {
        current = { name: options.defaultName ?? "Imported", tabs: [] };
        sections.push(current);
      }
      current.tabs.push(tab);
    }
  }

  const groups = sections
    .filter((section) => section.tabs.length > 0)
    // Slightly older timestamps keep the original order when sorted newest-first.
    .map((section, index) =>
      newGroup({ name: section.name, tabs: section.tabs, now: now - index }),
    );
  return { kind: "text", groups, skipped };
}

function findLinks(line: string): FoundLink[] {
  const pipe = URL_PIPE_TITLE.exec(line.trim());
  if (pipe) return [{ index: 0, url: pipe[1] ?? "", title: (pipe[2] ?? "").trim() }];

  const found: FoundLink[] = [];
  // Blank out Markdown links so their URLs aren't found again as bare URLs.
  let rest = line;
  for (const match of line.matchAll(MARKDOWN_LINK)) {
    const [whole, bang, text = "", angled, bare = ""] = match;
    rest =
      rest.slice(0, match.index) +
      " ".repeat(whole.length) +
      rest.slice(match.index + whole.length);
    if (bang) continue; // an image, not a page
    const destination = angled ?? unescapeMarkdown(bare);
    found.push({ index: match.index, url: destination.trim(), title: unescapeMarkdown(text) });
  }
  for (const match of rest.matchAll(BARE_URL)) {
    found.push({ index: match.index, url: trimTrailingPunctuation(match[0]), title: "" });
  }
  return found.toSorted((a, b) => a.index - b.index);
}

function headingName(text: string): string {
  const withoutLinks = text.replace(
    MARKDOWN_LINK,
    (_match, _bang: string, linkText: string) => linkText,
  );
  return unescapeMarkdown(withoutLinks).trim();
}

function unescapeMarkdown(text: string): string {
  return text.replace(/\\([\\`*_{}[\]()#+\-.!|<>])/g, "$1");
}

/** "see https://example.com/a)." → "https://example.com/a" */
function trimTrailingPunctuation(url: string): string {
  let out = url;
  for (;;) {
    const last = out.at(-1);
    if (last && ".,;:!?'\"*_~]}>".includes(last)) {
      out = out.slice(0, -1);
    } else if (last === ")" && count(out, "(") < count(out, ")")) {
      out = out.slice(0, -1);
    } else {
      return out;
    }
  }
}

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}
