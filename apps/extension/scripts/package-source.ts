/**
 * First half of `bun run package`: zips the source code addons.mozilla.org
 * asks for. The add-on is bundled and minified, so reviewers rebuild it from
 * this zip ("Building from source" in README.md) and compare the result with
 * the uploaded add-on.
 *
 * The zip holds the current commit, so only files git tracks: never
 * node_modules, dist or .env. Uncommitted changes stop it, because the add-on
 * zip is built from the working tree and the two would no longer match.
 */
import { mkdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { $ } from "bun";
import pkg from "../package.json" with { type: "json" };

const root = resolve(import.meta.dir, "../../..");
const out = resolve(import.meta.dir, `../artifacts/better-onetab-${pkg.version}-source.zip`);

const changes = (await $`git -C ${root} status --porcelain`.text()).trimEnd();
if (changes) {
  console.error(`Commit or stash these first, so the source zip matches the add-on:\n${changes}`);
  process.exit(1);
}

mkdirSync(dirname(out), { recursive: true });
// From the repository root: run in a subfolder, git archive packs only that folder.
await $`git -C ${root} archive --format=zip --output=${out} HEAD`;
console.log(`Source code for review: ${relative(process.cwd(), out)}`);
