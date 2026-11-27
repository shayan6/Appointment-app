import { useEffect, useState } from 'react';
import { FeatureKeys } from '@appt/shared';
import { FeaturesProvider } from '@appt/shared/react';
import { AppLayout } from '../../components/AppLayout';
import { Button } from '../../components/Button';
import { LoadingScreen } from '../../components/LoadingScreen';
import { StatusMessage } from '../../components/StatusMessage';
import { useI18n } from '../../i18n/useI18n';
import type { BookingStep } from './booking-steps';
import { DateTimeStep, type ChosenSlot } from './DateTimeStep';
import { DetailsStep } from './DetailsStep';
import { ServiceStep } from './ServiceStep';
import { useBookingPage } from './useBookingPage';

export interface BookingPageProps {
  slug: string;
}

/**
 * A business's booking flow at /b/:slug. Choices are kept here, so going back
 * to an earlier step keeps what the customer already picked.
 */
export function BookingPage({ slug }: BookingPageProps) {
  const { t } = useI18n();

  function handleSelectService(serviceId: string) {
    // A different service has a different length, so earlier time choices no longer apply.
    if (serviceId !== selectedServiceId) {
      setSelectedDate(null);
      setChosen(null);
    }
    setSelectedServiceId(serviceId);
  }

  const { state, retry } = useBookingPage(slug);
  const [step, setStep] = useState<BookingStep>('service');
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ChosenSlot | null>(null);

  const page = state.status === 'ready' ? state.page : null;
  const selectedService = page?.services.find((s) => s.id === selectedServiceId) ?? null;
  const businessName = page?.business.name ?? null;

  useEffect(() => {
    document.title = businessName ? `${businessName} · ${t('app.title')}` : t('app.title');
  }, [businessName, t]);

  if (state.status === 'loading') {
    return (
      <AppLayout title={t('app.title')}>
        <LoadingScreen />
      </AppLayout>
    );
  }

  if (state.status === 'not-found') {
    return (
      <AppLayout title={t('app.title')}>
        <StatusMessage title={t('notFound.title')} body={t('notFound.body')} />
      </AppLayout>
    );
  }

  if (state.status === 'error') {
    return (
      <AppLayout title={t('app.title')}>
        <StatusMessage
          title={t('error.title')}
          body={t('error.body')}
          action={
            <Button variant="secondary" onClick={retry}>
              {t('common.retry')}
            </Button>
          }
        />
      </AppLayout>
    );
  }

  const { business, services, features } = state.page;
  const showLogo = features.includes(FeatureKeys.customBranding);

  let content = (
    <ServiceStep
      services={services}
      selectedServiceId={selectedServiceId}
      onSelect={handleSelectService}
    />
  );
  let footer =
    services.length > 0 ? (
      <Button disabled={!selectedService} onClick={() => setStep('dateTime')}>
        {t('common.continue')}
      </Button>
    ) : null;

  if (step === 'dateTime' && selectedService) {
    content = (
      <DateTimeStep
        key={selectedService.id}
        slug={slug}
        service={selectedService}
        timeZone={business.timezone}
        selectedDate={selectedDate}
        chosen={chosen}
        onSelectDate={setSelectedDate}
        onChoose={setChosen}
        onBack={() => setStep('service')}
      />
    );
    footer = (
      <Button disabled={!chosen} onClick={() => setStep('details')}>
        {t('common.continue')}
      </Button>
    );
  }

  if (step === 'details' && selectedService && chosen) {
    content = (
      <DetailsStep
        service={selectedService}
        chosen={chosen}
        timeZone={business.timezone}
        onBack={() => setStep('dateTime')}
      />
    );
    footer = null;
  }

  return (
    <FeaturesProvider features={features}>
      <AppLayout title={business.name} logoUrl={showLogo ? business.logoUrl : null} footer={footer}>
        {content}
      </AppLayout>
    </FeaturesProvider>
  );
}
