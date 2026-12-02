/**
 * `bun run dev`: builds the add-on, then rebuilds on every change while
 * web-ext runs it in Firefox and reloads it after each rebuild.
 */
import { spawn, type Subprocess } from "bun";

const children: Subprocess[] = [];
const stop = () => {
  for (const child of children) child.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

const run = (cmd: string[]) =>
  spawn({ cmd, stdout: "inherit", stderr: "inherit", stdin: "inherit" });

// A complete first build, so web-ext starts with a valid dist/.
const first = run(["bunx", "vite", "build", "--mode", "development"]);
if ((await first.exited) !== 0) process.exit(1);

children.push(run(["bunx", "vite", "build", "--mode", "development", "--watch"]));
children.push(run(["bunx", "web-ext", "run"]));

await Promise.race(children.map((child) => child.exited));
stop();
