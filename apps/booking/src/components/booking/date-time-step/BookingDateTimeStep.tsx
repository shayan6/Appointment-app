import { useEffect, useState } from 'react';
import type { PublicService, PublicSlot } from '@appt/shared';
import { useSlots } from '../../../hooks/useSlots';
import type { MessageKey } from '../../../i18n/messages';
import { useI18n } from '../../../i18n/useI18n';
import { BOOKING_STEPS, STEP_TITLES, stepNumber } from '../../../utils/booking-steps';
import { UiButton } from '../../ui/button/UiButton';
import { UiLoadingScreen } from '../../ui/loading-screen/UiLoadingScreen';
import { UiNotice } from '../../ui/notice/UiNotice';
import { UiStatusMessage } from '../../ui/status-message/UiStatusMessage';
import { BookingDayStrip } from '../day-strip/BookingDayStrip';
import { BookingStepHeader } from '../step-header/BookingStepHeader';
import { BookingSummary } from '../summary/BookingSummary';
import { BookingTimeSlots } from '../time-slots/BookingTimeSlots';

/** The time the customer picked, with the calendar day it belongs to. */
export interface ChosenSlot {
  date: string;
  slot: PublicSlot;
}

/** Why the customer is back on this step: the time was taken, the hold ran out, or holding failed. */
export type DateTimeNotice = 'taken' | 'expired' | 'holdFailed';

const NOTICE_MESSAGES: Record<DateTimeNotice, MessageKey> = {
  taken: 'dateTime.justTaken',
  expired: 'dateTime.expired',
  holdFailed: 'dateTime.holdFailed',
};

export interface BookingDateTimeStepProps {
  slug: string;
  service: PublicService;
  timeZone: string;
  selectedDate: string | null;
  chosen: ChosenSlot | null;
  notice: DateTimeNotice | null;
  /** Change to reload the free times now, e.g. after a time turned out to be taken */
  refreshKey: number;
  onSelectDate: (date: string) => void;
  onChoose: (chosen: ChosenSlot | null) => void;
  onBack: () => void;
}

/** Step 2 of 5: a day from the next 7, then a free time on that day. */
export function BookingDateTimeStep({
  slug,
  service,
  timeZone,
  selectedDate,
  chosen,
  notice,
  refreshKey,
  onSelectDate,
  onChoose,
  onBack,
}: BookingDateTimeStepProps) {
  const { t } = useI18n();
  const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  function handleChoose(date: string, slot: PublicSlot) {
    setIsJustTaken(false);
    onChoose({ date, slot });
  }

  const { state, reload } = useSlots(slug, service.id, refreshKey);
  const [isJustTaken, setIsJustTaken] = useState(false);

  const days = state.status === 'ready' ? state.data.days : [];
  // Until the customer picks a day, show the first one with free times.
  const activeDate =
    selectedDate ?? days.find((day) => day.slots.some((slot) => slot.isAvailable))?.date ?? null;
  const activeDay = days.find((day) => day.date === activeDate) ?? null;
  const chosenNowTaken =
    chosen !== null &&
    days
      .find((day) => day.date === chosen.date)
      ?.slots.some((slot) => slot.startsAt === chosen.slot.startsAt && !slot.isAvailable) === true;

  // When a refresh shows the chosen time was taken by someone else, let go of it and say so.
  useEffect(() => {
    if (chosenNowTaken) {
      setIsJustTaken(true);
      onChoose(null);
    }
  }, [chosenNowTaken, onChoose]);

  const header = (
    <BookingStepHeader
      current={stepNumber('dateTime')}
      total={BOOKING_STEPS.length}
      title={t(STEP_TITLES.dateTime)}
      hint={t('dateTime.hint')}
      onBack={onBack}
    />
  );

  if (state.status === 'loading') {
    return (
      <section>
        {header}
        <UiLoadingScreen />
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <section>
        {header}
        <UiStatusMessage
          title={t('error.title')}
          body={t('dateTime.loadError')}
          action={
            <UiButton variant="secondary" onClick={reload}>
              {t('common.retry')}
            </UiButton>
          }
        />
      </section>
    );
  }

  const summary = <BookingSummary service={service} timeZone={timeZone} />;
  const shownNotice = isJustTaken ? 'taken' : notice;
  const noticeMessage = shownNotice && (
    <UiNotice tone={shownNotice === 'holdFailed' ? 'error' : 'warning'}>
      {t(NOTICE_MESSAGES[shownNotice])}
    </UiNotice>
  );

  if (!days.some((day) => day.slots.some((slot) => slot.isAvailable))) {
    return (
      <section className="flex flex-col gap-5">
        <div>
          {header}
          {summary}
        </div>
        {noticeMessage}
        <UiStatusMessage title={t(STEP_TITLES.dateTime)} body={t('dateTime.noDays')} />
      </section>
    );
  }

  const times =
    activeDay && activeDay.slots.some((slot) => slot.isAvailable) ? (
      <BookingTimeSlots
        slots={activeDay.slots}
        timeZone={timeZone}
        selectedStartsAt={chosen?.date === activeDay.date ? chosen.slot.startsAt : null}
        onSelect={(slot) => handleChoose(activeDay.date, slot)}
      />
    ) : (
      <p className="text-center text-neutral-500">{t('dateTime.noTimes')}</p>
    );

  return (
    <section className="flex flex-col gap-5">
      <div>
        {header}
        {summary}
      </div>
      {noticeMessage}
      <BookingDayStrip days={days} selectedDate={activeDate} onSelect={onSelectDate} />
      {times}
      {deviceTimeZone !== timeZone && (
        <p className="text-center text-xs text-neutral-500">
          {t('dateTime.timezoneNote', { timezone: timeZone })}
        </p>
      )}
    </section>
  );
}
