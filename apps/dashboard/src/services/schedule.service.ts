import { z } from 'zod';
import {
  openingHoursResponse,
  timeOffEntry,
  timeOffResponse,
  type OpeningHoursRequest,
  type OpeningHoursResponse,
  type TimeOffEntry,
  type TimeOffInput,
  type TimeOffResponse,
} from '@appt/shared';
import { apiRequest } from './api-client';

export function getOpeningHours(signal?: AbortSignal): Promise<OpeningHoursResponse> {
  return apiRequest('/opening-hours', {
    parse: (data) => openingHoursResponse.parse(data),
    signal,
  });
}

export function saveOpeningHours(week: OpeningHoursRequest): Promise<OpeningHoursResponse> {
  return apiRequest('/opening-hours', {
    method: 'PUT',
    body: week,
    parse: (data) => openingHoursResponse.parse(data),
  });
}

export function getTimeOff(signal?: AbortSignal): Promise<TimeOffEntry[]> {
  return apiRequest('/time-off', { parse: (data) => z.array(timeOffEntry).parse(data), signal });
}

export function addTimeOff(timeOff: TimeOffInput): Promise<TimeOffResponse> {
  return apiRequest('/time-off', {
    method: 'POST',
    body: timeOff,
    parse: (data) => timeOffResponse.parse(data),
  });
}

export function deleteTimeOff(id: string): Promise<void> {
  return apiRequest(`/time-off/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
