export interface ExternalStore<T> {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => T | undefined;
  /** Publish a value we already know (e.g. right after writing it). */
  set: (value: T) => void;
}

/**
 * A tiny store for `useSyncExternalStore`: loads lazily on first subscribe,
 * then follows `watch` (storage.onChanged), so every open Better OneTab page
 * shows the same data.
 */
export function createExternalStore<T>(
  load: () => Promise<T>,
  watch: (publish: (value: T) => void) => () => void,
): ExternalStore<T> {
  let value: T | undefined;
  let started = false;
  let changedWhileLoading = false;
  const listeners = new Set<() => void>();

  const set = (next: T) => {
    value = next;
    for (const listener of listeners) listener();
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      if (!started) {
        started = true;
        watch((next) => {
          changedWhileLoading = true;
          set(next);
        });
        void (async () => {
          try {
            const loaded = await load();
            // A change event that arrived first is newer than this load.
            if (!changedWhileLoading) set(loaded);
          } catch (error) {
            console.error("Better OneTab: couldn't load storage.", error);
          }
        })();
      }
      return () => listeners.delete(listener);
    },
    getSnapshot: () => value,
    set,
  };
}
