import {
  DATA_VERSION,
  newGroup,
  toSavedTab,
  type GroupColor,
  type TabsData,
} from "@better-onetab/core";
import type { FakeBrowserOptions, FakeTabSeed } from "./fake-browser";

/** Sample content for the UI preview. Every URL is illustrative. */

const DAY = 86_400_000;

function group(
  name: string,
  daysAgo: number,
  links: Array<[title: string, url: string]>,
  extra: { color?: GroupColor; starred?: boolean; locked?: boolean } = {},
) {
  const created = newGroup({
    name,
    color: extra.color,
    now: Date.now() - daysAgo * DAY,
    tabs: links.flatMap(([title, url]) => toSavedTab({ title, url }) ?? []),
  });
  if (extra.starred) created.starred = true;
  if (extra.locked) created.locked = true;
  return created;
}

export function previewData(): TabsData {
  return {
    version: DATA_VERSION,
    groups: [
      group(
        "Chapter 3 sources",
        0.1,
        [
          ["Survey methodology - Wikipedia", "https://en.wikipedia.org/wiki/Survey_methodology"],
          [
            "World Development Indicators | DataBank",
            "https://databank.worldbank.org/source/world-development-indicators",
          ],
          ["Codebook, household panel wave 4", "https://osf.io/example/codebook-wave-4"],
          [
            "Multilevel models in R: a practical guide",
            "https://cran.r-project.org/web/packages/lme4/vignettes/",
          ],
          [
            "Measuring trust across countries (working paper)",
            "https://papers.ssrn.com/sol3/papers.cfm?abstract_id=000000",
          ],
          [
            "Missing data: multiple imputation explained",
            "https://methods.example.org/missing-data",
          ],
        ],
        { color: "blue", starred: true },
      ),
      group("", 1, [
        ["The case for reading slowly", "https://longreads.example.com/reading-slowly"],
        ["Weekend weather forecast", "https://weather.example.org/forecast"],
        ["How many tabs is too many?", "https://blog.example.net/too-many-tabs"],
      ]),
      group(
        "Grant application",
        3,
        [
          ["Funding call: guidance for applicants", "https://funding.example.org/call/guidance"],
          ["Budget justification template", "https://funding.example.org/templates/budget"],
          ["Data management plan checklist", "https://dmponline.example.ac.uk/checklist"],
          ["Ethics review: application form", "https://research.example.edu/ethics/apply"],
        ],
        { color: "purple", locked: true },
      ),
      group(
        "Fieldwork logistics",
        9,
        [
          ["Interview consent form template", "https://research.example.edu/forms/consent"],
          ["Transcription services compared", "https://reviews.example.com/transcription"],
          ["Portable audio recorders: buying guide", "https://gear.example.com/audio-recorders"],
        ],
        { color: "green" },
      ),
      group("Courses to update", 40, [
        ["Syllabus template 2027", "https://teaching.example.edu/syllabus-template"],
        ["Lecture 4: sampling (slides)", "https://teaching.example.edu/methods/lecture-4"],
        ["Reading list, research methods", "https://library.example.edu/lists/methods"],
      ]),
    ],
  };
}

/** Open tabs in the preview's "current window", including a Firefox tab group. */
export const previewTabGroups: NonNullable<FakeBrowserOptions["tabGroups"]> = [
  { id: 7, title: "Methods", color: "cyan" },
];

export const previewWindow: FakeTabSeed[] = [
  { url: "https://mail.example.com/inbox", title: "Inbox (3)", pinned: true },
  {
    url: "https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions",
    title: "Browser extensions | MDN",
    active: true,
  },
  {
    url: "https://www.r-project.org/",
    title: "The R Project for Statistical Computing",
    groupId: 7,
  },
  { url: "https://www.qualtrics.example/survey-flow", title: "Survey flow, draft 2", groupId: 7 },
  {
    url: "https://support.mozilla.org/kb/tab-groups",
    title: "Use tab groups in Firefox",
    highlighted: true,
  },
  { url: "about:preferences", title: "Settings" },
  { url: "about:newtab", title: "New Tab" },
];
