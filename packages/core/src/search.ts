import type { SavedTab, TabGroup } from "./model";

export interface GroupMatch {
  group: TabGroup;
  /** The tabs to show: all of them when the group name matched. */
  tabs: SavedTab[];
}

/**
 * Case-insensitive search across group names, tab titles and URLs.
 * Every word of the query must match (so "arxiv attention" narrows down),
 * and a word may match the group name while another matches the tab.
 */
export function searchGroups(groups: readonly TabGroup[], query: string): GroupMatch[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return groups.map((group) => ({ group, tabs: group.tabs }));

  const matches: GroupMatch[] = [];
  for (const group of groups) {
    const groupName = group.name.toLowerCase();
    if (terms.every((term) => groupName.includes(term))) {
      matches.push({ group, tabs: group.tabs });
      continue;
    }
    const tabs = group.tabs.filter((tab) => {
      const haystack = `${tab.title} ${tab.url} ${groupName}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
    if (tabs.length > 0) matches.push({ group, tabs });
  }
  return matches;
}
