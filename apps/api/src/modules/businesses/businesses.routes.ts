import type { FastifyInstance } from 'fastify';
import { updateBusinessRequest } from '@appt/shared';
import { requireBusinessId } from '../auth/auth.guard.js';
import { getBusinessProfile, updateBusiness } from './businesses.service.js';

/** The logged-in owner's business. Registered inside the dashboard group (login required). */
export async function businessRoutes(app: FastifyInstance) {
  app.get('/business', async (request) => getBusinessProfile(app.db, requireBusinessId(request)));

  app.put('/business', async (request) => {
    const data = updateBusinessRequest.parse(request.body);
    return updateBusiness(app.db, app.features, requireBusinessId(request), data);
  });
}
