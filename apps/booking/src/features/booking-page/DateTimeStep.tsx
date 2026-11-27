import { useEffect, useState } from 'react';
import type { PublicService, PublicSlot } from '@appt/shared';
import { Button } from '../../components/Button';
import { LoadingScreen } from '../../components/LoadingScreen';
import { StatusMessage } from '../../components/StatusMessage';
import { StepHeader } from '../../components/StepHeader';
import { useI18n } from '../../i18n/useI18n';
import { BOOKING_STEPS, STEP_TITLES, stepNumber } from './booking-steps';
import { BookingSummary } from './BookingSummary';
import { DayStrip } from './DayStrip';
import { TimeSlots } from './TimeSlots';
import { useSlots } from './useSlots';

/** The time the customer picked, with the calendar day it belongs to. */
export interface ChosenSlot {
  date: string;
  slot: PublicSlot;
}

export interface DateTimeStepProps {
  slug: string;
  service: PublicService;
  timeZone: string;
  selectedDate: string | null;
  chosen: ChosenSlot | null;
  onSelectDate: (date: string) => void;
  onChoose: (chosen: ChosenSlot | null) => void;
  onBack: () => void;
}

/** Step 2 of 5: a day from the next 7, then a free time on that day. */
export function DateTimeStep({
  slug,
  service,
  timeZone,
  selectedDate,
  chosen,
  onSelectDate,
  onChoose,
  onBack,
}: DateTimeStepProps) {
  const { t } = useI18n();
  const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  function handleChoose(date: string, slot: PublicSlot) {
    setIsJustTaken(false);
    onChoose({ date, slot });
  }

  const { state, reload } = useSlots(slug, service.id);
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
    <StepHeader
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
        <LoadingScreen />
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <section>
        {header}
        <StatusMessage
          title={t('error.title')}
          body={t('dateTime.loadError')}
          action={
            <Button variant="secondary" onClick={reload}>
              {t('common.retry')}
            </Button>
          }
        />
      </section>
    );
  }

  const summary = <BookingSummary service={service} timeZone={timeZone} />;
  const notice = isJustTaken && (
    <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
      {t('dateTime.justTaken')}
    </p>
  );

  if (!days.some((day) => day.slots.some((slot) => slot.isAvailable))) {
    return (
      <section className="flex flex-col gap-5">
        <div>
          {header}
          {summary}
        </div>
        {notice}
        <StatusMessage title={t(STEP_TITLES.dateTime)} body={t('dateTime.noDays')} />
      </section>
    );
  }

  const times =
    activeDay && activeDay.slots.some((slot) => slot.isAvailable) ? (
      <TimeSlots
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
      {notice}
      <DayStrip days={days} selectedDate={activeDate} onSelect={onSelectDate} />
      {times}
      {deviceTimeZone !== timeZone && (
        <p className="text-center text-xs text-neutral-500">
          {t('dateTime.timezoneNote', { timezone: timeZone })}
        </p>
      )}
    </section>
  );
}
