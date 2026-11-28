import { useEffect, useRef, useState } from 'react';

export type ApiDataState<T> =
  { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: unknown };

/**
 * Loads data for a page, with `reload` to load it again and `setData` to show a
 * saved result without another request. `load` is read on each (re)load.
 *
 * Pass `keys` (e.g. the chosen date) to load again whenever one of them changes;
 * the old data is dropped then, so it's never shown for the wrong date. A plain
 * `reload()` keeps showing the current data until the new data arrives.
 */
export function useApiData<T>(
  load: (signal: AbortSignal) => Promise<T>,
  keys: readonly unknown[] = [],
): {
  state: ApiDataState<T>;
  reload: () => void;
  setData: (data: T) => void;
} {
  const keysId = JSON.stringify(keys);

  function reload() {
    setReloadCount((count) => count + 1);
  }

  function setData(data: T) {
    setState({ status: 'ready', data });
  }

  const [state, setState] = useState<ApiDataState<T>>({ status: 'loading' });
  const [reloadCount, setReloadCount] = useState(0);
  const loadedKeysId = useRef(keysId);

  useEffect(() => {
    if (loadedKeysId.current !== keysId) {
      loadedKeysId.current = keysId;
      setState({ status: 'loading' });
    }
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: 'ready', data });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Could not load data', error);
        setState({ status: 'error', error });
      },
    );
    return () => controller.abort();
    // Runs on mount, on reload() and when the keys change: `load` is read fresh each time.
  }, [reloadCount, keysId]);

  return { state, reload, setData };
}
