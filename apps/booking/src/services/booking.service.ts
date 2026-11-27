import {
  bookingPageResponse,
  confirmResponse,
  holdResponse,
  slotsResponse,
  type BookingPageResponse,
  type ConfirmRequest,
  type ConfirmResponse,
  type HoldResponse,
  type SlotsResponse,
} from '@appt/shared';
import { apiGet, apiRequest } from './api-client';

function businessPath(slug: string): string {
  return `/public/b/${encodeURIComponent(slug)}`;
}

export function getBookingPage(slug: string, signal?: AbortSignal): Promise<BookingPageResponse> {
  return apiGet(businessPath(slug), (data) => bookingPageResponse.parse(data), signal);
}

export function getSlots(
  slug: string,
  serviceId: string,
  signal?: AbortSignal,
): Promise<SlotsResponse> {
  const query = new URLSearchParams({ serviceId, days: '7' });
  return apiGet(
    `${businessPath(slug)}/slots?${query}`,
    (data) => slotsResponse.parse(data),
    signal,
  );
}

/** Reserves a time for 10 minutes while the customer enters their details. */
export function holdTime(slug: string, serviceId: string, startsAt: string): Promise<HoldResponse> {
  return apiRequest(`${businessPath(slug)}/holds`, {
    method: 'POST',
    body: { serviceId, startsAt },
    parse: (data) => holdResponse.parse(data),
  });
}

/** Lets go of a hold early, so others can book the time straight away. */
export function releaseHold(slug: string, holdId: string): Promise<void> {
  return apiRequest(`${businessPath(slug)}/holds/${encodeURIComponent(holdId)}`, {
    method: 'DELETE',
  });
}

export function confirmBooking(
  slug: string,
  holdId: string,
  details: ConfirmRequest,
): Promise<ConfirmResponse> {
  return apiRequest(`${businessPath(slug)}/holds/${encodeURIComponent(holdId)}/confirm`, {
    method: 'POST',
    body: details,
    parse: (data) => confirmResponse.parse(data),
  });
}
