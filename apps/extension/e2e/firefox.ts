/**
 * End-to-end check of the built add-on in a real Firefox.
 *
 *   bun run build && bun run test:e2e
 *
 * Uses Firefox on your PATH, or FIREFOX_BIN=/path/to/firefox. Runs headless,
 * installs dist/ as a temporary add-on, serves a few local pages, and drives
 * the real UI: save (with a Firefox tab group), restore, export, import,
 * open a saved tab, theme, popup. Exits non-zero if any check fails.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { connectMarionette, elementId } from "./marionette";

const ADDON_ID = "better-onetab@mesilicon7.github.io";
const UUID = "6fc64915-2fb0-4dab-bb84-cea78291b16e";
const EXT = `moz-extension://${UUID}`;
const DIST = resolve(import.meta.dir, "../dist");
const PORT = 2828;
const FIREFOX = process.env.FIREFOX_BIN ?? "firefox";

const work = mkdtempSync(join(tmpdir(), "better-onetab-e2e-"));
const profile = join(work, "profile");
const downloads = join(work, "downloads");
for (const dir of [profile, downloads]) mkdirSync(dir, { recursive: true });

const prefs: Record<string, string | number | boolean> = {
  "marionette.port": PORT,
  // A fixed internal UUID, so the test knows the extension's page URLs.
  "extensions.webextensions.uuids": JSON.stringify({ [ADDON_ID]: UUID }),
  "browser.download.dir": downloads,
  "browser.download.folderList": 2,
  "browser.download.useDownloadDir": true,
  "browser.download.always_ask_before_handling_new_types": false,
  "browser.download.alwaysOpenPanel": false,
  "browser.shell.checkDefaultBrowser": false,
  "browser.startup.homepage_override.mstone": "ignore",
  "browser.aboutwelcome.enabled": false,
  "datareporting.policy.dataSubmissionEnabled": false,
  "app.update.disabledForTesting": true,
};
writeFileSync(
  join(profile, "user.js"),
  Object.entries(prefs)
    .map(([key, value]) => `user_pref(${JSON.stringify(key)}, ${JSON.stringify(value)});`)
    .join("\n"),
);

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch(request) {
    const name = new URL(request.url).pathname.slice(1) || "home";
    return new Response(`<!doctype html><title>Page ${name}</title><h1>${name}</h1>`, {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  },
});
const page = (name: string) => `http://127.0.0.1:${server.port}/${name}`;

const firefox = Bun.spawn(
  [
    FIREFOX,
    "-headless",
    "-marionette",
    "-remote-allow-system-access",
    "-no-remote",
    "-profile",
    profile,
    "about:blank",
  ],
  {
    env: {
      ...process.env,
      MOZ_HEADLESS_WIDTH: "1280",
      MOZ_HEADLESS_HEIGHT: "900",
      MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1",
    },
    stdout: "ignore",
    stderr: "ignore",
  },
);

const results: boolean[] = [];
function check(name: string, ok: boolean, detail = "") {
  results.push(ok);
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? `  (${detail})` : ""}`);
}

interface SavedGroup {
  name: string;
  color?: string;
  tabs: Array<{ url: string; title: string }>;
}

const m = await connectMarionette(PORT);
const send = <T = unknown>(command: string, params?: Record<string, unknown>) =>
  m.send<T>(command, params);
const find = async (xpath: string) =>
  elementId(
    await send<{ value: Record<string, string> }>("WebDriver:FindElement", {
      using: "xpath",
      value: xpath,
    }),
  );
const click = async (xpath: string) => send("WebDriver:ElementClick", { id: await find(xpath) });
const type = async (xpath: string, text: string) =>
  send("WebDriver:ElementSendKeys", { id: await find(xpath), text });
const handles = () => send<string[]>("WebDriver:GetWindowHandles");
const focus = (handle: string) => send("WebDriver:SwitchToWindow", { handle, focus: true });

/** Runs an async function body in the current extension page, with its `browser` API. */
async function inPage<T>(body: string): Promise<T> {
  const script = `const browser = (window.wrappedJSObject ?? window).browser; return (async () => { ${body} })();`;
  return (await send<{ value: T }>("WebDriver:ExecuteScript", { script, args: [] })).value;
}

