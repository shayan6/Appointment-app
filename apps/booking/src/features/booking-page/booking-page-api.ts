import { bookingPageResponse, type BookingPageResponse } from '@appt/shared';
import { apiGet } from '../../lib/api-client';

export function getBookingPage(slug: string, signal?: AbortSignal): Promise<BookingPageResponse> {
  return apiGet(
    `/public/b/${encodeURIComponent(slug)}`,
    (data) => bookingPageResponse.parse(data),
    signal,
  );
}
