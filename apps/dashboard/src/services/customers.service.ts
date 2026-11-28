import {
  customerDetail,
  customersResponse,
  type CustomerDetail,
  type CustomersResponse,
} from '@appt/shared';
import { apiRequest } from './api-client';

/** Customers matching part of a name or phone number; the most recent first without a search. */
export function searchCustomers(search: string, signal?: AbortSignal): Promise<CustomersResponse> {
  const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
  return apiRequest(`/customers${query}`, {
    parse: (data) => customersResponse.parse(data),
    signal,
  });
}

export function getCustomer(id: string, signal?: AbortSignal): Promise<CustomerDetail> {
  return apiRequest(`/customers/${encodeURIComponent(id)}`, {
    parse: (data) => customerDetail.parse(data),
    signal,
  });
}
