import { useEffect, useState } from 'react';
import type { SlotsResponse } from '@appt/shared';

/** How often free times are reloaded while the step is open. */
export const SLOTS_REFRESH_MS = 30_000;

export type SlotsState =
  { status: 'loading' } | { status: 'ready'; data: SlotsResponse } | { status: 'error' };

/**
 * Free times over the next 7 days, from `load` (a business's service, or the times
 * a booking can move to). Reloads every 30 seconds, whenever the customer comes back
 * to the tab, and when `sourceKey` or `refreshKey` changes, so newly taken times
 * disappear. A failed reload keeps showing the last good data.
 */
export function useSlots(
  load: (signal: AbortSignal) => Promise<SlotsResponse>,
  sourceKey: string,
  refreshKey = 0,
): { state: SlotsState; reload: () => void } {
  function reload() {
    setReloadCount((count) => count + 1);
  }

  const [state, setState] = useState<SlotsState>({ status: 'loading' });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    load(controller.signal).then(
      (data) => setState({ status: 'ready', data }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Could not load free times', error);
        setState((previous) => (previous.status === 'ready' ? previous : { status: 'error' }));
      },
    );

    return () => controller.abort();
    // `load` is read fresh each time; `sourceKey` says when it asks for something else.
  }, [sourceKey, reloadCount, refreshKey]);

  useEffect(() => {
    function reloadWhenVisible() {
      if (document.visibilityState === 'visible') reload();
    }

    const timer = setInterval(reload, SLOTS_REFRESH_MS);
    document.addEventListener('visibilitychange', reloadWhenVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', reloadWhenVisible);
    };
  }, []);

  return { state, reload };
}
