import { useEffect, useState } from 'react';
import {
  ErrorCodes,
  FeatureKeys,
  enabledReminderChannels,
  type ConfirmResponse,
  type HoldResponse,
} from '@appt/shared';
import { FeaturesProvider } from '@appt/shared/react';
import { UiAppLayout } from '../../components/ui/app-layout/UiAppLayout';
import { BookingConfirmStep } from '../../components/booking/confirm-step/BookingConfirmStep';
import {
  BookingDateTimeStep,
  type ChosenSlot,
  type DateTimeNotice,
} from '../../components/booking/date-time-step/BookingDateTimeStep';
import {
  DETAILS_FORM_ID,
  BookingDetailsStep,
} from '../../components/booking/details-step/BookingDetailsStep';
import { BookingDoneStep } from '../../components/booking/done-step/BookingDoneStep';
import { BookingHoldTimer } from '../../components/booking/hold-timer/BookingHoldTimer';
import { BookingServiceStep } from '../../components/booking/service-step/BookingServiceStep';
import { BookingStepHeader } from '../../components/booking/step-header/BookingStepHeader';
import { UiButton } from '../../components/ui/button/UiButton';
import { UiLoadingScreen } from '../../components/ui/loading-screen/UiLoadingScreen';
import { UiStatusMessage } from '../../components/ui/status-message/UiStatusMessage';
import { useBookingPage } from '../../hooks/useBookingPage';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n/useI18n';
import { isApiError } from '../../services/api-client';
import { confirmBooking, getSlots, holdTime, releaseHold } from '../../services/booking.service';
import {
  BOOKING_STEPS,
  STEP_TITLES,
  stepNumber,
  type BookingStep,
} from '../../utils/booking-steps';
import { emptyContactDetails, type ContactDetails } from '../../utils/contact-details';

export interface BookingPageProps {
  slug: string;
}

/** A hold from the API, with when it runs out in this device's clock. */
interface ActiveHold extends HoldResponse {
  deadline: number;
}

/**
 * A business's booking flow at /b/:slug. Choices are kept here, so going back
 * to an earlier step keeps what the customer already picked or typed.
 *
 * Continue on step 2 holds the time for 10 minutes; going back to step 2 lets
 * go of it. Confirm on step 4 turns the hold into a booking.
 */
