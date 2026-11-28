import { z } from 'zod';
import { ErrorCodes } from '@appt/shared';
import { AppError } from './errors.js';

const idParams = z.object({ id: z.string().uuid() });

/** The :id of a route. An id that isn't a UUID can't exist, so it's a 404 like any unknown id. */
export function parseIdParam(params: unknown): string {
  const result = idParams.safeParse(params);
  if (!result.success) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Not found');
  return result.data.id;
}
