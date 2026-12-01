import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  appointmentsQuery,
  manualBookingRequest,
  ownerSlotsQuery,
  rescheduleRequest,
  statusChangeRequest,
} from '@appt/shared';
import { parseIdParam } from '../../utils/params.js';
import { requireAuthContext } from '../auth/auth.guard.js';
import { requireOwnBusiness } from '../businesses/businesses.guard.js';
import type { ChangedBy } from '../bookings/bookings.service.js';
import {
  bookManually,
  changeStatus,
  getAppointment,
  getOwnerSlots,
  listAppointments,
  reschedule,
} from './appointments.service.js';

/** The day's appointments and what the owner does with them. Registered inside the dashboard group. */
export async function appointmentRoutes(app: FastifyInstance) {
  app.get('/appointments', async (request) => {
    const { date } = appointmentsQuery.parse(request.query);
    return listAppointments(app.db, await requireOwnBusiness(request), date);
  });

  app.get('/appointments/:id', async (request) =>
    getAppointment(app.db, await requireOwnBusiness(request), parseIdParam(request.params)),
  );

  app.patch('/appointments/:id', async (request) => {
    const appointmentId = parseIdParam(request.params);
    const body = statusChangeRequest.parse(request.body);
    return changeStatus(app.db, app.messaging, await requireOwnBusiness(request), {
      appointmentId,
      status: body.status,
      reason: body.status === 'cancelled' ? body.reason : null,
      changedBy: owner(request),
    });
  });

  app.post('/appointments/:id/reschedule', async (request) => {
    const appointmentId = parseIdParam(request.params);
    const { startsAt } = rescheduleRequest.parse(request.body);
    return reschedule(app.db, app.messaging, await requireOwnBusiness(request), {
      appointmentId,
      startsAt,
      changedBy: owner(request),
    });
  });

  app.post('/appointments', async (request, reply) => {
    const body = manualBookingRequest.parse(request.body);
    const appointment = await bookManually(
      app.db,
      app.features,
      app.messaging,
      await requireOwnBusiness(request),
      {
        ...body,
        changedBy: owner(request),
      },
    );
    return reply.status(201).send(appointment);
  });

  app.get('/slots', async (request) => {
    const query = ownerSlotsQuery.parse(request.query);
    return getOwnerSlots(app.db, await requireOwnBusiness(request), query);
  });
}

function owner(request: FastifyRequest): ChangedBy {
  return { actor: 'owner', userId: requireAuthContext(request).userId };
}
