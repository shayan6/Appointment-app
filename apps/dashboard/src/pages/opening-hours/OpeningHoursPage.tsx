import { useState } from 'react';
import { App, Spin } from 'antd';
import { useAuth } from '../../auth/useAuth';
import { UiBookingConflicts } from '../../components/ui/booking-conflicts/UiBookingConflicts';
import { UiLoadError } from '../../components/ui/load-error/UiLoadError';
import { OpeningHoursForm } from '../../components/opening-hours/form/OpeningHoursForm';
import { UiPageHeader } from '../../components/ui/page-header/UiPageHeader';
import { useApiData } from '../../hooks/useApiData';
import * as scheduleService from '../../services/schedule.service';
import { apiErrorMessage } from '../../utils/api-errors';
import {
  toFormDays,
  toOpeningHoursRequest,
  type OpeningHoursFormDay,
} from '../../utils/opening-hours';
import { Wrapper } from './OpeningHoursPage.styles';

/** When customers can book, week by week. */
export function OpeningHoursPage() {
  async function handleSave(days: OpeningHoursFormDay[]) {
    setIsSaving(true);
    try {
      const saved = await scheduleService.saveOpeningHours(toOpeningHoursRequest(days));
      setData(saved);
      message.success('Opening hours saved. Customers see the new times straight away.');
    } catch (err) {
      message.error(apiErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  }

  const { message } = App.useApp();
  const { state: auth } = useAuth();
  const { state, reload, setData } = useApiData((signal) =>
    scheduleService.getOpeningHours(signal),
  );
  const [isSaving, setIsSaving] = useState(false);

  const timeZone = auth.status === 'logged-in' ? (auth.me.business?.timezone ?? 'UTC') : 'UTC';
  const header = (
    <UiPageHeader
      title="Opening hours"
      description={`Customers can book within these hours, in your time zone (${timeZone}).`}
    />
  );

  if (state.status === 'error') return <UiLoadError onRetry={reload} />;
  if (state.status === 'loading') {
    return (
      <Wrapper>
        {header}
        <Spin />
      </Wrapper>
    );
  }

  return (
    <Wrapper>
      {header}
      <UiBookingConflicts conflicts={state.data.conflicts} timeZone={timeZone} />
      <OpeningHoursForm
        initialDays={toFormDays(state.data.days)}
        isSaving={isSaving}
        onSave={(days) => void handleSave(days)}
      />
    </Wrapper>
  );
}
