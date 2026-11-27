import type { Knex } from '../../db/knex.js';
import type { SessionRow, UserRow } from '../../db/tables.js';

export async function findUserByEmail(db: Knex, email: string): Promise<UserRow | undefined> {
  return db('users').where({ email }).first();
}

export async function insertSession(
  db: Knex,
  session: Pick<SessionRow, 'tokenHash' | 'userId' | 'expiresAt'>,
): Promise<void> {
  await db('sessions').insert(session);
}

/** A session that hasn't expired, with its user. */
export async function findActiveSession(
  db: Knex,
  tokenHash: string,
  now: Date,
): Promise<{ session: SessionRow; user: UserRow } | undefined> {
  const session = await db('sessions').where({ tokenHash }).andWhere('expiresAt', '>', now).first();
  if (!session) return undefined;
  const user = await db('users').where({ id: session.userId }).first();
  return user ? { session, user } : undefined;
}

export async function extendSession(
  db: Knex,
  tokenHash: string,
  times: { lastSeenAt: Date; expiresAt: Date },
): Promise<void> {
  await db('sessions').where({ tokenHash }).update(times);
}

export async function deleteSession(db: Knex, tokenHash: string): Promise<void> {
  await db('sessions').where({ tokenHash }).delete();
}

export async function deleteUserSessions(db: Knex, userId: string): Promise<void> {
  await db('sessions').where({ userId }).delete();
}

export async function deleteExpiredSessions(db: Knex, now: Date): Promise<number> {
  return db('sessions').where('expiresAt', '<=', now).delete();
}
