# Better OneTab

A simple, OneTab-style tab manager for Firefox. One click saves the tabs in a window into a
group and closes them. Restore a whole group, or just one tab, whenever you need it. Back
everything up as JSON, or move links in and out as Markdown.

<p>
  <img src="apps/extension/assets/screenshots/manager.png" alt="The Better OneTab page: saved groups drawn as file folders" width="640">
  <img src="apps/extension/assets/screenshots/popup.png" alt="The toolbar popup" width="200">
</p>

## Features

- **Save** the current window (toolbar button, <kbd>Alt+Shift+S</kbd>, or right-click), one tab,
  the selected tabs, or every window. Pinned tabs, private-window tabs and browser pages
  (`about:`, `file:`) stay open; empty new tabs close.
- **Firefox tab groups are kept.** Each one becomes its own saved group with the same name and
  color, and a group with a color reopens as a Firefox tab group.
- **Restore** into the current window or a new one. Restored tabs load only when you click them
  (Firefox's discarded tabs), so restoring 50 tabs doesn't load 50 pages.
- **Organize:** search everything (<kbd>/</kbd>), rename, color, star (keep at the top), lock
  (keep after restoring), delete with Undo, copy a group as Markdown.
- **Import and export:** a JSON backup that restores everything exactly (including settings),
  Markdown export, and import from Markdown or any text with links, including OneTab's
  `URL | Title` export.
- **Light, dark or system theme**, with four accent colors (blue by default).
- **Private by design:** no account, no server, no network requests of its own. Data stays in
  Firefox's extension storage on your computer.

## Getting started

You need [Bun](https://bun.com) 1.4.5 or newer and Firefox 142 or newer.

```sh
bun install
bun run build
```

Then load the add-on in Firefox: open `about:debugging#/runtime/this-firefox`, click
**Load Temporary Add-on…**, and choose `apps/extension/dist/manifest.json`. Temporary add-ons
are removed when Firefox closes; to keep it installed, see [Publishing](#publishing).

| Command             | What it does                                                                                                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run dev`       | Builds, watches, and opens Firefox with the add-on installed; it reloads on every change.                                                                                                                           |
| `bun run dev:ui`    | UI preview with hot reload at http://localhost:5173/manager/ and `/popup/`, in any browser. A fake `browser` API with sample data stands in for Firefox (`betterOneTabPreview.reset()` in the console starts over). |
| `bun run build`     | Production build in `apps/extension/dist`.                                                                                                                                                                          |
| `bun run test`      | Unit tests (`packages/core`, and the extension against the fake browser).                                                                                                                                           |
| `bun run test:e2e`  | Installs the built add-on in a real, headless Firefox and checks save, restore, export, import and the popup. Set `FIREFOX_BIN` to pick a Firefox.                                                                  |
| `bun run typecheck` | TypeScript in every package.                                                                                                                                                                                        |
| `bun run lint`      | oxlint. `bun run format` runs Prettier.                                                                                                                                                                             |
| `bun run check`     | Everything CI runs: lint, format check, typecheck, tests, build, and Mozilla's `web-ext lint`.                                                                                                                      |
| `bun run package`   | Builds, then zips the add-on and its source code into `apps/extension/artifacts/` for addons.mozilla.org (see [Publishing](#publishing)).                                                                           |

## Repository layout

```text
better-onetab/
|-- apps/
|   `-- extension/                 # The Firefox add-on (the deployable app)
|       |-- src/
|       |   |-- background/        # Event page: messages, right-click menus, shortcuts
|       |   |-- pages/
|       |   |   |-- popup/         # Toolbar popup
|       |   |   |-- manager/       # Full-page manager and its dialogs
|       |   |   `-- shared/        # Page entry, formatting, logo
|       |   |-- services/          # Browser-facing logic: tabs, storage, messages, files
|       |   |-- state/             # React hooks over storage (live across pages)
|       |   |-- dev/               # Fake browser API for the UI preview and tests
|       |   |-- manifest.ts        # Typed source of manifest.json
|       |   `-- styles.css
|       |-- test/                  # bun test against the fake browser
|       |-- e2e/                   # Real-Firefox checks over Marionette
|       |-- assets/                # Icon source, screenshots
|       |-- public/icons/
|       |-- package.json
|       |-- tsconfig.json
|       |-- turbo.json             # App-specific outputs and env
|       |-- vite.config.ts
|       |-- web-ext-config.mjs     # Mozilla web-ext settings (run, lint, build, sign)
|       `-- .env.example
|-- packages/
|   |-- core/                      # Pure TypeScript: model, save plan, search, import/export
|   |   |-- src/index.ts           # Explicit public API
|   |   `-- test/
|   `-- ui/                        # Design system: Tailwind theme tokens and React primitives
|       `-- src/                   # index.ts (components), theme.css, fonts.ts
|-- .github/workflows/ci.yml
|-- .gitignore
|-- .oxlintrc.json                 # Lint rules
|-- .prettierrc.json               # Formatting (with Tailwind class sorting)
|-- bun.lock                       # One committed lockfile
|-- bunfig.toml                    # Install settings (exact pins, isolated linker)
|-- package.json                   # Tool pins, workspace globs and catalog, commands
|-- tsconfig.base.json             # Shared compiler rules
|-- turbo.json                     # Task graph and cache defaults
`-- README.md
```

Packages export TypeScript source directly (`"exports": { ".": "./src/index.ts" }`), so there's
no package build step: Vite and Bun compile them where they're used. Shared dependency versions
are pinned once in the root `package.json` `catalog` and referenced as `"catalog:"`.

## Tech stack

Versions are pinned exactly; these were the current stable releases on npm in December 2026.

| Tool                                                                                         | Version     | Role                                                  |
| -------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------- |
| [Bun](https://bun.com)                                                                       | 1.4.5       | Package manager, workspaces, test runner              |
| [Turborepo](https://turborepo.com)                                                           | 2.11.13     | Task graph and caching                                |
| [React](https://react.dev)                                                                   | 19.3.1      | UI                                                    |
| [Tailwind CSS](https://tailwindcss.com)                                                      | 4.3.5       | Styling; the theme is CSS variables                   |
| [Radix UI](https://www.radix-ui.com)                                                         | 1.8.1       | Accessible dialog, menu, switch and radio primitives  |
| [Vite](https://vite.dev)                                                                     | 8.4.0       | Builds the add-on (Rolldown)                          |
| [TypeScript](https://www.typescriptlang.org)                                                 | 7.0.2       | Type checking                                         |
| [web-ext](https://extensionworkshop.com/documentation/develop/getting-started-with-web-ext/) | 10.8.0      | Mozilla's tool to run, lint, package and sign add-ons |
| [oxlint](https://oxc.rs/docs/guide/usage/linter) / [Prettier](https://prettier.io)           | 1.96 / 3.10 | Lint / format                                         |
| `@types/firefox-webext-browser`                                                              | 143.0.1     | Firefox's WebExtension API types (`browser.*`)        |
| Atkinson Hyperlegible Next                                                                   | 5.3.0       | Typeface, bundled (no font requests), OFL-1.1         |

## How it works

- **Background event page.** Firefox's Manifest V3 runs background scripts as an event page,
  not a service worker. Opening and closing tabs happens there, because the popup closes as
  soon as tabs close. Pages ask for it with typed messages (`src/services/messages.ts`).
- **One rule for saving.** `planSave()` in `packages/core` decides what a save does (what to
  keep, close, group, or skip) with no browser involved. The popup uses it to show the exact
  count before you click, and the background page uses it to do the work.
- **Storage.** Two keys in `browser.storage.local`: `data` and `settings`. Writes take a Web
  Lock, so the popup, manager tabs and background page never overwrite each other, and every
  open page updates live from `storage.onChanged`. Stored data is validated on load: a broken
  entry is dropped instead of breaking the page.
- **Theming.** `packages/ui/src/theme.css` defines semantic tokens (`canvas`, `surface`, `ink`,
  `accent`, …) as Tailwind theme variables. `<html data-theme>` and `data-accent` switch them, so
  components never need `dark:` variants. To add a theme or accent, add one CSS block.

## Import and export formats

**JSON backup** (`better-onetab-backup-YYYY-MM-DD.json`) restores everything exactly:

```json
{
  "format": "better-onetab-backup",
  "version": 1,
  "exportedAt": "2026-12-02T02:07:00.000Z",
  "settings": { "theme": "system", "accent": "blue", "lazyRestore": true },
  "groups": [
    {
      "name": "Chapter 3 sources",
      "color": "blue",
      "starred": true,
      "createdAt": 1796121000000,
      "tabs": [
        { "url": "https://en.wikipedia.org/wiki/Survey_methodology", "title": "Survey methodology" }
      ]
    }
  ]
}
```

IDs, timestamps and most settings are trimmed from this example. Import is lenient: unknown fields
are ignored and every group gets fresh IDs, so importing the same file twice is safe.

**Markdown** export writes one heading per group and one link per tab:

```markdown
# Better OneTab

## Chapter 3 sources

- [Survey methodology](https://en.wikipedia.org/wiki/Survey_methodology)
```

**Text import** reads Markdown or any pasted text. Headings start new groups, and links before
the first heading go into a group called "Imported". It recognizes Markdown links, bare URLs, and
`URL | Title` lines (OneTab's export). Firefox only lets add-ons reopen `http` and `https` pages,
so other links are skipped and counted.

## Permissions

| Permission  | Why                                                                  |
| ----------- | -------------------------------------------------------------------- |
| `tabs`      | Read the URL and title of the tabs you save                          |
| `tabGroups` | Keep and recreate Firefox tab group names and colors                 |
| `storage`   | Keep your saved groups on this computer                              |
| `menus`     | "Save to Better OneTab" on tabs and the toolbar button's right-click |

There are no host permissions, and the manifest declares
`data_collection_permissions: { required: ["none"] }`, which Firefox requires for new add-ons.
Favicons are shown from the address Firefox reported for each tab, so displaying them contacts
that site, just as the original tab did.

## Publishing

1. For every upload after the first, raise `version` in `apps/extension/package.json` (AMO
   never accepts the same version number twice). Commit everything.
2. Run `bun run package`. It stops if anything is uncommitted, then writes two files to
   `apps/extension/artifacts/`:
   - `better-onetab-<version>.zip`: the add-on.
   - `better-onetab-<version>-source.zip`: the source code of that commit. Only files git
     tracks go in, so never `node_modules`, `dist` or `.env`.
3. On [addons.mozilla.org](https://addons.mozilla.org/developers/), upload the add-on zip. The
   code is bundled, so when asked whether you need to provide source code, choose **Yes** and
   upload the source zip. Reviewers rebuild the add-on from it with the steps in
   [Building from source](#building-from-source).

The add-on ID is `better-onetab@mesilicon7.github.io` (`browser_specific_settings.gecko.id` in
`apps/extension/src/manifest.ts`). Don't change it after the first upload: AMO and Firefox tie
the listing, updates and saved groups to it. A fork published separately needs its own ID, set
there and in `apps/extension/e2e/firefox.ts`.

To install it permanently for yourself without listing it publicly, add your AMO API keys to
`apps/extension/.env` (see `.env.example`) and run `bun run sign` (unlisted channel).

`web-ext lint` reports 0 errors and 2 warnings. Both are `innerHTML` assignments inside React
DOM's own code, which reviewers see in every React add-on.

## Building from source

These steps rebuild the add-on exactly as uploaded to addons.mozilla.org, from the source zip or
a clone of this repository. Tested on Linux.

1. Install [Bun](https://bun.com) 1.4.5:

   ```sh
   curl -fsSL https://bun.com/install | bash -s "bun-v1.4.5"
   ```

2. In the source folder, run:

   ```sh
   bun install --frozen-lockfile
   bun run build
   ```

3. The add-on is in `apps/extension/dist/`, with the same files as `better-onetab-<version>.zip`.

## Notes and limits

- **Firefox 142 or newer.** The `tabGroups` API needs 139, and the data-collection declaration
  needs 140 on desktop and 142 on Android.
- **Containers aren't kept.** Tabs reopen in the default container; supporting containers needs
  the `cookies` permission.
- **Firefox for Android is untested.** Menus and tab groups are desktop features.
- **Back up now and then.** Everything is stored locally in one storage entry, which keeps writes
  simple and atomic. For very large collections (tens of thousands of tabs), storing each group
  separately would be faster.
