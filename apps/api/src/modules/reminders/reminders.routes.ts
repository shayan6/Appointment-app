import type { FastifyInstance } from 'fastify';
import { reminderPreviewQuery, remindersQuery, updateReminderSettingsRequest } from '@appt/shared';
import { parseIdParam } from '../../utils/params.js';
import { requireOwnBusiness } from '../businesses/businesses.guard.js';
import {
  getReminderSettings,
  previewReminder,
  updateReminderSettings,
} from './reminder-settings.service.js';
import { listDayReminders, retryReminder } from './reminders-day.service.js';

/** Reminder settings and status. Registered inside the dashboard group (login required). */
export async function reminderRoutes(app: FastifyInstance) {
  app.get('/reminder-settings', async (request) =>
    getReminderSettings(app.features, await requireOwnBusiness(request)),
  );

  app.put('/reminder-settings', async (request) => {
    const body = updateReminderSettingsRequest.parse(request.body);
    return updateReminderSettings(app.db, app.features, await requireOwnBusiness(request), body);
  });

  app.get('/reminder-settings/preview', async (request) => {
    const query = reminderPreviewQuery.parse(request.query);
    return previewReminder(app.db, app.features, await requireOwnBusiness(request), query);
  });

  app.get('/reminders', async (request) => {
    const { date } = remindersQuery.parse(request.query);
    return listDayReminders(app.db, await requireOwnBusiness(request), date);
  });

  app.post('/reminders/:id/retry', async (request) =>
    retryReminder(
      app.db,
      app.features,
      await requireOwnBusiness(request),
      parseIdParam(request.params),
    ),
  );
}
