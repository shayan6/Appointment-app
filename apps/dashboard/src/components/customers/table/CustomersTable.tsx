import { Button, Table, type TableProps } from 'antd';
import type { CustomerSummary } from '@appt/shared';
import { formatDateTime, formatPhone } from '../../../utils/format';
import { Wrapper } from './CustomersTable.styles';

export interface CustomersTableProps {
  customers: CustomerSummary[];
  timeZone: string;
  isLoading: boolean;
  /** Shown when nothing matches */
  emptyText: string;
  onOpen: (customer: CustomerSummary) => void;
}

/** Customers with their number of bookings, last visit and next appointment. */
export function CustomersTable({
  customers,
  timeZone,
  isLoading,
  emptyText,
  onOpen,
}: CustomersTableProps) {
  const columns: TableProps<CustomerSummary>['columns'] = [
    {
      key: 'name',
      title: 'Name',
      render: (_, customer) => (
        <Button
          type="link"
          className="customer-name"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(customer);
          }}
        >
          {customer.name}
        </Button>
      ),
    },
    { key: 'phone', title: 'Phone', render: (_, customer) => formatPhone(customer.phone) },
    { key: 'count', title: 'Bookings', dataIndex: 'appointmentCount', align: 'right', width: 100 },
    {
      key: 'last',
      title: 'Last visit',
      responsive: ['md'],
      render: (_, customer) =>
        customer.lastVisitAt ? formatDateTime(customer.lastVisitAt, timeZone) : '–',
    },
    {
      key: 'next',
      title: 'Next appointment',
      render: (_, customer) =>
        customer.nextAppointmentAt ? formatDateTime(customer.nextAppointmentAt, timeZone) : '–',
    },
  ];

  return (
    <Wrapper>
      <Table<CustomerSummary>
        rowKey="id"
        columns={columns}
        dataSource={customers}
        loading={isLoading}
        pagination={false}
        scroll={{ x: 'max-content' }}
        rowClassName="customer-row"
        onRow={(customer) => ({ onClick: () => onOpen(customer) })}
        locale={{ emptyText }}
      />
    </Wrapper>
  );
}
