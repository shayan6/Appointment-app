import { Descriptions, List, Space, Typography } from 'antd';
import { Link } from 'react-router';
import type { CustomerDetail, OwnerAppointment } from '@appt/shared';
import { formatDateTime, formatPhone } from '../../../utils/format';
import { localDateOf } from '../../../utils/local-date';
import { UiAppointmentStatusTag } from '../../ui/appointment-status-tag/UiAppointmentStatusTag';
import { Wrapper } from './CustomersDetails.styles';

export interface CustomersDetailsProps {
  detail: CustomerDetail;
}

/** A customer's contact details, and their upcoming and past appointments. */
export function CustomersDetails({ detail }: CustomersDetailsProps) {
  const now = Date.now();
  const upcoming = detail.appointments
    .filter((a) => a.status === 'confirmed' && new Date(a.endsAt).getTime() > now)
    .reverse();
  const past = detail.appointments.filter((a) => !upcoming.includes(a));
  const { customer, timezone } = detail;
  const phoneDigits = customer.phone.replace(/\D/g, '');

  function renderAppointment(appointment: OwnerAppointment) {
    const date = localDateOf(appointment.startsAt, timezone);
    return (
      <List.Item
        extra={<UiAppointmentStatusTag status={appointment.status} />}
        actions={[
          <Link key="open" to={`/appointments?date=${date}&appointment=${appointment.id}`}>
            Open
          </Link>,
        ]}
      >
        <List.Item.Meta
          title={formatDateTime(appointment.startsAt, timezone)}
          description={`${appointment.service.name} · ${appointment.refCode}`}
        />
      </List.Item>
    );
  }

  return (
    <Wrapper>
      <Descriptions
        column={1}
        size="small"
        bordered
        items={[
          {
            key: 'phone',
            label: 'Phone',
            children: (
              <Space size="middle" wrap>
                <a href={`tel:${customer.phone}`}>{formatPhone(customer.phone)}</a>
                <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noreferrer">
                  WhatsApp
                </a>
              </Space>
            ),
          },
          { key: 'count', label: 'Bookings', children: customer.appointmentCount },
          {
            key: 'last',
            label: 'Last visit',
            children: customer.lastVisitAt ? formatDateTime(customer.lastVisitAt, timezone) : '–',
          },
        ]}
      />
      <Typography.Title level={5} className="section-title">
        Upcoming
      </Typography.Title>
      <List
        dataSource={upcoming}
        rowKey="id"
        renderItem={renderAppointment}
        locale={{ emptyText: 'Nothing booked.' }}
      />
      <Typography.Title level={5} className="section-title">
        Past and cancelled
      </Typography.Title>
      <List
        dataSource={past}
        rowKey="id"
        renderItem={renderAppointment}
        locale={{ emptyText: 'No past appointments.' }}
      />
    </Wrapper>
  );
}
