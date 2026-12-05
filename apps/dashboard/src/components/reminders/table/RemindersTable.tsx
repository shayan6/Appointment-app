import { Badge, Button, Table, Tooltip, Typography, type TableProps } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import type { DayReminder } from '@appt/shared';
import { CHANNEL_LABELS, reminderDisplay } from '../../../utils/appointments';
import { formatDateTime, formatPhone, formatTime } from '../../../utils/format';
import { Wrapper } from './RemindersTable.styles';

export interface RemindersTableProps {
  reminders: DayReminder[];
  timeZone: string;
  isLoading: boolean;
  /** The reminder being retried, if any */
  retryingId: string | null;
  onRetry: (reminder: DayReminder) => void;
}

/** When a reminder went out, or when it's due, as the owner needs to know it. */
function describeTiming(reminder: DayReminder, timeZone: string): string {
  if (reminder.sentAt) return `Sent ${formatDateTime(reminder.sentAt, timeZone)}`;
  if (reminder.status === 'scheduled') return `Due ${formatDateTime(reminder.sendAt, timeZone)}`;
  return '—';
}

/** A day's reminders, one row per appointment and channel, with a retry for failed ones. */
export function RemindersTable({
  reminders,
  timeZone,
  isLoading,
  retryingId,
  onRetry,
}: RemindersTableProps) {
  const columns: TableProps<DayReminder>['columns'] = [
    {
      key: 'time',
      title: 'Appointment',
      render: (_, reminder) => formatTime(reminder.appointment.startsAt, timeZone),
    },
    {
      key: 'customer',
      title: 'Customer',
      render: (_, { appointment }) => (
        <>
          <div>{appointment.customerName}</div>
          <Typography.Text type="secondary" className="phone">
            {formatPhone(appointment.customerPhone)}
          </Typography.Text>
        </>
      ),
    },
    { key: 'service', title: 'Service', render: (_, { appointment }) => appointment.serviceName },
    { key: 'channel', title: 'Channel', render: (_, reminder) => CHANNEL_LABELS[reminder.channel] },
    {
      key: 'status',
      title: 'Status',
      render: (_, reminder) => {
        const { label, badge } = reminderDisplay(reminder.status);
        const status = <Badge status={badge} text={label} />;
        return reminder.lastError ? <Tooltip title={reminder.lastError}>{status}</Tooltip> : status;
      },
    },
    { key: 'timing', title: 'Sent / due', render: (_, r) => describeTiming(r, timeZone) },
    {
      key: 'actions',
      title: '',
      align: 'end',
      render: (_, reminder) =>
        reminder.status === 'failed' && (
          <Button
            icon={<ReloadOutlined />}
            loading={retryingId === reminder.id}
            onClick={() => onRetry(reminder)}
          >
            Retry
          </Button>
        ),
    },
  ];

  return (
    <Wrapper>
      <Table<DayReminder>
        rowKey="id"
        columns={columns}
        dataSource={reminders}
        loading={isLoading}
        pagination={false}
        locale={{ emptyText: 'No reminders for this day.' }}
      />
    </Wrapper>
  );
}
