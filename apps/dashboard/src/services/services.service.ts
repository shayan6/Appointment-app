import { z } from 'zod';
import {
  deleteServiceResponse,
  ownerService,
  type DeleteServiceResponse,
  type OwnerService,
  type ServiceInput,
} from '@appt/shared';
import { apiRequest } from './api-client';

export function getServices(signal?: AbortSignal): Promise<OwnerService[]> {
  return apiRequest('/services', { parse: (data) => z.array(ownerService).parse(data), signal });
}

export function createService(service: ServiceInput): Promise<OwnerService> {
  return apiRequest('/services', {
    method: 'POST',
    body: service,
    parse: (data) => ownerService.parse(data),
  });
}

export function updateService(id: string, service: ServiceInput): Promise<OwnerService> {
  return apiRequest(`/services/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: service,
    parse: (data) => ownerService.parse(data),
  });
}

/** Deletes a service, or archives it when it has bookings. */
export function deleteService(id: string): Promise<DeleteServiceResponse> {
  return apiRequest(`/services/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    parse: (data) => deleteServiceResponse.parse(data),
  });
}
