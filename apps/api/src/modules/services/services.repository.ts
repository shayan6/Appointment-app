import type { Knex } from '../../db/knex.js';
import type { ServiceRow } from '../../db/tables.js';

/** Services customers can book, in the order the business arranged them. */
export async function findActiveServices(db: Knex, businessId: string): Promise<ServiceRow[]> {
  return db('services')
    .where({ businessId, isActive: true })
    .orderBy([{ column: 'sortOrder' }, { column: 'name' }]);
}

/** A service of this business, or undefined (also when it belongs to another business). */
export async function findService(
  db: Knex,
  businessId: string,
  serviceId: string,
): Promise<ServiceRow | undefined> {
  return db('services').where({ id: serviceId, businessId }).first();
}
