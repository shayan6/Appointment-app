import { Badge, Typography } from 'antd';
import type { AppointmentReminder } from '@appt/shared';
import { CHANNEL_LABELS, reminderDisplay } from '../../../utils/appointments';
import { Wrapper } from './UiReminderBadges.styles';

export interface UiReminderBadgesProps {
  reminders: AppointmentReminder[];
}

/** Each reminder the customer chose, with how far it has got: "WhatsApp · Not scheduled". */
export function UiReminderBadges({ reminders }: UiReminderBadgesProps) {
  if (reminders.length === 0) return <Typography.Text type="secondary">None</Typography.Text>;

  return (
    <Wrapper vertical gap={2}>
      {reminders.map((reminder) => {
        const { label, badge } = reminderDisplay(reminder.status);
        return (
          <Badge
            key={reminder.channel}
            status={badge}
            text={`${CHANNEL_LABELS[reminder.channel]} · ${label}`}
          />
        );
      })}
    </Wrapper>
  );
}
