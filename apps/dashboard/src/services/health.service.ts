import { healthResponse, type HealthResponse } from '@appt/shared';
import { apiGet } from './api-client';

export function getHealth(): Promise<HealthResponse> {
  return apiGet('/health', (data) => healthResponse.parse(data));
}
