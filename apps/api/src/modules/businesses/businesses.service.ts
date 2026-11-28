import { z } from 'zod';
import {
  ErrorCodes,
  FeatureKeys,
  businessSlug,
  email,
  isTimeZone,
  type BusinessProfile,
  type updateBusinessRequest,
} from '@appt/shared';
import { isPgError, PG_UNIQUE_VIOLATION, type Knex } from '../../db/knex.js';
import type { BusinessRow } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import { generateTemporaryPassword, hashPassword } from '../../utils/passwords.js';
import { deleteUserSessions, findUserByEmail } from '../auth/auth.repository.js';
import type { FeatureService } from '../features/features.service.js';
import { findBusinessById } from './businesses.repository.js';

export const DEFAULT_TIMEZONE = 'Asia/Karachi';

const newBusinessInput = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().toLowerCase().pipe(businessSlug),
  ownerEmail: email,
  ownerName: z.string().trim().min(1).max(100),
  timezone: z
    .string()
    .default(DEFAULT_TIMEZONE)
    .refine(isTimeZone, { message: 'Unknown time zone, e.g. Asia/Karachi' }),
});

export type NewBusinessInput = z.input<typeof newBusinessInput>;

/**
 * Onboards a client: their business and its owner's account, with a temporary
 * password to give them. Every feature starts on (switch any off with the features CLI).
 */
export async function createBusinessWithOwner(
  db: Knex,
  input: NewBusinessInput,
): Promise<{ businessId: string; slug: string; ownerEmail: string; temporaryPassword: string }> {
  const data = newBusinessInput.parse(input);
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  try {
    const businessId = await db.transaction(async (trx) => {
      const [business] = await trx('businesses')
        .insert({ name: data.name, slug: data.slug, timezone: data.timezone })
        .returning('id');
      if (!business) throw new Error('Could not create the business');
      await trx('users').insert({
        businessId: business.id,
        email: data.ownerEmail,
        name: data.ownerName,
        passwordHash,
        role: 'owner',
      });
      return business.id;
    });
    return { businessId, slug: data.slug, ownerEmail: data.ownerEmail, temporaryPassword };
  } catch (err) {
    if (isPgError(err, PG_UNIQUE_VIOLATION)) {
      const constraint = (err as { constraint?: string }).constraint ?? '';
      throw new AppError(
        409,
        ErrorCodes.CONFLICT,
        constraint.includes('email')
          ? `An account with the email ${data.ownerEmail} already exists`
          : `A business with the slug "${data.slug}" already exists`,
      );
    }
    throw err;
  }
}

/** Gives a user a new temporary password and logs them out everywhere. */
export async function resetPassword(
  db: Knex,
  input: { email: string },
): Promise<{ temporaryPassword: string }> {
  const userEmail = email.parse(input.email);
  const user = await findUserByEmail(db, userEmail);
  if (!user)
    throw new AppError(404, ErrorCodes.NOT_FOUND, `No account with the email ${userEmail}`);

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  await db.transaction(async (trx) => {
    await trx('users').where({ id: user.id }).update({ passwordHash, updatedAt: new Date() });
    await deleteUserSessions(trx, user.id);
  });
  return { temporaryPassword };
}

/** The business as the owner sees and edits it. */
export async function getBusinessProfile(db: Knex, businessId: string): Promise<BusinessProfile> {
  const business = await findBusinessById(db, businessId);
  if (!business) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');
  return toProfile(business);
}

/**
 * Saves the business's details. A new slug changes the booking link, so it must be free.
 * A logo needs the custom branding feature.
 */
export async function updateBusiness(
  db: Knex,
  features: FeatureService,
  businessId: string,
  data: z.infer<typeof updateBusinessRequest>,
): Promise<BusinessProfile> {
  const current = await findBusinessById(db, businessId);
  if (!current) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');

  const changesLogo = data.logoUrl !== undefined && data.logoUrl !== current.logoUrl;
  if (changesLogo) {
    await features.assertFeatureEnabled(businessId, FeatureKeys.customBranding);
  }

  try {
    const [updated] = await db('businesses')
      .where({ id: businessId })
      .update({
        name: data.name,
        slug: data.slug,
        timezone: data.timezone,
        address: data.address,
        phone: data.phone,
        ...(data.logoUrl !== undefined ? { logoUrl: data.logoUrl } : {}),
        updatedAt: new Date(),
      })
      .returning('*');
    if (!updated) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');
    return toProfile(updated);
  } catch (err) {
    if (isPgError(err, PG_UNIQUE_VIOLATION)) {
      throw new AppError(
        409,
        ErrorCodes.CONFLICT,
        `The link name "${data.slug}" is already used by another business`,
      );
    }
    throw err;
  }
}

function toProfile(business: BusinessRow): BusinessProfile {
  return {
    id: business.id,
    slug: business.slug,
    name: business.name,
    timezone: business.timezone,
    address: business.address,
    phone: business.phone,
    logoUrl: business.logoUrl,
  };
}