export function BookingPage({ slug }: BookingPageProps) {
  const { t, language } = useI18n();

  function handleSelectService(serviceId: string) {
    // A different service has a different length, so earlier time choices no longer apply.
    if (serviceId !== selectedServiceId) {
      setSelectedDate(null);
      setChosen(null);
    }
    setSelectedServiceId(serviceId);
  }

  function handleChooseTime(next: ChosenSlot | null) {
    setChosen(next);
    setDateTimeNotice(null);
  }

  async function handleHoldTime() {
    if (!selectedService || !chosen || isBusy) return;
    setIsBusy(true);
    setDateTimeNotice(null);
    try {
      const newHold = await holdTime(slug, selectedService.id, chosen.slot.startsAt);
      setHold({ ...newHold, deadline: Date.now() + newHold.expiresInSeconds * 1000 });
      setConfirmError(null);
      setStep('details');
    } catch (error) {
      if (
        isApiError(error, ErrorCodes.SLOT_TAKEN) ||
        isApiError(error, ErrorCodes.SLOT_UNAVAILABLE)
      ) {
        showTimeTaken();
      } else {
        console.error('Could not hold the time', error);
        setDateTimeNotice('holdFailed');
      }
    } finally {
      setIsBusy(false);
    }
  }

  async function handleBackToDateTime() {
    if (isBusy) return;
    if (hold) {
      // Let go of the time first, so the list shows it as free and others can book it.
      setIsBusy(true);
      await releaseHold(slug, hold.holdId).catch((error: unknown) => {
        console.error('Could not release the hold', error);
      });
      setHold(null);
      setIsBusy(false);
    }
    setStep('dateTime');
  }

  function handleHoldExpired() {
    // While confirming, the server's answer decides.
    if (isBusy) return;
    setHold(null);
    setDateTimeNotice('expired');
    setStep('dateTime');
  }

  async function handleConfirm() {
    if (!hold || isBusy) return;
    setIsBusy(true);
    setConfirmError(null);
    try {
      const result = await confirmBooking(slug, hold.holdId, {
        name: contact.name,
        phone: contact.phone,
        reminderChannels: contact.reminderChannels,
        notes: contact.notes.trim() || null,
        // Their confirmation and other messages come in the language they booked in.
        language,
      });
      setBooking(result);
      setHold(null);
      setStep('done');
    } catch (error) {
      if (isApiError(error, ErrorCodes.HOLD_EXPIRED)) {
        setHold(null);
        setDateTimeNotice('expired');
        setStep('dateTime');
      } else if (isApiError(error, ErrorCodes.SLOT_TAKEN)) {
        setHold(null);
        showTimeTaken();
        setStep('dateTime');
      } else {
        setConfirmError(confirmErrorMessage(error));
      }
    } finally {
      setIsBusy(false);
    }
  }

  function showTimeTaken() {
    setChosen(null);
    setDateTimeNotice('taken');
    setSlotsRefreshKey((key) => key + 1);
  }

  function handleBookAnother() {
    setStep('service');
    setSelectedServiceId(null);
    setSelectedDate(null);
    setChosen(null);
    setBooking(null);
    // Keep the name and number for the next booking; the note was for this one.
    setDetails({ ...contact, notes: '' });
  }

  const { state, retry } = useBookingPage(slug);
  const [step, setStep] = useState<BookingStep>('service');
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ChosenSlot | null>(null);
  const [dateTimeNotice, setDateTimeNotice] = useState<DateTimeNotice | null>(null);
  const [slotsRefreshKey, setSlotsRefreshKey] = useState(0);
  const [hold, setHold] = useState<ActiveHold | null>(null);
  const [details, setDetails] = useState<ContactDetails | null>(null);
  const [confirmError, setConfirmError] = useState<MessageKey | null>(null);
  const [booking, setBooking] = useState<ConfirmResponse | null>(null);
  // A hold, release or confirm request is in flight.
  const [isBusy, setIsBusy] = useState(false);

  const page = state.status === 'ready' ? state.page : null;
  const selectedService = page?.services.find((s) => s.id === selectedServiceId) ?? null;
  const businessName = page?.business.name ?? null;
  const channels = enabledReminderChannels(page?.features ?? []);
  const contact = details ?? emptyContactDetails(channels);

  useEffect(() => {
    document.title = businessName ? `${businessName} · ${t('app.title')}` : t('app.title');
  }, [businessName, t]);

  if (state.status === 'loading') {
    return (
      <UiAppLayout title={t('app.title')}>
        <UiLoadingScreen />
      </UiAppLayout>
    );
  }

  if (state.status === 'not-found') {
    return (
      <UiAppLayout title={t('app.title')}>
        <UiStatusMessage title={t('notFound.title')} body={t('notFound.body')} />
      </UiAppLayout>
    );
  }

  if (state.status === 'error') {
    return (
      <UiAppLayout title={t('app.title')}>
        <UiStatusMessage
          title={t('error.title')}
          body={t('error.body')}
          action={
            <UiButton variant="secondary" onClick={retry}>
              {t('common.retry')}
            </UiButton>
          }
        />
      </UiAppLayout>
    );
  }

  const { business, services, features } = state.page;
  const showLogo = features.includes(FeatureKeys.customBranding);
  const holdTimer = hold && (
    <BookingHoldTimer deadline={hold.deadline} onExpire={handleHoldExpired} />
  );

  let content = (
    <BookingServiceStep
      services={services}
      selectedServiceId={selectedServiceId}
      onSelect={handleSelectService}
    />
  );
  let footer =
    services.length > 0 ? (
      <UiButton disabled={!selectedService} onClick={() => setStep('dateTime')}>
        {t('common.continue')}
      </UiButton>
    ) : null;

  if (step === 'dateTime' && selectedService) {
    content = (
      <BookingDateTimeStep
        key={selectedService.id}
        loadSlots={(signal) => getSlots(slug, selectedService.id, signal)}
        slotsKey={`${slug}:${selectedService.id}`}
        header={
          <BookingStepHeader
            current={stepNumber('dateTime')}
            total={BOOKING_STEPS.length}
            title={t(STEP_TITLES.dateTime)}
            hint={t('dateTime.hint')}
            onBack={() => setStep('service')}
          />
        }
        service={selectedService}
        timeZone={business.timezone}
        selectedDate={selectedDate}
        chosen={chosen}
        notice={dateTimeNotice}
        refreshKey={slotsRefreshKey}
        onSelectDate={setSelectedDate}
        onChoose={handleChooseTime}
      />
    );
    footer = (
      <UiButton disabled={!chosen || isBusy} onClick={handleHoldTime}>
        {isBusy ? t('dateTime.reserving') : t('common.continue')}
      </UiButton>
    );
  }

  if (step === 'details' && selectedService && chosen && hold) {
    content = (
      <BookingDetailsStep
        service={selectedService}
        chosen={chosen}
        timeZone={business.timezone}
        channels={channels}
        details={contact}
        onChange={setDetails}
        onSubmit={() => setStep('confirm')}
        onBack={handleBackToDateTime}
      />
    );
    footer = (
      <div className="flex flex-col gap-2">
        {holdTimer}
        <UiButton type="submit" form={DETAILS_FORM_ID} disabled={isBusy}>
          {t('common.continue')}
        </UiButton>
      </div>
    );
  }

  if (step === 'confirm' && selectedService && chosen && hold) {
    content = (
      <BookingConfirmStep
        service={selectedService}
        chosen={chosen}
        timeZone={business.timezone}
        details={contact}
        error={confirmError}
        onBack={() => setStep('details')}
      />
    );
    footer = (
      <div className="flex flex-col gap-2">
        {holdTimer}
        <UiButton disabled={isBusy} onClick={handleConfirm}>
          {isBusy ? t('confirm.submitting') : t('confirm.submit')}
        </UiButton>
      </div>
    );
  }

  if (step === 'done' && selectedService && chosen && booking) {
    content = (
      <BookingDoneStep
        business={business}
        service={selectedService}
        chosen={chosen}
        booking={booking}
        onBookAnother={handleBookAnother}
      />
    );
    footer = null;
  }

  return (
    <FeaturesProvider features={features}>
      <UiAppLayout
        title={business.name}
        logoUrl={showLogo ? business.logoUrl : null}
        footer={footer}
      >
        {content}
      </UiAppLayout>
    </FeaturesProvider>
  );
}

/** What to tell the customer when confirming fails for a reason other than the time. */
function confirmErrorMessage(error: unknown): MessageKey {
  if (isApiError(error, ErrorCodes.FEATURE_DISABLED)) return 'confirm.channelUnavailable';
  if (isApiError(error, ErrorCodes.RATE_LIMITED)) return 'confirm.rateLimited';
  console.error('Could not confirm the booking', error);
  return 'confirm.failed';
}
