import { useEffect, useState } from 'react';
import { FeatureKeys } from '@appt/shared';
import { FeaturesProvider } from '@appt/shared/react';
import { AppLayout } from '../../components/AppLayout';
import { Button } from '../../components/Button';
import { LoadingScreen } from '../../components/LoadingScreen';
import { StatusMessage } from '../../components/StatusMessage';
import { useI18n } from '../../i18n/useI18n';
import type { BookingStep } from './booking-steps';
import { DateTimeStep } from './DateTimeStep';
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

  const { state, retry } = useBookingPage(slug);
  const [step, setStep] = useState<BookingStep>('service');
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);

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

  return (
    <FeaturesProvider features={features}>
      <AppLayout
        title={business.name}
        logoUrl={showLogo ? business.logoUrl : null}
        footer={
          step === 'service' &&
          services.length > 0 && (
            <Button disabled={!selectedService} onClick={() => setStep('dateTime')}>
              {t('common.continue')}
            </Button>
          )
        }
      >
        {step === 'dateTime' && selectedService ? (
          <DateTimeStep service={selectedService} onBack={() => setStep('service')} />
        ) : (
          <ServiceStep
            services={services}
            selectedServiceId={selectedServiceId}
            onSelect={setSelectedServiceId}
          />
        )}
      </AppLayout>
    </FeaturesProvider>
  );
}
