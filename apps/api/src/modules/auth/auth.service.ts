import { ALL_FEATURE_KEYS, ErrorCodes, type MeResponse } from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { UserRole } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import { hashPassword, verifyPassword } from '../../utils/passwords.js';
import { generateToken, hashToken } from '../../utils/tokens.js';
import { findBusinessById } from '../businesses/businesses.repository.js';
import type { FeatureService } from '../features/features.service.js';
import { getEffectiveFeatures } from '../reminders/reminder-channels.js';
import {
  deleteSession,
  extendSession,
  findActiveSession,
  findUserByEmail,
  insertSession,
} from './auth.repository.js';

/** A session lasts this long after the owner last used the dashboard. */
export const SESSION_DAYS = 14;
/** Each request extends the session, but writes to the database at most this often. */
const EXTEND_EVERY_MS = 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** Who is logged in, as the dashboard routes see it. */
export type AuthContext = {
  userId: string;
  /** null for a platform admin */
  businessId: string | null;
  role: UserRole;
};

/** Checks the password and starts a session. Returns the secret token for the cookie. */
export async function login(
  db: Knex,
  input: { email: string; password: string; now?: Date },
): Promise<{ token: string; expiresAt: Date; auth: AuthContext }> {
  const now = input.now ?? new Date();
  const user = await findUserByEmail(db, input.email);
  // Check a password even for an unknown email, so the response time doesn't
  // reveal which emails have accounts.
  const isValid = await verifyPassword(input.password, user?.passwordHash ?? (await dummyHash()));
  if (!user || !isValid) {
    throw new AppError(401, ErrorCodes.INVALID_CREDENTIALS, 'Wrong email or password');
  }

  const token = generateToken();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * DAY_MS);
  await insertSession(db, { tokenHash: hashToken(token), userId: user.id, expiresAt });
  return { token, expiresAt, auth: toAuthContext(user) };
}

/**
 * The logged-in user for a session token, or null if it's unknown or expired.
 * Extends the session (sliding expiry); `extendedUntil` tells the caller to refresh the cookie.
 */
export async function authenticate(
  db: Knex,
  token: string,
  now: Date = new Date(),
): Promise<{ auth: AuthContext; extendedUntil: Date | null } | null> {
  const tokenHash = hashToken(token);
  const found = await findActiveSession(db, tokenHash, now);
  if (!found) return null;

  let extendedUntil: Date | null = null;
  if (now.getTime() - found.session.lastSeenAt.getTime() >= EXTEND_EVERY_MS) {
    extendedUntil = new Date(now.getTime() + SESSION_DAYS * DAY_MS);
    await extendSession(db, tokenHash, { lastSeenAt: now, expiresAt: extendedUntil });
  }
  return { auth: toAuthContext(found.user), extendedUntil };
}

export async function logout(db: Knex, token: string): Promise<void> {
  await deleteSession(db, hashToken(token));
}

/** The user, their business and its enabled features, for the dashboard. */
export async function getMe(
  db: Knex,
  features: FeatureService,
  auth: AuthContext,
): Promise<MeResponse> {
  const user = await db('users').where({ id: auth.userId }).first();
  if (!user) throw new AppError(401, ErrorCodes.UNAUTHORIZED, 'Please log in');
  const business = auth.businessId ? await findBusinessById(db, auth.businessId) : undefined;
  // Reminder channels the owner switched off count as off, as on the booking page.
  const enabled = business ? await getEffectiveFeatures(features, business) : new Set();

  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    business: business
      ? { id: business.id, slug: business.slug, name: business.name, timezone: business.timezone }
      : null,
    features: ALL_FEATURE_KEYS.filter((key) => enabled.has(key)),
  };
}

function toAuthContext(user: { id: string; businessId: string | null; role: UserRole }) {
  return { userId: user.id, businessId: user.businessId, role: user.role };
}

let dummyHashPromise: Promise<string> | null = null;

function dummyHash(): Promise<string> {
  dummyHashPromise ??= hashPassword('not-a-real-password');
  return dummyHashPromise;
}
