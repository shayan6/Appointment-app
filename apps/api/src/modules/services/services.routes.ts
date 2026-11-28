import type { FastifyInstance } from 'fastify';
import { serviceInput } from '@appt/shared';
import { parseIdParam } from '../../utils/params.js';
import { requireBusinessId } from '../auth/auth.guard.js';
import { createService, deleteService, listServices, updateService } from './services.service.js';

/** The owner's services. Registered inside the dashboard group (login required). */
export async function serviceRoutes(app: FastifyInstance) {
  app.get('/services', async (request) => listServices(app.db, requireBusinessId(request)));

  app.post('/services', async (request, reply) => {
    const data = serviceInput.parse(request.body);
    const service = await createService(app.db, requireBusinessId(request), data);
    return reply.status(201).send(service);
  });

  app.put('/services/:id', async (request) => {
    const data = serviceInput.parse(request.body);
    return updateService(app.db, requireBusinessId(request), parseIdParam(request.params), data);
  });

  app.delete('/services/:id', async (request) =>
    deleteService(app.db, requireBusinessId(request), parseIdParam(request.params)),
  );
}
