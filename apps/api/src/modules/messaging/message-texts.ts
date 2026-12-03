import type { CustomerLanguage } from '@appt/shared';
import type { MessageKind } from '../../db/tables.js';

/** What a message is about, as read from the booking when it's queued. */
export type MessageFacts = {
  businessName: string;
  serviceName: string;
  startsAt: Date;
  timezone: string;
  refCode: string;
  /** The customer's manage-booking link. Only a confirmation has one: only its hash is stored. */
  manageLink?: string;
};

/**
 * Every text the API sends: the outbox's kinds plus the day-before reminder,
 * which is sent from the reminders table (phase B5b). Each is a WhatsApp template.
 */
export type MessageTemplate = MessageKind | 'booking_reminder';

export type RenderedMessage = {
  /** The text as sent by SMS. */
  body: string;
  /** The values for the WhatsApp template's {{1}}, {{2}}, ... in order. */
  params: string[];
};

const LOCALES: Record<CustomerLanguage, string> = { en: 'en-PK', ur: 'ur-PK' };

/**
 * The texts, one per kind and language. Each matches the WhatsApp template of
 * the same name submitted to Meta, with the params in the same order:
 * business, service, date, time, reference (and the link for a confirmation).
 * Change a text here and the template at Meta together.
 */
const TEXTS: Record<MessageTemplate, Record<CustomerLanguage, string>> = {
  booking_confirmed: {
    en: '{1}: your booking for {2} on {3} at {4} is confirmed. Ref {5}. To change or cancel: {6}',
    ur: '{1}: {3} کو {4} بجے {2} کے لیے آپ کی بکنگ کنفرم ہو گئی ہے۔ ریفرنس {5}۔ تبدیل یا منسوخ کرنے کے لیے: {6}',
  },
  booking_cancelled: {
    en: '{1}: your booking for {2} on {3} at {4} (ref {5}) has been cancelled.',
    ur: '{1}: {3} کو {4} بجے {2} کے لیے آپ کی بکنگ (ریفرنس {5}) منسوخ کر دی گئی ہے۔',
  },
  booking_moved: {
    en: '{1}: your booking for {2} (ref {5}) has moved to {3} at {4}.',
    ur: '{1}: {2} کے لیے آپ کی بکنگ (ریفرنس {5}) اب {3} کو {4} بجے ہے۔',
  },
  booking_reminder: {
    en: '{1}: a reminder of your booking for {2} on {3} at {4}. Ref {5}. See you then!',
    ur: '{1}: یاد دہانی، {3} کو {4} بجے {2} کے لیے آپ کی بکنگ ہے۔ ریفرنس {5}۔ آپ کا انتظار رہے گا!',
  },
};

export function renderMessage(
  kind: MessageTemplate,
  language: CustomerLanguage,
  facts: MessageFacts,
): RenderedMessage {
  const locale = LOCALES[language];
  const params = [
    facts.businessName,
    facts.serviceName,
    formatDate(facts.startsAt, locale, facts.timezone),
    formatTime(facts.startsAt, locale, facts.timezone),
    facts.refCode,
  ];
  if (kind === 'booking_confirmed') {
    if (!facts.manageLink) throw new Error('A confirmation needs the manage link');
    params.push(facts.manageLink);
  }

  const body = TEXTS[kind][language].replace(
    /\{(\d)\}/g,
    (_, n: string) => params[Number(n) - 1] ?? '',
  );
  return { body, params };
}

/** "Wed, 3 Dec" in the business's time zone. */
function formatDate(instant: Date, locale: string, timeZone: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone,
  }).format(instant);
}

/** "10:30 am" in the business's time zone. */
function formatTime(instant: Date, locale: string, timeZone: string): string {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(
    instant,
  );
}
