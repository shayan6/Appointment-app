import type { z } from 'zod';
import { ErrorCodes, type OwnerService, type serviceInput } from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { ServiceRow } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import { findService } from './services.repository.js';

/** All of a business's services, including inactive ones, in their booking-page order. */
export async function listServices(db: Knex, businessId: string): Promise<OwnerService[]> {
  const rows = await db('services')
    .where({ businessId })
    .orderBy([{ column: 'sortOrder' }, { column: 'name' }]);
  return rows.map(toOwnerService);
}

/** Adds a service at the end of the list. */
export async function createService(
  db: Knex,
  businessId: string,
  data: z.infer<typeof serviceInput>,
): Promise<OwnerService> {
  const last = await db('services').where({ businessId }).max({ sortOrder: 'sortOrder' }).first();
  const [row] = await db('services')
    .insert({ businessId, ...data, sortOrder: (last?.sortOrder ?? -1) + 1 })
    .returning('*');
  if (!row) throw new Error('Could not create the service');
  return toOwnerService(row);
}

export async function updateService(
  db: Knex,
  businessId: string,
  serviceId: string,
  data: z.infer<typeof serviceInput>,
): Promise<OwnerService> {
  const [row] = await db('services')
    .where({ id: serviceId, businessId })
    .update({ ...data, updatedAt: new Date() })
    .returning('*');
  if (!row) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Service not found');
  return toOwnerService(row);
}

/**
 * Deletes a service that was never booked. One with bookings (past or future) is archived
 * instead: hidden from the booking page, while its bookings keep their service.
 */
export async function deleteService(
  db: Knex,
  businessId: string,
  serviceId: string,
): Promise<{ outcome: 'deleted' | 'archived' }> {
  const service = await findService(db, businessId, serviceId);
  if (!service) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Service not found');

  const booked = await db('appointments').where({ serviceId }).first('id');
  if (booked) {
    await db('services')
      .where({ id: serviceId })
      .update({ isActive: false, updatedAt: new Date() });
    return { outcome: 'archived' };
  }
  await db('services').where({ id: serviceId }).delete();
  return { outcome: 'deleted' };
}

function toOwnerService(row: ServiceRow): OwnerService {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    durationMinutes: row.durationMinutes,
    price: { amountMinor: row.priceMinor, currency: row.currency },
    isActive: row.isActive,
    sortOrder: row.sortOrder,
  };
}
