import { useEffect, useState } from 'react';

export type ApiDataState<T> =
  { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: unknown };

/**
 * Loads data for a page once, with `reload` to load it again and `setData` to show a
 * saved result without another request. `load` is read on each (re)load.
 */
export function useApiData<T>(load: (signal: AbortSignal) => Promise<T>): {
  state: ApiDataState<T>;
  reload: () => void;
  setData: (data: T) => void;
} {
  function reload() {
    setReloadCount((count) => count + 1);
  }

  function setData(data: T) {
    setState({ status: 'ready', data });
  }

  const [state, setState] = useState<ApiDataState<T>>({ status: 'loading' });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => setState({ status: 'ready', data }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Could not load data', error);
        setState({ status: 'error', error });
      },
    );
    return () => controller.abort();
    // Runs on mount and on reload() only: `load` is a page's fixed request.
  }, [reloadCount]);

  return { state, reload, setData };
}
