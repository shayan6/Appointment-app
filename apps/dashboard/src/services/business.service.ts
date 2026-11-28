import { businessProfile, type BusinessProfile, type UpdateBusinessRequest } from '@appt/shared';
import { apiRequest } from './api-client';

export function getBusiness(signal?: AbortSignal): Promise<BusinessProfile> {
  return apiRequest('/business', { parse: (data) => businessProfile.parse(data), signal });
}

export function updateBusiness(details: UpdateBusinessRequest): Promise<BusinessProfile> {
  return apiRequest('/business', {
    method: 'PUT',
    body: details,
    parse: (data) => businessProfile.parse(data),
  });
}
