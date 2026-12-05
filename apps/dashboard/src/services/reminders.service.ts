import {
  dayReminder,
  reminderPreview,
  reminderSettings,
  remindersResponse,
  type CustomerLanguage,
  type DayReminder,
  type ReminderChannel,
  type ReminderPreview,
  type ReminderSettings,
  type RemindersResponse,
  type UpdateReminderSettingsRequest,
} from '@appt/shared';
import { apiRequest } from './api-client';

export function getReminderSettings(signal?: AbortSignal): Promise<ReminderSettings> {
  return apiRequest('/reminder-settings', {
    parse: (data) => reminderSettings.parse(data),
    signal,
  });
}

export function updateReminderSettings(
  settings: UpdateReminderSettingsRequest,
): Promise<ReminderSettings> {
  return apiRequest('/reminder-settings', {
    method: 'PUT',
    body: settings,
    parse: (data) => reminderSettings.parse(data),
  });
}

export function getReminderPreview(
  channel: ReminderChannel,
  language: CustomerLanguage,
  signal?: AbortSignal,
): Promise<ReminderPreview> {
  const query = new URLSearchParams({ channel, language });
  return apiRequest(`/reminder-settings/preview?${query}`, {
    parse: (data) => reminderPreview.parse(data),
    signal,
  });
}

/** The reminders for one day's appointments; tomorrow's unless a date is given. */
export function getDayReminders(date?: string, signal?: AbortSignal): Promise<RemindersResponse> {
  const query = date ? `?${new URLSearchParams({ date })}` : '';
  return apiRequest(`/reminders${query}`, {
    parse: (data) => remindersResponse.parse(data),
    signal,
  });
}

export function retryReminder(reminderId: string): Promise<DayReminder> {
  return apiRequest(`/reminders/${encodeURIComponent(reminderId)}/retry`, {
    method: 'POST',
    parse: (data) => dayReminder.parse(data),
  });
}
