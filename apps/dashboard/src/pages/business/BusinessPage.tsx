import { useState } from 'react';
import { App, Spin } from 'antd';
import { FeatureKeys, type UpdateBusinessRequest } from '@appt/shared';
import { useFeature } from '@appt/shared/react';
import { useAuth } from '../../auth/useAuth';
import { BusinessForm } from '../../components/business/form/BusinessForm';
import { UiLoadError } from '../../components/ui/load-error/UiLoadError';
import { UiPageHeader } from '../../components/ui/page-header/UiPageHeader';
import { useApiData } from '../../hooks/useApiData';
import * as businessService from '../../services/business.service';
import { apiErrorMessage } from '../../utils/api-errors';

/** The business's own details, and its logo when custom branding is on. */
export function BusinessPage() {
  async function handleSave(details: UpdateBusinessRequest) {
    setIsSaving(true);
    try {
      setData(await businessService.updateBusiness(details));
      // The header and booking link show the business's name and link.
      await refresh();
      message.success('Saved. Your booking page shows the changes straight away.');
    } catch (err) {
      message.error(apiErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  }

  const { message } = App.useApp();
  const { refresh } = useAuth();
  const canBrand = useFeature(FeatureKeys.customBranding);
  const { state, reload, setData } = useApiData((signal) => businessService.getBusiness(signal));
  const [isSaving, setIsSaving] = useState(false);

  if (state.status === 'error') return <UiLoadError onRetry={reload} />;

  return (
    <div>
      <UiPageHeader title="Business" description="How your business appears to customers." />
      {state.status === 'loading' ? (
        <Spin />
      ) : (
        <BusinessForm
          business={state.data}
          canBrand={canBrand}
          isSaving={isSaving}
          onSave={(details) => void handleSave(details)}
        />
      )}
    </div>
  );
}
