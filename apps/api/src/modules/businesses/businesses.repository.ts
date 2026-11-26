import type { Knex } from '../../db/knex.js';
import type { BusinessRow } from '../../db/tables.js';

export async function findBusinessBySlug(db: Knex, slug: string): Promise<BusinessRow | undefined> {
  return db('businesses').where({ slug }).first();
}

export async function findBusinessById(db: Knex, id: string): Promise<BusinessRow | undefined> {
  return db('businesses').where({ id }).first();
}
