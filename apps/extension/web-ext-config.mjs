// Settings for Mozilla's web-ext CLI (run, lint, build, sign).
// https://extensionworkshop.com/documentation/develop/web-ext-command-reference/
export default {
  sourceDir: "./dist",
  artifactsDir: "./artifacts",
  build: {
    overwriteDest: true,
    filename: "better-onetab-{version}.zip",
  },
  run: {
    target: ["firefox-desktop"],
    startUrl: ["https://developer.mozilla.org/", "https://www.mozilla.org/"],
  },
};
