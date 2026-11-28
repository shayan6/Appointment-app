import { useState, type FormEvent } from 'react';
import { REMINDER_CHANNELS, type PublicService, type ReminderChannel } from '@appt/shared';
import { useI18n } from '../../../i18n/useI18n';
import { BOOKING_STEPS, STEP_TITLES, stepNumber } from '../../../utils/booking-steps';
import {
  CHANNEL_LABELS,
  NOTES_MAX_LENGTH,
  validateContactDetails,
  type ContactDetails,
  type ContactField,
} from '../../../utils/contact-details';
import { isolate } from '../../../utils/format';
import { UiTextField } from '../../ui/text-field/UiTextField';
import type { ChosenSlot } from '../date-time-step/BookingDateTimeStep';
import { BookingStepHeader } from '../step-header/BookingStepHeader';
import { BookingSummary } from '../summary/BookingSummary';

/** Shown as an example; isolated so its two parts stay in order on the Urdu page. */
const PHONE_EXAMPLE = isolate('0300 1234567');

/** The footer's Continue button submits this form. */
export const DETAILS_FORM_ID = 'contact-details';

const FIELD_ORDER: ContactField[] = ['name', 'phone', 'notes'];

export interface BookingDetailsStepProps {
  service: PublicService;
  chosen: ChosenSlot;
  timeZone: string;
  /** Reminder channels the business offers. None: the reminder choice isn't shown. */
  channels: ReminderChannel[];
  details: ContactDetails;
  onChange: (details: ContactDetails) => void;
  /** Called with valid details */
  onSubmit: () => void;
  onBack: () => void;
}

/** Step 3 of 5: name, mobile number, how to be reminded, and an optional note. */
export function BookingDetailsStep({
  service,
  chosen,
  timeZone,
  channels,
  details,
  onChange,
  onSubmit,
  onBack,
}: BookingDetailsStepProps) {
  const { t } = useI18n();
  const errors = validateContactDetails(details);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const firstInvalid = FIELD_ORDER.find((field) => errors[field]);
    if (firstInvalid) {
      setShowErrors(true);
      document.getElementById(`details-${firstInvalid}`)?.focus();
      return;
    }
    onSubmit();
  }

  function toggleChannel(channel: ReminderChannel) {
    const selected = details.reminderChannels.includes(channel)
      ? details.reminderChannels.filter((c) => c !== channel)
      : [...details.reminderChannels, channel];
    // Keep the usual order, whatever order they were ticked in.
    onChange({
      ...details,
      reminderChannels: REMINDER_CHANNELS.filter((c) => selected.includes(c)),
    });
  }

  function errorText(field: ContactField): string | undefined {
    const key = showErrors ? errors[field] : undefined;
    return key ? t(key, { example: PHONE_EXAMPLE }) : undefined;
  }

  // Errors appear after the first try to continue, not while typing for the first time.
  const [showErrors, setShowErrors] = useState(false);

  return (
    <section>
      <BookingStepHeader
        current={stepNumber('details')}
        total={BOOKING_STEPS.length}
        title={t(STEP_TITLES.details)}
        hint={t('details.hint')}
        onBack={onBack}
      />
      <BookingSummary service={service} slot={chosen} timeZone={timeZone} />

      <form
        id={DETAILS_FORM_ID}
        noValidate
        onSubmit={handleSubmit}
        className="mt-5 flex flex-col gap-4"
      >
        <UiTextField
          id="details-name"
          label={t('details.name')}
          value={details.name}
          onChange={(name) => onChange({ ...details, name })}
          autoComplete="name"
          maxLength={100}
          error={errorText('name')}
        />
        <UiTextField
          id="details-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          label={t('details.phone')}
          hint={t('details.phoneHint', { example: PHONE_EXAMPLE })}
          value={details.phone}
          onChange={(phone) => onChange({ ...details, phone })}
          maxLength={30}
          error={errorText('phone')}
        />

        {channels.length > 0 && (
          <fieldset>
            <legend className="text-sm font-medium">{t('details.reminders')}</legend>
            <p className="mt-1 text-sm text-neutral-500">{t('details.remindersHint')}</p>
            <div className="mt-2 flex flex-col gap-2">
              {channels.map((channel) => (
                <label
                  key={channel}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-neutral-300 bg-white px-3 py-3 has-checked:border-teal-600 has-checked:bg-teal-50"
                >
                  <input
                    type="checkbox"
                    name="reminderChannels"
                    value={channel}
                    checked={details.reminderChannels.includes(channel)}
                    onChange={() => toggleChannel(channel)}
                    className="size-5 accent-teal-700"
                  />
                  <span>{t(CHANNEL_LABELS[channel])}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <UiTextField
          id="details-notes"
          multiline
          label={t('details.notes')}
          hint={t('details.notesHint')}
          value={details.notes}
          onChange={(notes) => onChange({ ...details, notes })}
          maxLength={NOTES_MAX_LENGTH}
          error={errorText('notes')}
        />
      </form>
    </section>
  );
}
