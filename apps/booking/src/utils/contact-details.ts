import { normalizePhone, type ConfirmRequest, type ReminderChannel } from '@appt/shared';
import type { Language } from '../i18n/languages';
import type { MessageKey } from '../i18n/messages';

/** What the customer types on step 3. Kept as typed; the API normalises the phone number. */
export interface ContactDetails {
  name: string;
  phone: string;
  reminderChannels: ReminderChannel[];
  notes: string;
}

export type ContactField = 'name' | 'phone' | 'notes';

export type ContactErrors = Partial<Record<ContactField, MessageKey>>;

export const NOTES_MAX_LENGTH = 500;

/** How each reminder channel is named to customers. */
export const CHANNEL_LABELS: Record<ReminderChannel, MessageKey> = {
  whatsapp: 'channel.whatsapp',
  sms: 'channel.sms',
  voice: 'channel.voice',
};

/** Empty details, with the first reminder channel the business offers ticked (WhatsApp when it's on). */
export function emptyContactDetails(channels: ReminderChannel[]): ContactDetails {
  return { name: '', phone: '', reminderChannels: channels.slice(0, 1), notes: '' };
}

/** The same rules the API applies, so customers see problems before sending. */
export function validateContactDetails(details: ContactDetails): ContactErrors {
  const errors: ContactErrors = {};
  if (details.name.trim() === '') errors.name = 'details.nameRequired';
  if (normalizePhone(details.phone) === null) errors.phone = 'details.phoneInvalid';
  if (details.notes.trim().length > NOTES_MAX_LENGTH) errors.notes = 'details.notesTooLong';
  return errors;
}

/**
 * What goes to the API on confirm. The language is the one the customer is
 * using, so their confirmation and later messages come in it.
 */
export function toConfirmRequest(details: ContactDetails, language: Language): ConfirmRequest {
  return {
    name: details.name,
    phone: details.phone,
    reminderChannels: details.reminderChannels,
    notes: details.notes.trim() || null,
    language,
  };
}
