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

export type CustomerSummaryRow = {
  id: string;
  name: string;
  phone: string;
  appointmentCount: number;
  lastVisitAt: Date | null;
  nextAppointmentAt: Date | null;
};

/**
 * Customers with their appointment counts, most recently active first.
 * `search` matches part of the name, or digits of the phone number in any
 * format: "0300 123" also finds +923001234567.
 */
export async function findCustomers(
  db: Knex,
  businessId: string,
  options: { search?: string; customerId?: string; limit: number; now: Date },
): Promise<CustomerSummaryRow[]> {
  const query = db('customers as c')
    .leftJoin('appointments as a', 'a.customerId', 'c.id')
    .where('c.businessId', businessId)
    .groupBy('c.id')
    .select(
      'c.id',
      'c.name',
      'c.phone',
      db.raw(
        "(count(a.id) FILTER (WHERE a.status IN ('confirmed', 'completed', 'no_show')))::int AS appointment_count",
      ),
      db.raw(
        "max(lower(a.during)) FILTER (WHERE a.status IN ('confirmed', 'completed') AND lower(a.during) <= ?) AS last_visit_at",
        [options.now],
      ),
      db.raw(
        "min(lower(a.during)) FILTER (WHERE a.status = 'confirmed' AND lower(a.during) > ?) AS next_appointment_at",
        [options.now],
      ),
    )
    .orderBy('c.updatedAt', 'desc')
    .limit(options.limit);

  if (options.customerId) query.andWhere('c.id', options.customerId);
  const search = options.search?.trim();
  if (search) {
    const phoneParts = phoneSearchVariants(search);
    query.andWhere((match) => {
      match.whereILike('c.name', `%${escapeLike(search)}%`);
      for (const digits of phoneParts) match.orWhere('c.phone', 'like', `%${digits}%`);
    });
  }
  return query as unknown as Promise<CustomerSummaryRow[]>;
}

/**
 * Digits to look for in stored numbers (+923001234567). A local "0300…" is
 * also tried as "92300…". Fewer than 3 digits would match almost everyone.
 */
export function phoneSearchVariants(search: string): string[] {
  const digits = search.replace(/\D/g, '');
  if (digits.length < 3) return [];
  return digits.startsWith('0') ? [digits, `92${digits.slice(1)}`] : [digits];
}

function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}
