import {
  myBookingResponse,
  slotsResponse,
  type MyBookingResponse,
  type SlotsResponse,
} from '@appt/shared';
import type { ManageLink } from '../utils/booking-link';
import { apiRequest } from './api-client';

function bookingPath(link: ManageLink, action = ''): string {
  return `/public/bookings/${encodeURIComponent(link.ref)}${action}?token=${encodeURIComponent(link.token)}`;
}

export function getMyBooking(link: ManageLink, signal?: AbortSignal): Promise<MyBookingResponse> {
  return apiRequest(bookingPath(link), { parse: (data) => myBookingResponse.parse(data), signal });
}

/** Free times for the next 7 days, with the booking's own time counted as free. */
export function getMyBookingSlots(link: ManageLink, signal?: AbortSignal): Promise<SlotsResponse> {
  return apiRequest(`${bookingPath(link, '/slots')}&days=7`, {
    parse: (data) => slotsResponse.parse(data),
    signal,
  });
}

export function cancelMyBooking(link: ManageLink): Promise<MyBookingResponse> {
  return apiRequest(bookingPath(link, '/cancel'), {
    method: 'POST',
    parse: (data) => myBookingResponse.parse(data),
  });
}

export function rescheduleMyBooking(
  link: ManageLink,
  startsAt: string,
): Promise<MyBookingResponse> {
  return apiRequest(bookingPath(link, '/reschedule'), {
    method: 'POST',
    body: { startsAt },
    parse: (data) => myBookingResponse.parse(data),
  });
}
