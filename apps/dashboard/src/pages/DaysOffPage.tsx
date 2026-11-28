import { useState } from 'react';
import { App, Card } from 'antd';
import type { BookingConflict, TimeOffEntry, TimeOffInput } from '@appt/shared';
import { useAuth } from '../auth/useAuth';
import { BookingConflicts } from '../components/BookingConflicts';
import { DaysOffForm } from '../components/days-off/DaysOffForm';
import { DaysOffTable } from '../components/days-off/DaysOffTable';
import { LoadError } from '../components/LoadError';
import { PageHeader } from '../components/PageHeader';
import { useApiData } from '../hooks/useApiData';
import * as scheduleService from '../services/schedule.service';
import { apiErrorMessage } from '../utils/api-errors';

/** Holidays and other closures, when customers can't book. */
export function DaysOffPage() {
  async function handleAdd(timeOff: TimeOffInput): Promise<boolean> {
    setIsSaving(true);
    try {
      const result = await scheduleService.addTimeOff(timeOff);
      setConflicts(result.conflicts);
      message.success('Days off added. Customers can no longer book them.');
      reload();
      return true;
    } catch (err) {
      message.error(apiErrorMessage(err));
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(timeOff: TimeOffEntry) {
    try {
      await scheduleService.deleteTimeOff(timeOff.id);
      setConflicts([]);
      message.success('Days off removed');
      reload();
    } catch (err) {
      message.error(apiErrorMessage(err));
    }
  }

  const { message } = App.useApp();
  const { state: auth } = useAuth();
  const { state, reload } = useApiData((signal) => scheduleService.getTimeOff(signal));
  const [isSaving, setIsSaving] = useState(false);
  // Bookings inside the days just added, from the last save
  const [conflicts, setConflicts] = useState<BookingConflict[]>([]);

  const timeZone = auth.status === 'logged-in' ? (auth.me.business?.timezone ?? 'UTC') : 'UTC';

  if (state.status === 'error') return <LoadError onRetry={reload} />;

  return (
    <div style={{ maxWidth: 760 }}>
      <PageHeader
        title="Days off"
        description="Holidays and closures. Customers can't book on these days."
      />
      <BookingConflicts conflicts={conflicts} timeZone={timeZone} />
      <DaysOffForm isSaving={isSaving} onAdd={handleAdd} />
      <Card styles={{ body: { padding: 0 } }}>
        <DaysOffTable
          daysOff={state.status === 'ready' ? state.data : []}
          isLoading={state.status === 'loading'}
          onDelete={(timeOff) => void handleDelete(timeOff)}
        />
      </Card>
    </div>
  );
}
