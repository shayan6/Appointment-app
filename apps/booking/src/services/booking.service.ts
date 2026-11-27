import {
  bookingPageResponse,
  slotsResponse,
  type BookingPageResponse,
  type SlotsResponse,
} from '@appt/shared';
import { apiGet } from './api-client';

export function getBookingPage(slug: string, signal?: AbortSignal): Promise<BookingPageResponse> {
  return apiGet(
    `/public/b/${encodeURIComponent(slug)}`,
    (data) => bookingPageResponse.parse(data),
    signal,
  );
}

export function getSlots(
  slug: string,
  serviceId: string,
  signal?: AbortSignal,
): Promise<SlotsResponse> {
  const query = new URLSearchParams({ serviceId, days: '7' });
  return apiGet(
    `/public/b/${encodeURIComponent(slug)}/slots?${query}`,
    (data) => slotsResponse.parse(data),
    signal,
  );
}
