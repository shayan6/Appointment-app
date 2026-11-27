import type { Language } from './languages';

/**
 * All user-facing text in the booking app. `{name}` placeholders are filled in by `t()`.
 * Service names and descriptions come from the business and are shown as entered.
 * The Urdu texts should be reviewed by a native speaker before launch.
 */
const en = {
  'app.title': 'Book an appointment',
  'common.loading': 'Loading…',
  'common.retry': 'Try again',
  'common.back': 'Back',
  'common.continue': 'Continue',
  'language.label': 'Language',

  'steps.progress': 'Step {current} of {total}',
  'steps.service': 'Select a service',
  'steps.dateTime': 'Date and time',
  'steps.details': 'Contact details',
  'steps.confirm': 'Confirm',
  'steps.done': 'Booking confirmed',

  'service.hint': 'Choose the service you want to book.',
  'service.minutes': '{count} min',
  'service.hours': '{count} h',
  'service.hoursMinutes': '{hours} h {minutes} min',
  'service.free': 'Free',
  'service.none': 'This business has no services to book online yet.',

  'dateTime.hint': 'Choose a day, then a time.',
  'dateTime.days': 'Days',
  'dateTime.today': 'Today',
  'dateTime.tomorrow': 'Tomorrow',
  'dateTime.closed': 'Closed',
  'dateTime.noneLeft': 'No times left',
  'dateTime.freeCount': '{count} free',
  'dateTime.morning': 'Morning',
  'dateTime.afternoon': 'Afternoon',
  'dateTime.evening': 'Evening',
  'dateTime.taken': 'taken',
  'dateTime.noTimes': 'No times available on this day. Please choose another day.',
  'dateTime.noDays': 'No times are available in the next 7 days. Please contact the business.',
  'dateTime.justTaken':
    'Sorry, that time was just booked by someone else. Please choose another time.',
  'dateTime.loadError': "We couldn't load the available times.",
  'dateTime.timezoneNote': 'Times are shown in the business’s local time ({timezone}).',

  'details.comingSoon': 'Entering your contact details comes next.',
  'summary.when': '{date}, {time}',

  'notFound.title': 'Booking page not found',
  'notFound.body': 'Check the link you were sent, or contact the business directly.',
  'error.title': 'Something went wrong',
  'error.body': "We couldn't load this page. Check your connection and try again.",

  'home.title': 'Appointment booking',
  'home.body': 'Open the booking link the business shared with you.',
} as const;

export type MessageKey = keyof typeof en;

const ur: Record<MessageKey, string> = {
  'app.title': 'اپائنٹمنٹ بک کریں',
  'common.loading': 'لوڈ ہو رہا ہے…',
  'common.retry': 'دوبارہ کوشش کریں',
  'common.back': 'واپس',
  'common.continue': 'آگے بڑھیں',
  'language.label': 'زبان',

  'steps.progress': 'مرحلہ {current} از {total}',
  'steps.service': 'سروس منتخب کریں',
  'steps.dateTime': 'تاریخ اور وقت',
  'steps.details': 'رابطے کی تفصیلات',
  'steps.confirm': 'تصدیق',
  'steps.done': 'بکنگ کی تصدیق ہو گئی',

  'service.hint': 'وہ سروس منتخب کریں جو آپ بک کرنا چاہتے ہیں۔',
  'service.minutes': '{count} منٹ',
  'service.hours': '{count} گھنٹہ',
  'service.hoursMinutes': '{hours} گھنٹہ {minutes} منٹ',
  'service.free': 'مفت',
  'service.none': 'اس کاروبار کی ابھی کوئی سروس آن لائن بکنگ کے لیے دستیاب نہیں۔',

  'dateTime.hint': 'پہلے دن منتخب کریں، پھر وقت۔',
  'dateTime.days': 'دن',
  'dateTime.today': 'آج',
  'dateTime.tomorrow': 'کل',
  'dateTime.closed': 'بند',
  'dateTime.noneLeft': 'کوئی وقت باقی نہیں',
  'dateTime.freeCount': '{count} خالی',
  'dateTime.morning': 'صبح',
  'dateTime.afternoon': 'دوپہر',
  'dateTime.evening': 'شام',
  'dateTime.taken': 'بک ہو چکا',
  'dateTime.noTimes': 'اس دن کوئی وقت دستیاب نہیں۔ براہِ کرم کوئی اور دن منتخب کریں۔',
  'dateTime.noDays': 'اگلے 7 دنوں میں کوئی وقت دستیاب نہیں۔ براہِ کرم کاروبار سے رابطہ کریں۔',
  'dateTime.justTaken':
    'معذرت، یہ وقت ابھی کسی اور نے بک کر لیا ہے۔ براہِ کرم کوئی اور وقت منتخب کریں۔',
  'dateTime.loadError': 'دستیاب اوقات لوڈ نہیں ہو سکے۔',
  'dateTime.timezoneNote': 'اوقات کاروبار کے مقامی وقت کے مطابق ہیں ({timezone})۔',

  'details.comingSoon': 'اگلے مرحلے میں آپ اپنی رابطے کی تفصیلات درج کریں گے۔',
  'summary.when': '{date}، {time}',

  'notFound.title': 'بکنگ کا صفحہ نہیں ملا',
  'notFound.body': 'آپ کو بھیجا گیا لنک چیک کریں، یا براہِ راست کاروبار سے رابطہ کریں۔',
  'error.title': 'کچھ غلط ہو گیا',
  'error.body': 'یہ صفحہ لوڈ نہیں ہو سکا۔ اپنا انٹرنیٹ کنکشن چیک کریں اور دوبارہ کوشش کریں۔',

  'home.title': 'اپائنٹمنٹ بکنگ',
  'home.body': 'کاروبار کی طرف سے بھیجا گیا بکنگ لنک کھولیں۔',
};

export const MESSAGES: Record<Language, Record<MessageKey, string>> = { en, ur };

export type MessageParams = Record<string, string | number>;

/** The text for a key in a language, with `{placeholders}` filled in. */
export function translate(language: Language, key: MessageKey, params?: MessageParams): string {
  const text = MESSAGES[language][key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
