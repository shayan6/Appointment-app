import { useEffect, useState } from 'react';
import type { BookingPageResponse } from '@appt/shared';
import { ApiRequestError } from '../../services/api-client';
import { getBookingPage } from '../../services/booking.service';

export type BookingPageState =
  | { status: 'loading' }
  | { status: 'ready'; page: BookingPageResponse }
  | { status: 'not-found' }
  | { status: 'error' };

/** Loads a business's booking page. `retry` loads it again after an error. */
export function useBookingPage(slug: string): { state: BookingPageState; retry: () => void } {
  function retry() {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  const [state, setState] = useState<BookingPageState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getBookingPage(slug, controller.signal).then(
      (page) => setState({ status: 'ready', page }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiRequestError && error.status === 404) {
          setState({ status: 'not-found' });
          return;
        }
        console.error('Could not load the booking page', error);
        setState({ status: 'error' });
      },
    );

    return () => controller.abort();
  }, [slug, attempt]);

  return { state, retry };
}
