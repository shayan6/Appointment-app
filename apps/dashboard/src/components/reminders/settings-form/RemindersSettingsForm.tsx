import { Alert, Button, Card, Form, Radio, Switch } from 'antd';
import type {
  CustomerLanguage,
  ReminderChannel,
  ReminderSendTime,
  ReminderSettings,
  UpdateReminderSettingsRequest,
} from '@appt/shared';
import { CHANNEL_LABELS } from '../../../utils/appointments';
import { LANGUAGE_LABELS, SEND_TIME_LABELS, SEND_TIME_ORDER } from '../../../utils/reminders';
import { Wrapper } from './RemindersSettingsForm.styles';

export interface RemindersSettingsFormValues {
  channels: Partial<Record<ReminderChannel, boolean>>;
  sendTime: ReminderSendTime;
  messageLanguage: CustomerLanguage;
}

export interface RemindersSettingsFormProps {
  settings: ReminderSettings;
  isSaving: boolean;
  onSave: (settings: UpdateReminderSettingsRequest) => void;
}

/** Notes shown under a channel's switch. */
const CHANNEL_NOTES: Partial<Record<ReminderChannel, string>> = {
  voice: 'Automated calls in Urdu aren’t placed yet; they come in a later update.',
};

/** Which reminders customers can choose, when they go out, and the language for messages. */
export function RemindersSettingsForm({ settings, isSaving, onSave }: RemindersSettingsFormProps) {
  function handleFinish(values: RemindersSettingsFormValues) {
    onSave({
      channels: settings.channels
        .map(({ channel }) => channel)
        .filter((channel) => values.channels[channel]),
      sendTime: values.sendTime,
      messageLanguage: values.messageLanguage,
    });
  }

  const [form] = Form.useForm<RemindersSettingsFormValues>();

  return (
    <Wrapper
      form={form}
      layout="vertical"
      initialValues={{
        channels: Object.fromEntries(settings.channels.map(({ channel, isOn }) => [channel, isOn])),
        sendTime: settings.sendTime,
        messageLanguage: settings.messageLanguage,
      }}
      onFinish={handleFinish}
      disabled={isSaving}
    >
      <Card title="Reminder settings">
        <Form.Item label="Reminders customers can choose">
          {settings.channels.length === 0 ? (
            <Alert
              type="info"
              showIcon
              title="Reminders aren’t switched on for your business. Please contact us to add them."
            />
          ) : (
            settings.channels.map(({ channel }) => (
              <div key={channel} className="channel">
                <Form.Item name={['channels', channel]} valuePropName="checked" noStyle>
                  <Switch aria-label={CHANNEL_LABELS[channel]} />
                </Form.Item>
                <span className="channel-label">{CHANNEL_LABELS[channel]}</span>
                {CHANNEL_NOTES[channel] && (
                  <div className="channel-note">{CHANNEL_NOTES[channel]}</div>
                )}
              </div>
            ))
          )}
        </Form.Item>
        <Form.Item
          label="When reminders go out"
          name="sendTime"
          extra="In your time zone, and only between 08:00 and 21:00. Changing it also moves reminders already set."
        >
          <Radio.Group
            options={SEND_TIME_ORDER.map((value) => ({ value, label: SEND_TIME_LABELS[value] }))}
          />
        </Form.Item>
        <Form.Item
          label="Language for messages"
          name="messageLanguage"
          extra="For bookings you add here. Customers who book online get messages in the language they booked in."
        >
          <Radio.Group
            options={(Object.keys(LANGUAGE_LABELS) as CustomerLanguage[]).map((value) => ({
              value,
              label: LANGUAGE_LABELS[value],
            }))}
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={isSaving}>
          Save
        </Button>
      </Card>
    </Wrapper>
  );
}
