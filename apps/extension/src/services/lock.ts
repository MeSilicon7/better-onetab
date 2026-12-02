const localQueues = new Map<string, Promise<unknown>>();

/**
 * Runs `task` while holding a named lock. Extension pages and the background
 * page share one origin, so the Web Locks API serialises writes across all of
 * them (popup, manager tabs, background). Without it (unit tests), tasks are
 * queued within the current context.
 */
export function withLock<T>(name: string, task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request(name, task);
  }
  const previous = localQueues.get(name) ?? Promise.resolve();
  const run = previous.then(task, task);
  localQueues.set(
    name,
    run.catch(() => undefined),
  );
  return run;
}
