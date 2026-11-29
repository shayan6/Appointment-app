import { useEffect, useState } from 'react';
import type { MyBookingResponse } from '@appt/shared';
import { ApiRequestError } from '../services/api-client';
import { getMyBooking } from '../services/my-booking.service';
import type { ManageLink } from '../utils/booking-link';

export type MyBookingState =
  | { status: 'loading' }
  | { status: 'ready'; data: MyBookingResponse }
  | { status: 'not-found' }
  | { status: 'error' };

/**
 * Loads the customer's booking from their link. `setData` shows the answer to a
 * cancel or move without loading again; `reload` loads it again.
 */
export function useMyBooking(link: ManageLink): {
  state: MyBookingState;
  reload: () => void;
  setData: (data: MyBookingResponse) => void;
} {
  function reload() {
    setAttempt((n) => n + 1);
  }

  function setData(data: MyBookingResponse) {
    setState({ status: 'ready', data });
  }

  const [state, setState] = useState<MyBookingState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    getMyBooking(link, controller.signal).then(
      (data) => setState({ status: 'ready', data }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiRequestError && error.status === 404) {
          setState({ status: 'not-found' });
          return;
        }
        console.error('Could not load the booking', error);
        setState((previous) => (previous.status === 'ready' ? previous : { status: 'error' }));
      },
    );

    return () => controller.abort();
  }, [link.ref, link.token, attempt]);

  return { state, reload, setData };
}
