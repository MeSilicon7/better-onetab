import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import pkg from "./package.json" with { type: "json" };
import { createManifest } from "./src/manifest.ts";

const path = (relative: string) => resolve(import.meta.dirname, relative);

/**
 * One build produces the whole add-on:
 *   dist/manifest.json         from src/manifest.ts
 *   dist/background.js         event page (an ES module; Firefox 112+ supports that)
 *   dist/popup/index.html      toolbar popup
 *   dist/manager/index.html    full-page manager
 *
 * `bun run dev:ui` serves the same pages on localhost with a fake `browser`
 * API (src/dev), so the UI can be built with hot reload in any browser.
 */
export default defineConfig({
  root: path("src/pages"),
  publicDir: path("public"),
  envDir: path("."),
  plugins: [react(), tailwindcss(), manifest()],
  build: {
    outDir: path("dist"),
    emptyOutDir: true,
    target: "firefox140",
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: {
        popup: path("src/pages/popup/index.html"),
        manager: path("src/pages/manager/index.html"),
        background: path("src/background/index.ts"),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === "background" ? "background.js" : "assets/[name]-[hash].js",
        codeSplitting: {
          groups: [
            // Shared with the background page: data model, storage, tab actions.
            {
              name: "core",
              priority: 2,
              test: /[\\/](packages[\\/]core|src[\\/]services)[\\/]/,
            },
            // Only the pages load these: React, Radix, icons, the design system.
            {
              name: "ui",
              priority: 1,
              test: /[\\/](node_modules|packages[\\/]ui|src[\\/]state|src[\\/]pages[\\/]shared)[\\/]/,
            },
          ],
        },
      },
    },
  },
});

function manifest(): Plugin {
  return {
    name: "better-onetab:manifest",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "manifest.json",
        source: `${JSON.stringify(createManifest(pkg.version), null, 2)}\n`,
      });
    },
  };
}
