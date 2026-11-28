import {
  ErrorCodes,
  type CustomerDetail,
  type CustomerSummary,
  type CustomersResponse,
} from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { BusinessRow } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import { findCustomerAppointments } from '../appointments/appointments.repository.js';
import { withReminders } from '../appointments/appointments.service.js';
import { findCustomers, type CustomerSummaryRow } from './customers.repository.js';

/** How many customers one search shows; the owner can search more precisely. */
export const CUSTOMERS_PAGE_SIZE = 50;

export async function searchCustomers(
  db: Knex,
  businessId: string,
  search?: string,
): Promise<CustomersResponse> {
  const rows = await findCustomers(db, businessId, {
    search,
    limit: CUSTOMERS_PAGE_SIZE + 1,
    now: new Date(),
  });
  return {
    customers: rows.slice(0, CUSTOMERS_PAGE_SIZE).map(toSummary),
    hasMore: rows.length > CUSTOMERS_PAGE_SIZE,
  };
}

/** A customer with all their appointments, newest first. */
export async function getCustomer(
  db: Knex,
  business: BusinessRow,
  customerId: string,
): Promise<CustomerDetail> {
  const [row] = await findCustomers(db, business.id, { customerId, limit: 1, now: new Date() });
  if (!row) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Customer not found');
  const appointments = await findCustomerAppointments(db, business.id, customerId);

  return {
    customer: toSummary(row),
    timezone: business.timezone,
    appointments: await withReminders(db, appointments),
  };
}

function toSummary(row: CustomerSummaryRow): CustomerSummary {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    appointmentCount: row.appointmentCount,
    lastVisitAt: row.lastVisitAt?.toISOString() ?? null,
    nextAppointmentAt: row.nextAppointmentAt?.toISOString() ?? null,
  };
}
