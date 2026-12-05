import { useState } from 'react';
import { App, Button, Spin, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import type {
  CustomerLanguage,
  DayReminder,
  ReminderChannel,
  ReminderSettings,
  UpdateReminderSettingsRequest,
} from '@appt/shared';
import { useAuth } from '../../auth/useAuth';
import { RemindersPreview } from '../../components/reminders/preview/RemindersPreview';
import { RemindersSettingsForm } from '../../components/reminders/settings-form/RemindersSettingsForm';
import { RemindersTable } from '../../components/reminders/table/RemindersTable';
import { UiLoadError } from '../../components/ui/load-error/UiLoadError';
import { UiPageHeader } from '../../components/ui/page-header/UiPageHeader';
import { useApiData } from '../../hooks/useApiData';
import * as remindersService from '../../services/reminders.service';
import { apiErrorMessage } from '../../utils/api-errors';
import { formatDate } from '../../utils/format';
import { Wrapper } from './RemindersPage.styles';

/** Reminder settings with a preview, and tomorrow's reminders with their status. */
export function RemindersPage() {
  const { message } = App.useApp();
  const settings = useApiData((signal) => remindersService.getReminderSettings(signal));

  if (settings.state.status === 'error') return <UiLoadError onRetry={settings.reload} />;

  return (
    <Wrapper>
      <UiPageHeader
        title="Reminders"
        description="What customers are reminded by, and when. Tomorrow's reminders are below."
      />
      {settings.state.status === 'loading' ? (
        <Spin />
      ) : (
        <SettingsSection
          settings={settings.state.data}
          onSaved={(saved) => {
            settings.setData(saved);
            message.success('Saved. New bookings use these settings straight away.');
          }}
        />
      )}
      <TomorrowSection />
    </Wrapper>
  );
}

/** The settings form and the preview beside it. */
function SettingsSection({
  settings,
  onSaved,
}: {
  settings: ReminderSettings;
  onSaved: (settings: ReminderSettings) => void;
}) {
  async function handleSave(changes: UpdateReminderSettingsRequest) {
    setIsSaving(true);
    try {
      onSaved(await remindersService.updateReminderSettings(changes));
      // The booking drawer offers the channels from the login's features.
      await refresh();
    } catch (err) {
      message.error(apiErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  }

  const { message } = App.useApp();
  const { refresh } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const channels = settings.channels.map(({ channel }) => channel);
  const [choice, setChoice] = useState<{ channel: ReminderChannel; language: CustomerLanguage }>({
    channel: channels[0] ?? 'whatsapp',
    language: settings.messageLanguage,
  });
  const preview = useApiData(
    (signal) => remindersService.getReminderPreview(choice.channel, choice.language, signal),
    [choice.channel, choice.language],
  );

  return (
    <div className="settings">
      <RemindersSettingsForm
        settings={settings}
        isSaving={isSaving}
        onSave={(changes) => void handleSave(changes)}
      />
      {channels.length > 0 && (
        <RemindersPreview
          channels={channels}
          channel={choice.channel}
          language={choice.language}
          preview={preview.state.status === 'ready' ? preview.state.data : null}
          hasError={preview.state.status === 'error'}
          onChange={setChoice}
        />
      )}
    </div>
  );
}

/** Tomorrow's reminders, with a retry for failed ones. */
function TomorrowSection() {
  async function handleRetry(reminder: DayReminder) {
    setRetryingId(reminder.id);
    try {
      await remindersService.retryReminder(reminder.id);
      message.success('It will go out within a minute.');
      reload();
    } catch (err) {
      message.error(apiErrorMessage(err));
    } finally {
      setRetryingId(null);
    }
  }

  const { message } = App.useApp();
  const { state, reload } = useApiData((signal) =>
    remindersService.getDayReminders(undefined, signal),
  );
  const [retryingId, setRetryingId] = useState<string | null>(null);

  if (state.status === 'error') return <UiLoadError onRetry={reload} />;

  return (
    <section>
      <div className="day-header">
        <Typography.Title level={4} className="day-title">
          {state.status === 'ready'
            ? `Tomorrow’s reminders · ${formatDate(state.data.date)}`
            : 'Tomorrow’s reminders'}
        </Typography.Title>
        <Button icon={<ReloadOutlined />} onClick={reload}>
          Refresh
        </Button>
      </div>
      <RemindersTable
        reminders={state.status === 'ready' ? state.data.reminders : []}
        timeZone={state.status === 'ready' ? state.data.timezone : 'UTC'}
        isLoading={state.status === 'loading'}
        retryingId={retryingId}
        onRetry={(reminder) => void handleRetry(reminder)}
      />
    </section>
  );
}
