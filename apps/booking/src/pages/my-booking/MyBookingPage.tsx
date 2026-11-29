import { useEffect, useState, type ReactNode } from 'react';
import { ErrorCodes, FeatureKeys, type MyBookingResponse } from '@appt/shared';
import { FeaturesProvider } from '@appt/shared/react';
import {
  BookingDateTimeStep,
  type ChosenSlot,
  type DateTimeNotice,
} from '../../components/booking/date-time-step/BookingDateTimeStep';
import { BookingStepHeader } from '../../components/booking/step-header/BookingStepHeader';
import { MyBookingCancel } from '../../components/my-booking/cancel/MyBookingCancel';
import { MyBookingDetails } from '../../components/my-booking/details/MyBookingDetails';
import { UiAppLayout } from '../../components/ui/app-layout/UiAppLayout';
import { UiButton } from '../../components/ui/button/UiButton';
import { UiLoadingScreen } from '../../components/ui/loading-screen/UiLoadingScreen';
import { UiNotice } from '../../components/ui/notice/UiNotice';
import { UiStatusMessage } from '../../components/ui/status-message/UiStatusMessage';
import { useMyBooking } from '../../hooks/useMyBooking';
import { useI18n } from '../../i18n/useI18n';
import { isApiError } from '../../services/api-client';
import {
  cancelMyBooking,
  getMyBookingSlots,
  rescheduleMyBooking,
} from '../../services/my-booking.service';
import type { ManageLink } from '../../utils/booking-link';
import { formatTime, formatWhen, isolate } from '../../utils/format';

export interface MyBookingPageProps {
  link: ManageLink;
}

type View = 'details' | 'cancel' | 'move';

/** What the customer last did, shown above their booking. */
type Outcome = { kind: 'cancelled' } | { kind: 'moved'; startsAt: string };

/**
 * A customer's own booking at /m/:ref?t=<token>, from the link on the confirmation
 * (and later in messages). They can cancel it or move it until the cut-off.
 */
