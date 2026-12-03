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

  'dateTime.reserving': 'Reserving…',
  'dateTime.expired':
    'We held your time for 10 minutes and the time ran out. Press Continue to reserve it again, or choose another time.',
  'dateTime.holdFailed': "We couldn't reserve that time. Check your connection and try again.",

  'hold.timer': 'Time reserved for you: {time}',

  'details.hint': 'The business uses these only to contact you about this booking.',
  'details.name': 'Your name',
  'details.phone': 'Mobile number',
  'details.phoneHint': 'For example {example}',
  'details.reminders': 'Remind me the day before by',
  'details.remindersHint': 'Choose any, or none.',
  'details.notes': 'Note for the business (optional)',
  'details.notesHint': 'Anything they should know before your visit.',
  'details.nameRequired': 'Please enter your name.',
  'details.phoneInvalid': 'Please enter a valid mobile number, like {example}.',
  'details.notesTooLong': 'Please keep the note under 500 characters.',

  'channel.whatsapp': 'WhatsApp',
  'channel.sms': 'SMS',
  'channel.voice': 'Voice call in Urdu',

  'confirm.hint': 'Check your booking, then confirm.',
  'confirm.customer': 'Booked for',
  'confirm.reminders': 'Reminder',
  'confirm.noReminders': 'No reminder',
  'confirm.notes': 'Note',
  'confirm.payTitle': 'Pay at the business',
  'confirm.payBody': 'Nothing to pay now. You pay at your appointment.',
  'confirm.submit': 'Confirm booking',
  'confirm.submitting': 'Confirming…',
  'confirm.failed': "We couldn't confirm your booking. Check your connection and try again.",
  'confirm.rateLimited': 'Too many attempts. Please wait a few minutes and try again.',
  'confirm.channelUnavailable':
    'One of your reminder choices is no longer offered. Go back and change your reminder.',

  'done.hint': 'See you at {business}.',
  'done.reference': 'Your reference',
  'done.referenceHint': 'Quote this if you contact the business.',
  'done.reminders': 'We’ll remind you on {date} at {time} by {channels} on {phone}.',
  'done.remindersTooSoon':
    'Your appointment is soon, so there won’t be a reminder. Please note the time.',
  'done.noReminders': 'You won’t get a reminder, so please note the time.',
  'done.addToCalendar': 'Add to calendar',
  'done.bookAnother': 'Book another appointment',
  'done.calendarReference': 'Reference: {reference}',
  'done.manageTitle': 'Change or cancel',
  'done.manageBody':
    'Keep this link. You can use it to change or cancel your booking until {hours} hours before.',
  'done.copyLink': 'Copy link',
  'done.copied': 'Link copied',
  'done.calendarManage': 'Change or cancel: {link}',

  'myBooking.title': 'Your booking',
  'myBooking.reference': 'Reference',
  'myBooking.address': 'Address',
  'myBooking.status.confirmed': 'Booked',
  'myBooking.status.completed': 'Completed',
  'myBooking.status.no_show': 'Missed',
  'myBooking.status.cancelled': 'Cancelled',
  'myBooking.changeUntil': 'You can change or cancel online until {when}.',
  'myBooking.tooLate':
    'It’s less than {hours} hours to your appointment, so it can’t be changed online. Please call the business.',
  'myBooking.past': 'This appointment has passed.',
  'myBooking.call': 'Call {phone}',
  'myBooking.change': 'Change time',
  'myBooking.cancel': 'Cancel booking',
  'myBooking.cancelTitle': 'Cancel this booking?',
  'myBooking.cancelBody': 'Your time will be given to someone else. This can’t be undone.',
  'myBooking.cancelConfirm': 'Yes, cancel it',
  'myBooking.cancelling': 'Cancelling…',
  'myBooking.keep': 'Keep my booking',
  'myBooking.cancelled': 'Your booking is cancelled.',
  'myBooking.cancelledBody': 'This booking was cancelled.',
  'myBooking.bookAgain': 'Book another time',
  'myBooking.moveTitle': 'Choose a new time',
  'myBooking.moveHint':
    'You’re booked for {when}. That time stays yours until you confirm a new one.',
  'myBooking.moveTo': 'Move to {time}',
  'myBooking.moving': 'Moving…',
  'myBooking.moved': 'Done. Your booking is now on {when}.',
  'myBooking.failed': "We couldn't save the change. Check your connection and try again.",
  'myBooking.notFoundTitle': 'Booking not found',
  'myBooking.notFoundBody':
    'This link isn’t valid. Check the message you were sent, or contact the business.',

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

  'dateTime.reserving': 'وقت محفوظ کیا جا رہا ہے…',
  'dateTime.expired':
    'ہم نے آپ کا وقت 10 منٹ کے لیے محفوظ رکھا تھا اور یہ مدت ختم ہو گئی۔ دوبارہ محفوظ کرنے کے لیے "آگے بڑھیں" دبائیں، یا کوئی اور وقت منتخب کریں۔',
  'dateTime.holdFailed':
    'یہ وقت محفوظ نہیں ہو سکا۔ اپنا انٹرنیٹ کنکشن چیک کریں اور دوبارہ کوشش کریں۔',

  'hold.timer': 'آپ کے لیے وقت محفوظ ہے: {time}',

  'details.hint': 'کاروبار یہ تفصیلات صرف اس بکنگ کے سلسلے میں آپ سے رابطے کے لیے استعمال کرے گا۔',
  'details.name': 'آپ کا نام',
  'details.phone': 'موبائل نمبر',
  'details.phoneHint': 'مثال کے طور پر {example}',
  'details.reminders': 'ایک دن پہلے یاد دہانی بذریعہ',
  'details.remindersHint': 'جو چاہیں منتخب کریں، یا کوئی بھی نہیں۔',
  'details.notes': 'کاروبار کے لیے نوٹ (اختیاری)',
  'details.notesHint': 'کوئی بات جو انہیں آپ کی آمد سے پہلے معلوم ہونی چاہیے۔',
  'details.nameRequired': 'براہِ کرم اپنا نام درج کریں۔',
  'details.phoneInvalid': 'براہِ کرم درست موبائل نمبر درج کریں، جیسے {example}۔',
  'details.notesTooLong': 'براہِ کرم نوٹ 500 حروف سے کم رکھیں۔',

  'channel.whatsapp': 'واٹس ایپ',
  'channel.sms': 'ایس ایم ایس',
  'channel.voice': 'اردو میں وائس کال',

  'confirm.hint': 'اپنی بکنگ چیک کریں، پھر تصدیق کریں۔',
  'confirm.customer': 'بکنگ برائے',
  'confirm.reminders': 'یاد دہانی',
  'confirm.noReminders': 'کوئی یاد دہانی نہیں',
  'confirm.notes': 'نوٹ',
  'confirm.payTitle': 'ادائیگی کاروبار پر',
  'confirm.payBody': 'ابھی کچھ ادا نہیں کرنا۔ آپ اپنی اپائنٹمنٹ پر ادائیگی کریں گے۔',
  'confirm.submit': 'بکنگ کی تصدیق کریں',
  'confirm.submitting': 'تصدیق ہو رہی ہے…',
  'confirm.failed':
    'آپ کی بکنگ کی تصدیق نہیں ہو سکی۔ اپنا انٹرنیٹ کنکشن چیک کریں اور دوبارہ کوشش کریں۔',
  'confirm.rateLimited': 'بہت زیادہ کوششیں۔ براہِ کرم چند منٹ انتظار کریں اور دوبارہ کوشش کریں۔',
  'confirm.channelUnavailable':
    'آپ کی منتخب کردہ یاد دہانی اب دستیاب نہیں۔ واپس جا کر یاد دہانی تبدیل کریں۔',

  'done.hint': '{business} میں آپ کا انتظار رہے گا۔',
  'done.reference': 'آپ کا ریفرنس',
  'done.referenceHint': 'کاروبار سے رابطہ کرتے وقت یہ ریفرنس بتائیں۔',
  'done.reminders': 'ہم {date} کو {time} بجے {phone} پر {channels} کے ذریعے یاد دہانی کرائیں گے۔',
  'done.remindersTooSoon':
    'آپ کی اپائنٹمنٹ قریب ہے، اس لیے یاد دہانی نہیں بھیجی جائے گی۔ براہِ کرم وقت نوٹ کر لیں۔',
  'done.noReminders': 'آپ کو یاد دہانی نہیں ملے گی، اس لیے براہِ کرم وقت نوٹ کر لیں۔',
  'done.addToCalendar': 'کیلنڈر میں شامل کریں',
  'done.bookAnother': 'ایک اور اپائنٹمنٹ بک کریں',
  'done.calendarReference': 'ریفرنس: {reference}',
  'done.manageTitle': 'تبدیلی یا منسوخی',
  'done.manageBody':
    'یہ لنک محفوظ رکھیں۔ اس سے آپ اپائنٹمنٹ سے {hours} گھنٹے پہلے تک اپنی بکنگ تبدیل یا منسوخ کر سکتے ہیں۔',
  'done.copyLink': 'لنک کاپی کریں',
  'done.copied': 'لنک کاپی ہو گیا',
  'done.calendarManage': 'تبدیلی یا منسوخی: {link}',

  'myBooking.title': 'آپ کی بکنگ',
  'myBooking.reference': 'ریفرنس',
  'myBooking.address': 'پتہ',
  'myBooking.status.confirmed': 'بک شدہ',
  'myBooking.status.completed': 'مکمل',
  'myBooking.status.no_show': 'غیر حاضر',
  'myBooking.status.cancelled': 'منسوخ',
  'myBooking.changeUntil': 'آپ {when} تک آن لائن وقت تبدیل یا بکنگ منسوخ کر سکتے ہیں۔',
  'myBooking.tooLate':
    'آپ کی اپائنٹمنٹ میں {hours} گھنٹے سے کم وقت رہ گیا ہے، اس لیے اب اسے آن لائن تبدیل نہیں کیا جا سکتا۔ براہِ کرم کاروبار کو کال کریں۔',
  'myBooking.past': 'یہ اپائنٹمنٹ گزر چکی ہے۔',
  'myBooking.call': '{phone} پر کال کریں',
  'myBooking.change': 'وقت تبدیل کریں',
  'myBooking.cancel': 'بکنگ منسوخ کریں',
  'myBooking.cancelTitle': 'کیا یہ بکنگ منسوخ کرنی ہے؟',
  'myBooking.cancelBody': 'آپ کا وقت کسی اور کو دے دیا جائے گا۔ یہ عمل واپس نہیں ہو سکتا۔',
  'myBooking.cancelConfirm': 'جی ہاں، منسوخ کریں',
  'myBooking.cancelling': 'منسوخ ہو رہی ہے…',
  'myBooking.keep': 'بکنگ برقرار رکھیں',
  'myBooking.cancelled': 'آپ کی بکنگ منسوخ ہو گئی ہے۔',
  'myBooking.cancelledBody': 'یہ بکنگ منسوخ کر دی گئی تھی۔',
  'myBooking.bookAgain': 'نیا وقت بک کریں',
  'myBooking.moveTitle': 'نیا وقت منتخب کریں',
  'myBooking.moveHint':
    'آپ کی بکنگ {when} کو ہے۔ جب تک آپ نئے وقت کی تصدیق نہ کریں، یہ وقت آپ کا ہی رہے گا۔',
  'myBooking.moveTo': '{time} پر منتقل کریں',
  'myBooking.moving': 'منتقل ہو رہی ہے…',
  'myBooking.moved': 'ہو گیا۔ اب آپ کی بکنگ {when} کو ہے۔',
  'myBooking.failed': 'تبدیلی محفوظ نہیں ہو سکی۔ اپنا انٹرنیٹ کنکشن چیک کریں اور دوبارہ کوشش کریں۔',
  'myBooking.notFoundTitle': 'بکنگ نہیں ملی',
  'myBooking.notFoundBody':
    'یہ لنک درست نہیں۔ آپ کو بھیجا گیا پیغام چیک کریں، یا کاروبار سے رابطہ کریں۔',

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
