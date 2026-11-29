export type CleanupFn = () => void | Promise<void>;

export interface ManagedController {
  add(cleanup: CleanupFn): void;
  signal: AbortSignal;
  dispose(): Promise<void>;
}

export function createManagedController(): ManagedController {
  const cleanups: CleanupFn[] = [];
  const abortController = new AbortController();
  let disposed = false;

  const add = (cleanup: CleanupFn) => {
    if (disposed) {
      void cleanup();
      return;
    }
    cleanups.push(cleanup);
  };

  const dispose = async () => {
    if (disposed) return;
    disposed = true;

    if (!abortController.signal.aborted) {
      abortController.abort();
    }

    const pending = cleanups.splice(0, cleanups.length).reverse();
    for (const fn of pending) {
      try {
        await fn();
      } catch {
        // Ignore individual teardown errors so remaining cleanups still run
      }
    }
  };

  return {
    add,
    signal: abortController.signal,
    dispose
  };
}