export function MyBookingPage({ link }: MyBookingPageProps) {
  const { t, locale } = useI18n();

  function openView(next: View) {
    setView(next);
    setError(null);
    setOutcome(null);
    setChosen(null);
    setSelectedDate(null);
    setMoveNotice(null);
  }

  /** The cut-off passed while the page was open: show the booking as it is now. */
  function handleTooLate() {
    reload();
    setView('details');
  }

  async function handleCancel() {
    if (isBusy) return;
    setIsBusy(true);
    setError(null);
    try {
      setData(await cancelMyBooking(link));
      setOutcome({ kind: 'cancelled' });
      setView('details');
    } catch (failure) {
      if (isApiError(failure, ErrorCodes.CHANGE_TOO_LATE)) handleTooLate();
      else {
        console.error('Could not cancel the booking', failure);
        setError(t('myBooking.failed'));
      }
    } finally {
      setIsBusy(false);
    }
  }

  async function handleMove() {
    if (!chosen || isBusy) return;
    setIsBusy(true);
    setMoveNotice(null);
    try {
      const moved = await rescheduleMyBooking(link, chosen.slot.startsAt);
      setData(moved);
      setOutcome({ kind: 'moved', startsAt: moved.booking.startsAt });
      setView('details');
    } catch (failure) {
      if (isApiError(failure, ErrorCodes.CHANGE_TOO_LATE)) handleTooLate();
      else if (
        isApiError(failure, ErrorCodes.SLOT_TAKEN) ||
        isApiError(failure, ErrorCodes.SLOT_UNAVAILABLE)
      ) {
        setChosen(null);
        setMoveNotice('taken');
        setSlotsRefreshKey((key) => key + 1);
      } else {
        console.error('Could not move the booking', failure);
        setMoveNotice('holdFailed');
      }
    } finally {
      setIsBusy(false);
    }
  }

  const { state, reload, setData } = useMyBooking(link);
  const [view, setView] = useState<View>('details');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ChosenSlot | null>(null);
  const [moveNotice, setMoveNotice] = useState<DateTimeNotice | null>(null);
  const [slotsRefreshKey, setSlotsRefreshKey] = useState(0);
  const [isBusy, setIsBusy] = useState(false);

  const data: MyBookingResponse | null = state.status === 'ready' ? state.data : null;
  const businessName = data?.business.name ?? null;

  useEffect(() => {
    document.title = businessName
      ? `${t('myBooking.title')} · ${businessName}`
      : t('myBooking.title');
  }, [businessName, t]);

  if (state.status === 'loading') {
    return (
      <UiAppLayout title={t('myBooking.title')}>
        <UiLoadingScreen />
      </UiAppLayout>
    );
  }

  if (state.status === 'not-found') {
    return (
      <UiAppLayout title={t('myBooking.title')}>
        <UiStatusMessage title={t('myBooking.notFoundTitle')} body={t('myBooking.notFoundBody')} />
      </UiAppLayout>
    );
  }

  if (state.status === 'error' || !data) {
    return (
      <UiAppLayout title={t('myBooking.title')}>
        <UiStatusMessage
          title={t('error.title')}
          body={t('error.body')}
          action={
            <UiButton variant="secondary" onClick={reload}>
              {t('common.retry')}
            </UiButton>
          }
        />
      </UiAppLayout>
    );
  }

  const { booking, business, features } = data;
  const canChange = booking.status === 'confirmed' && data.canChange;
  const isSameTime = chosen?.slot.startsAt === booking.startsAt;

  let content = (
    <div className="flex flex-col gap-4">
      {outcome?.kind === 'cancelled' && (
        <UiNotice tone="success">{t('myBooking.cancelled')}</UiNotice>
      )}
      {outcome?.kind === 'moved' && (
        <UiNotice tone="success">
          {t('myBooking.moved', {
            when: formatWhen(outcome.startsAt, locale, business.timezone, t),
          })}
        </UiNotice>
      )}
      <MyBookingDetails data={data} />
    </div>
  );
  let footer: ReactNode = null;
  if (canChange) {
    footer = (
      <div className="flex flex-col gap-2">
        <UiButton onClick={() => openView('move')}>{t('myBooking.change')}</UiButton>
        <UiButton variant="secondary" onClick={() => openView('cancel')}>
          {t('myBooking.cancel')}
        </UiButton>
      </div>
    );
  } else if (booking.status === 'cancelled') {
    footer = (
      <a
        href={`/b/${encodeURIComponent(business.slug)}`}
        className="block w-full rounded-lg bg-teal-700 px-4 py-3 text-center font-medium text-white hover:bg-teal-800"
      >
        {t('myBooking.bookAgain')}
      </a>
    );
  }

  if (view === 'cancel' && canChange) {
    content = <MyBookingCancel data={data} error={error} />;
    footer = (
      <div className="flex flex-col gap-2">
        <UiButton disabled={isBusy} onClick={handleCancel}>
          {isBusy ? t('myBooking.cancelling') : t('myBooking.cancelConfirm')}
        </UiButton>
        <UiButton variant="secondary" disabled={isBusy} onClick={() => openView('details')}>
          {t('myBooking.keep')}
        </UiButton>
      </div>
    );
  }

  if (view === 'move' && canChange) {
    let moveLabel = t('common.continue');
    if (isBusy) moveLabel = t('myBooking.moving');
    else if (chosen && !isSameTime) {
      moveLabel = t('myBooking.moveTo', {
        time: isolate(formatTime(chosen.slot.startsAt, locale, business.timezone)),
      });
    }

    content = (
      <BookingDateTimeStep
        loadSlots={(signal) => getMyBookingSlots(link, signal)}
        slotsKey={`${link.ref}:${booking.startsAt}`}
        header={
          <BookingStepHeader
            title={t('myBooking.moveTitle')}
            hint={t('myBooking.moveHint', {
              when: formatWhen(booking.startsAt, locale, business.timezone, t),
            })}
            onBack={() => openView('details')}
          />
        }
        service={booking.service}
        timeZone={business.timezone}
        selectedDate={selectedDate}
        chosen={chosen}
        notice={moveNotice}
        refreshKey={slotsRefreshKey}
        onSelectDate={setSelectedDate}
        onChoose={(next) => {
          setChosen(next);
          setMoveNotice(null);
        }}
      />
    );
    footer = (
      <UiButton disabled={!chosen || isSameTime || isBusy} onClick={handleMove}>
        {moveLabel}
      </UiButton>
    );
  }

  return (
    <FeaturesProvider features={features}>
      <UiAppLayout
        title={business.name}
        logoUrl={features.includes(FeatureKeys.customBranding) ? business.logoUrl : null}
        footer={footer}
      >
        {content}
      </UiAppLayout>
    </FeaturesProvider>
  );
}
