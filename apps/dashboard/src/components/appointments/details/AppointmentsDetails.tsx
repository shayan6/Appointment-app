import { useState } from 'react';
import { Button, Card, Descriptions, Input, Popconfirm, Space, Timeline, Typography } from 'antd';
import {
  availableActions,
  type AppointmentAction,
  type AppointmentDetail,
  type StatusChangeTarget,
} from '@appt/shared';
import { ACTION_LABELS, describeEvent } from '../../../utils/appointments';
import {
  formatDate,
  formatDateTime,
  formatPhone,
  formatPrice,
  formatTime,
} from '../../../utils/format';
import { localDateOf } from '../../../utils/local-date';
import { UiAppointmentStatusTag } from '../../ui/appointment-status-tag/UiAppointmentStatusTag';
import { UiReminderBadges } from '../../ui/reminder-badges/UiReminderBadges';
import { AppointmentsSlotPicker } from '../slot-picker/AppointmentsSlotPicker';
import { Wrapper } from './AppointmentsDetails.styles';

export interface AppointmentsDetailsProps {
  appointment: AppointmentDetail;
  today: string;
  busyAction: AppointmentAction | null;
  slotsRefreshKey: number;
  onStatusChange: (status: StatusChangeTarget, reason: string | null) => void;
  onReschedule: (startsAt: string) => void;
}

/** An appointment's details, the actions it allows, a reschedule panel, and its history. */
export function AppointmentsDetails({
  appointment,
  today,
  busyAction,
  slotsRefreshKey,
  onStatusChange,
  onReschedule,
}: AppointmentsDetailsProps) {
  const timeZone = appointment.timezone;
  const date = localDateOf(appointment.startsAt, timeZone);
  const actions = availableActions(
    { status: appointment.status, startsAt: new Date(appointment.startsAt) },
    new Date(),
  );
  const isBusy = busyAction !== null;
  const phoneDigits = appointment.customer.phone.replace(/\D/g, '');

  const [isRescheduling, setIsRescheduling] = useState(false);
  const [newStartsAt, setNewStartsAt] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  return (
    <Wrapper>
      <Descriptions
        className="details"
        column={1}
        size="small"
        bordered
        items={[
          {
            key: 'when',
            label: 'When',
            children: `${formatDate(date)}, ${formatTime(appointment.startsAt, timeZone)} – ${formatTime(appointment.endsAt, timeZone)}`,
          },
          {
            key: 'customer',
            label: 'Customer',
            children: (
              <Space orientation="vertical" size={0}>
                <Typography.Text strong>{appointment.customer.name}</Typography.Text>
                <Space size="middle" wrap>
                  <a href={`tel:${appointment.customer.phone}`}>
                    {formatPhone(appointment.customer.phone)}
                  </a>
                  <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noreferrer">
                    WhatsApp
                  </a>
                </Space>
              </Space>
            ),
          },
          { key: 'service', label: 'Service', children: appointment.service.name },
          { key: 'ref', label: 'Reference', children: appointment.refCode },
          { key: 'price', label: 'Price', children: formatPrice(appointment.price) },
          {
            key: 'status',
            label: 'Status',
            children: <UiAppointmentStatusTag status={appointment.status} />,
          },
          {
            key: 'reminders',
            label: 'Reminders',
            children: <UiReminderBadges reminders={appointment.reminders} />,
          },
          ...(appointment.notes
            ? [{ key: 'notes', label: 'Notes', children: appointment.notes }]
            : []),
          ...(appointment.cancelReason
            ? [{ key: 'reason', label: 'Why cancelled', children: appointment.cancelReason }]
            : []),
        ]}
      />

      {actions.length > 0 && !isRescheduling && (
        <Space className="actions" wrap>
          {actions.map((action) => {
            if (action === 'reschedule') {
              return (
                <Button key={action} disabled={isBusy} onClick={() => setIsRescheduling(true)}>
                  {ACTION_LABELS.reschedule}
                </Button>
              );
            }
            if (action === 'cancelled') {
              return (
                <Popconfirm
                  key={action}
                  title="Cancel this appointment?"
                  description={
                    <Space orientation="vertical" className="cancel-form">
                      <Input.TextArea
                        value={cancelReason}
                        onChange={(event) => setCancelReason(event.target.value)}
                        placeholder="Reason (optional)"
                        maxLength={300}
                        rows={2}
                        aria-label="Reason for cancelling"
                      />
                      <Typography.Text type="secondary">
                        The customer isn&apos;t messaged automatically yet. Let them know by phone
                        or WhatsApp.
                      </Typography.Text>
                    </Space>
                  }
                  okText="Cancel appointment"
                  okButtonProps={{ danger: true }}
                  cancelText="Keep it"
                  onConfirm={() => onStatusChange('cancelled', cancelReason.trim() || null)}
                >
                  <Button danger disabled={isBusy} loading={busyAction === 'cancelled'}>
                    {ACTION_LABELS.cancelled}
                  </Button>
                </Popconfirm>
              );
            }
            return (
              <Button
                key={action}
                type={action === 'completed' ? 'primary' : 'default'}
                disabled={isBusy}
                loading={busyAction === action}
                onClick={() => onStatusChange(action, null)}
              >
                {ACTION_LABELS[action]}
              </Button>
            );
          })}
        </Space>
      )}

      {isRescheduling && (
        <Card className="reschedule" size="small" title="Choose a new time">
          <AppointmentsSlotPicker
            serviceId={appointment.service.id}
            appointmentId={appointment.id}
            timeZone={timeZone}
            today={today}
            initialDate={date < today ? today : date}
            value={newStartsAt}
            onChange={setNewStartsAt}
            refreshKey={slotsRefreshKey}
          />
          <Typography.Paragraph type="secondary" className="reschedule-note">
            The customer isn&apos;t messaged automatically yet. Let them know the new time.
          </Typography.Paragraph>
          <Space>
            <Button
              type="primary"
              disabled={!newStartsAt}
              loading={busyAction === 'reschedule'}
              onClick={() => newStartsAt && onReschedule(newStartsAt)}
            >
              {newStartsAt
                ? `Move to ${formatDateTime(newStartsAt, timeZone)}`
                : 'Move appointment'}
            </Button>
            <Button disabled={isBusy} onClick={() => setIsRescheduling(false)}>
              Back
            </Button>
          </Space>
        </Card>
      )}

      <Typography.Title level={5} className="history-title">
        History
      </Typography.Title>
      <Timeline
        items={appointment.history.map((event, index) => ({
          key: `${event.at}-${index}`,
          content: (
            <>
              {describeEvent(event, timeZone)}
              <div className="history-time">{formatDateTime(event.at, timeZone)}</div>
            </>
          ),
        }))}
      />
    </Wrapper>
  );
}
