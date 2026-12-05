import { Alert, Card, Flex, Segmented, Skeleton } from 'antd';
import type { CustomerLanguage, ReminderChannel, ReminderPreview } from '@appt/shared';
import { CHANNEL_LABELS } from '../../../utils/appointments';
import { LANGUAGE_LABELS } from '../../../utils/reminders';
import { Wrapper } from './RemindersPreview.styles';

export interface RemindersPreviewProps {
  /** The channels that can be previewed: those the platform allows. */
  channels: ReminderChannel[];
  channel: ReminderChannel;
  language: CustomerLanguage;
  /** null while loading */
  preview: ReminderPreview | null;
  hasError: boolean;
  onChange: (choice: { channel: ReminderChannel; language: CustomerLanguage }) => void;
}

/** The reminder as a customer gets it, for each channel and language. */
export function RemindersPreview({
  channels,
  channel,
  language,
  preview,
  hasError,
  onChange,
}: RemindersPreviewProps) {
  return (
    <Wrapper title="Preview">
      <Flex gap={12} wrap className="choices">
        <Segmented<ReminderChannel>
          value={channel}
          options={channels.map((value) => ({ value, label: CHANNEL_LABELS[value] }))}
          onChange={(value) => onChange({ channel: value, language })}
        />
        <Segmented<CustomerLanguage>
          value={language}
          options={(Object.keys(LANGUAGE_LABELS) as CustomerLanguage[]).map((value) => ({
            value,
            label: LANGUAGE_LABELS[value],
          }))}
          onChange={(value) => onChange({ channel, language: value })}
        />
      </Flex>
      {hasError ? (
        <Alert type="error" showIcon title="The preview couldn’t be loaded." />
      ) : preview ? (
        <Card size="small" className="message">
          <p className="message-text" dir={preview.language === 'ur' ? 'rtl' : 'ltr'}>
            {preview.text}
          </p>
          <div className="message-note">
            {channel === 'voice'
              ? 'What the call will say, for an example booking.'
              : 'An example booking. Real reminders show the customer’s own booking.'}
          </div>
        </Card>
      ) : (
        <Skeleton active paragraph={{ rows: 2 }} />
      )}
    </Wrapper>
  );
}
