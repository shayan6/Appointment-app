import type { Knex } from '../../db/knex.js';

/**
 * Finds the business's customer with this phone number, or creates one.
 * Repeat customers keep one record; their latest name is kept.
 */
export async function upsertCustomer(
  db: Knex,
  businessId: string,
  customer: { name: string; phone: string },
): Promise<string> {
  const [row] = await db('customers')
    .insert({ businessId, name: customer.name, phone: customer.phone })
    .onConflict(['businessId', 'phone'])
    .merge({ name: customer.name, updatedAt: db.fn.now() as unknown as Date })
    .returning('id');
  if (!row) throw new Error('Customer upsert returned no row');
  return row.id;
}
