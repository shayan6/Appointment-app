import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ErrorCodes, openingHoursRequest, timeOffInput } from '@appt/shared';
import { AppError } from '../../utils/errors.js';
import { requireBusinessId } from '../auth/auth.guard.js';
import { findBusinessById } from '../businesses/businesses.repository.js';
import { parseIdParam } from '../../utils/params.js';
import {
  addTimeOff,
  deleteTimeOff,
  getOpeningHours,
  listTimeOff,
  setOpeningHours,
} from './schedule.service.js';

/** Opening hours and days off. Registered inside the dashboard group (login required). */
export async function scheduleRoutes(app: FastifyInstance) {
  app.get('/opening-hours', async (request) => getOpeningHours(app.db, await ownBusiness(request)));

  app.put('/opening-hours', async (request) => {
    const week = openingHoursRequest.parse(request.body);
    return setOpeningHours(app.db, await ownBusiness(request), week);
  });

  app.get('/time-off', async (request) => listTimeOff(app.db, await ownBusiness(request)));

  app.post('/time-off', async (request, reply) => {
    const input = timeOffInput.parse(request.body);
    const result = await addTimeOff(app.db, await ownBusiness(request), input);
    return reply.status(201).send(result);
  });

  app.delete('/time-off/:id', async (request, reply) => {
    await deleteTimeOff(app.db, requireBusinessId(request), parseIdParam(request.params));
    return reply.status(204).send();
  });
}

async function ownBusiness(request: FastifyRequest) {
  const business = await findBusinessById(request.server.db, requireBusinessId(request));
  if (!business) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');
  return business;
}
