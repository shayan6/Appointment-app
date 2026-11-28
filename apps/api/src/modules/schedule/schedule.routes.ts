import type { FastifyInstance } from 'fastify';
import { openingHoursRequest, timeOffInput } from '@appt/shared';
import { requireBusinessId } from '../auth/auth.guard.js';
import { requireOwnBusiness } from '../businesses/businesses.guard.js';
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
  app.get('/opening-hours', async (request) =>
    getOpeningHours(app.db, await requireOwnBusiness(request)),
  );

  app.put('/opening-hours', async (request) => {
    const week = openingHoursRequest.parse(request.body);
    return setOpeningHours(app.db, await requireOwnBusiness(request), week);
  });

  app.get('/time-off', async (request) => listTimeOff(app.db, await requireOwnBusiness(request)));

  app.post('/time-off', async (request, reply) => {
    const input = timeOffInput.parse(request.body);
    const result = await addTimeOff(app.db, await requireOwnBusiness(request), input);
    return reply.status(201).send(result);
  });

  app.delete('/time-off/:id', async (request, reply) => {
    await deleteTimeOff(app.db, requireBusinessId(request), parseIdParam(request.params));
    return reply.status(204).send();
  });
}
