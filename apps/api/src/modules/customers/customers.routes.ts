import type { FastifyInstance } from 'fastify';
import { customersQuery } from '@appt/shared';
import { parseIdParam } from '../../utils/params.js';
import { requireBusinessId } from '../auth/auth.guard.js';
import { requireOwnBusiness } from '../businesses/businesses.guard.js';
import { getCustomer, searchCustomers } from './customers.service.js';

/** The business's customers. Registered inside the dashboard group (login required). */
export async function customerRoutes(app: FastifyInstance) {
  app.get('/customers', async (request) => {
    const { search } = customersQuery.parse(request.query);
    return searchCustomers(app.db, requireBusinessId(request), search);
  });

  app.get('/customers/:id', async (request) =>
    getCustomer(app.db, await requireOwnBusiness(request), parseIdParam(request.params)),
  );
}
