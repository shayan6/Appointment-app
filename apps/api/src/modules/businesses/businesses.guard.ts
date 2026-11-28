import type { FastifyRequest } from 'fastify';
import { ErrorCodes } from '@appt/shared';
import type { BusinessRow } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import { requireBusinessId } from '../auth/auth.guard.js';
import { findBusinessById } from './businesses.repository.js';

/** The logged-in owner's business, for routes that need its time zone or other details. */
export async function requireOwnBusiness(request: FastifyRequest): Promise<BusinessRow> {
  const business = await findBusinessById(request.server.db, requireBusinessId(request));
  if (!business) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');
  return business;
}
