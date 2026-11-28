import {
  appointmentDetail,
  appointmentsResponse,
  ownerSlotsResponse,
  type AppointmentDetail,
  type AppointmentsResponse,
  type ManualBookingRequest,
  type OwnerSlotsResponse,
  type StatusChangeRequest,
} from '@appt/shared';
import { apiRequest } from './api-client';

/** The day's appointments ("2026-12-01", in the business's time zone). */
export function getAppointments(date: string, signal?: AbortSignal): Promise<AppointmentsResponse> {
  return apiRequest(`/appointments?date=${encodeURIComponent(date)}`, {
    parse: (data) => appointmentsResponse.parse(data),
    signal,
  });
}

export function getAppointment(id: string, signal?: AbortSignal): Promise<AppointmentDetail> {
  return apiRequest(`/appointments/${encodeURIComponent(id)}`, {
    parse: (data) => appointmentDetail.parse(data),
    signal,
  });
}

/** Cancel, complete or mark as no-show. */
export function changeStatus(id: string, change: StatusChangeRequest): Promise<AppointmentDetail> {
  return apiRequest(`/appointments/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: change,
    parse: (data) => appointmentDetail.parse(data),
  });
}

export function reschedule(id: string, startsAt: string): Promise<AppointmentDetail> {
  return apiRequest(`/appointments/${encodeURIComponent(id)}/reschedule`, {
    method: 'POST',
    body: { startsAt },
    parse: (data) => appointmentDetail.parse(data),
  });
}

/** A booking taken by phone or for a walk-in. */
export function createBooking(booking: ManualBookingRequest): Promise<AppointmentDetail> {
  return apiRequest('/appointments', {
    method: 'POST',
    body: booking,
    parse: (data) => appointmentDetail.parse(data),
  });
}

/** One day's slots. Pass the appointment being moved, so its own time counts as free. */
export function getSlots(
  query: { serviceId: string; date: string; appointmentId?: string },
  signal?: AbortSignal,
): Promise<OwnerSlotsResponse> {
  const params = new URLSearchParams({ serviceId: query.serviceId, date: query.date });
  if (query.appointmentId) params.set('appointmentId', query.appointmentId);
  return apiRequest(`/slots?${params.toString()}`, {
    parse: (data) => ownerSlotsResponse.parse(data),
    signal,
  });
}
