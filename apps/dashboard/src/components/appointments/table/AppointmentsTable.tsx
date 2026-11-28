import { Button, Table, Typography, type TableProps } from 'antd';
import type { OwnerAppointment } from '@appt/shared';
import { UiAppointmentStatusTag } from '../../ui/appointment-status-tag/UiAppointmentStatusTag';
import { UiReminderBadges } from '../../ui/reminder-badges/UiReminderBadges';
import { formatPhone, formatTime } from '../../../utils/format';
import { Wrapper } from './AppointmentsTable.styles';

export interface AppointmentsTableProps {
  appointments: OwnerAppointment[];
  timeZone: string;
  isLoading: boolean;
  onOpen: (appointment: OwnerAppointment) => void;
}

/** The day's appointments: time, customer, service, status and reminders. A row opens its details. */
export function AppointmentsTable({
  appointments,
  timeZone,
  isLoading,
  onOpen,
}: AppointmentsTableProps) {
  const columns: TableProps<OwnerAppointment>['columns'] = [
    {
      key: 'time',
      title: 'Time',
      width: 120,
      render: (_, appointment) => (
        <>
          <Typography.Text strong>{formatTime(appointment.startsAt, timeZone)}</Typography.Text>
          <div className="secondary-line">to {formatTime(appointment.endsAt, timeZone)}</div>
        </>
      ),
    },
    {
      key: 'customer',
      title: 'Customer',
      render: (_, appointment) => (
        <>
          <Button
            type="link"
            className="customer-name"
            onClick={(event) => {
              // The row opens it too; one click should open it once.
              event.stopPropagation();
              onOpen(appointment);
            }}
          >
            {appointment.customer.name}
          </Button>
          <div className="secondary-line">{formatPhone(appointment.customer.phone)}</div>
        </>
      ),
    },
    {
      key: 'service',
      title: 'Service',
      render: (_, appointment) => (
        <>
          {appointment.service.name}
          <div className="secondary-line">{appointment.refCode}</div>
        </>
      ),
    },
    {
      key: 'status',
      title: 'Status',
      width: 120,
      render: (_, appointment) => <UiAppointmentStatusTag status={appointment.status} />,
    },
    {
      key: 'reminders',
      title: 'Reminders',
      responsive: ['md'],
      render: (_, appointment) => <UiReminderBadges reminders={appointment.reminders} />,
    },
  ];

  return (
    <Wrapper>
      <Table<OwnerAppointment>
        rowKey="id"
        columns={columns}
        dataSource={appointments}
        loading={isLoading}
        pagination={false}
        scroll={{ x: 'max-content' }}
        rowClassName={(appointment) =>
          appointment.status === 'cancelled' ? 'appointment-row is-cancelled' : 'appointment-row'
        }
        onRow={(appointment) => ({ onClick: () => onOpen(appointment) })}
        locale={{ emptyText: 'No appointments on this day.' }}
      />
    </Wrapper>
  );
}