async function openTab(url: string): Promise<string> {
  const before = new Set(await handles());
  if (url.startsWith("moz-extension:")) {
    // Remote protocols may not navigate to extension pages, so open the tab
    // the way Firefox's own UI does, then drive it like any page.
    await send("Marionette:SetContext", { value: "chrome" });
    await send("WebDriver:ExecuteScript", {
      script: `const win = Services.wm.getMostRecentWindow("navigator:browser");
        win.gBrowser.selectedTab = win.gBrowser.addTab(arguments[0], {
          triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
        });`,
      args: [url],
    });
    await send("Marionette:SetContext", { value: "content" });
    await Bun.sleep(600);
  } else {
    await send("WebDriver:NewWindow", { type: "tab" });
  }
  const handle = (await handles()).find((candidate) => !before.has(candidate));
  if (!handle) throw new Error(`No new tab for ${url}`);
  await focus(handle);
  if (!url.startsWith("moz-extension:")) await send("WebDriver:Navigate", { url });
  return handle;
}

const loadData = () =>
  inPage<{ groups: SavedGroup[] }>(`return (await browser.storage.local.get("data")).data;`);

let failed = false;
try {
  await send("WebDriver:NewSession", { capabilities: {} });
  const installed = await send<{ value: string }>("Addon:Install", { path: DIST, temporary: true });
  check("installs as a temporary add-on", installed.value === ADDON_ID, installed.value);

  await send("WebDriver:Navigate", { url: page("alpha") });
  for (const name of ["beta", "gamma", "delta"]) await openTab(page(name));
  const manager = await openTab(`${EXT}/manager/index.html`);
  check(
    "manager page renders",
    (await inPage<number>(`return document.querySelector("#root")?.children.length ?? 0;`)) > 0,
  );

  const menuError = await inPage<string>(`
    return new Promise((done) => browser.menus.create({ id: "save-window", title: "probe", contexts: ["tab"] },
      () => done(browser.runtime.lastError?.message ?? "")));`);
  check(
    "background page registered its menus",
    /already exists/i.test(menuError),
    menuError || "no error",
  );

  await inPage(`
    const tabs = await browser.tabs.query({ currentWindow: true });
    const ids = tabs.filter((t) => /alpha|beta/.test(t.url)).map((t) => t.id);
    const groupId = await browser.tabs.group({ tabIds: ids });
    await browser.tabGroups.update(groupId, { title: "Research", color: "blue" });`);

  const saved = await inPage<{ saved: number }>(`
    const win = await browser.windows.getCurrent();
    return browser.runtime.sendMessage({ type: "save", scope: "window", windowId: win.id });`);
  check("background page saves the window", saved.saved === 4, JSON.stringify(saved));
  await Bun.sleep(500);

  const groups = (await loadData()).groups;
  const first = groups[0];
  check(
    "a Firefox tab group becomes a named, colored group",
    groups.length === 2 &&
      first?.name === "Research" &&
      first.color === "blue" &&
      first.tabs.length === 2,
    groups.map((g) => `${g.name || "(unnamed)"}:${g.color ?? "-"}:${g.tabs.length}`).join(" | "),
  );
  const left = await inPage<string[]>(
    `return (await browser.tabs.query({ currentWindow: true })).map((t) => t.url);`,
  );
  check(
    "saved tabs close; Better OneTab stays",
    left.length === 1 && left[0]!.startsWith(EXT),
    left.join(", "),
  );

  await focus(manager);
  await click(`//article[@aria-label="Research"]//button[normalize-space()="Restore"]`);
  await Bun.sleep(1500);
  const restored = await inPage<{
    tabs: Array<{ title: string; discarded: boolean; groupId: number }>;
    native: Array<{ id: number; title: string; color: string }>;
  }>(`
    return {
      tabs: (await browser.tabs.query({ currentWindow: true })).filter((t) => t.url.startsWith("http")).map((t) => ({ title: t.title, discarded: t.discarded, groupId: t.groupId })),
      native: await browser.tabGroups.query({}),
    };`);
  check(
    "restore reopens tabs unloaded, with titles",
    restored.tabs.length === 2 && restored.tabs.every((t) => t.discarded),
    JSON.stringify(restored.tabs.map((t) => t.title)),
  );
  const native = restored.native.find((g) => g.title === "Research");
  check(
    "restore recreates the Firefox tab group",
    native?.color === "blue" && restored.tabs.every((t) => t.groupId === native.id),
  );
  check("a restored group leaves the list", (await loadData()).groups.length === 1);

  await click(`//header//button[normalize-space()="Export"]`);
  await Bun.sleep(400);
  await click(`//*[@role="dialog"]//button[normalize-space()="Download"]`);
  let file: string | undefined;
  for (let i = 0; i < 40 && !file; i++) {
    await Bun.sleep(250);
    file = readdirSync(downloads).find((name) => name.endsWith(".json"));
  }
  const backup = file ? JSON.parse(readFileSync(join(downloads, file), "utf8")) : undefined;
  check(
    "Export downloads a JSON backup",
    backup?.format === "better-onetab-backup" && backup.groups.length === 1,
    file ?? "no file",
  );

  await Bun.sleep(300);
  await click(`//header//button[normalize-space()="Import"]`);
  await Bun.sleep(400);
  await click(`//*[@role="dialog"]//button[normalize-space()="Pasted text"]`);
  await type(
    `//textarea[@aria-label="Text to import"]`,
    `## From my notes\n- [Epsilon](${page("epsilon")})\n${page("zeta")}`,
  );
  await Bun.sleep(300);
  await click(`//*[@role="dialog"]//footer//button[normalize-space()="Import"]`);
  await Bun.sleep(700);
  const imported = (await loadData()).groups.find((g) => g.name === "From my notes");
  check("Import adds a group from pasted Markdown", imported?.tabs.length === 2);

  await click(`//a[normalize-space()="Epsilon"]`);
  await Bun.sleep(800);
  await focus(manager);
  const opened = await inPage<string[]>(
    `return (await browser.tabs.query({ currentWindow: true })).map((t) => t.url);`,
  );
  const remaining = (await loadData()).groups.find((g) => g.name === "From my notes");
  check(
    "clicking a saved tab opens it and takes it off the list",
    opened.includes(page("epsilon")) && remaining?.tabs.length === 1,
  );

  await inPage(`const s = (await browser.storage.local.get("settings")).settings ?? {};
    await browser.storage.local.set({ settings: { ...s, theme: "dark" } });`);
  await Bun.sleep(500);
  check(
    "theme setting applies live",
    (await inPage<string>(`return document.documentElement.dataset.theme;`)) === "dark",
  );

  await openTab(page("eta"));
  await openTab(`${EXT}/popup/index.html`);
  await Bun.sleep(600);
  const label = await inPage<string>(
    `return document.querySelector("main button")?.textContent ?? "";`,
  );
  check("popup counts the window's tabs", /Save \d+ tabs?/.test(label), label);
  await click(`//main//button[starts-with(normalize-space(), "Save ")]`);
  await Bun.sleep(1200);
  await focus((await handles())[0]!);
  const final = await loadData();
  check(
    "popup's Save button saves the window",
    final.groups.some((g) => g.tabs.some((t) => t.url === page("eta"))),
  );
} catch (error) {
  failed = true;
  console.error("✗ aborted:", error instanceof Error ? error.message : error);
} finally {
  m.close();
  firefox.kill();
  await server.stop(true);
  rmSync(work, { recursive: true, force: true });
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} checks passed`);
process.exit(failed || passed !== results.length ? 1 : 0);
