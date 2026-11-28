import { Button, Popconfirm, Space, Table, Tag, type TableProps } from 'antd';
import { DeleteOutlined, EditOutlined } from '@ant-design/icons';
import type { OwnerService } from '@appt/shared';
import { formatDuration, formatPrice } from '../../../utils/format';
import { Wrapper } from './ServicesTable.styles';

export interface ServicesTableProps {
  services: OwnerService[];
  isLoading: boolean;
  onEdit: (service: OwnerService) => void;
  onDelete: (service: OwnerService) => void;
}

/** The business's services in a card, in booking-page order, with edit and delete. */
export function ServicesTable({ services, isLoading, onEdit, onDelete }: ServicesTableProps) {
  const columns: TableProps<OwnerService>['columns'] = [
    {
      key: 'name',
      title: 'Service',
      render: (_, service) => (
        <>
          <div className="service-name">{service.name}</div>
          {service.description && <div className="service-description">{service.description}</div>}
        </>
      ),
    },
    {
      key: 'duration',
      title: 'Duration',
      render: (_, service) => formatDuration(service.durationMinutes),
    },
    { key: 'price', title: 'Price', render: (_, service) => formatPrice(service.price) },
    {
      key: 'status',
      title: 'Booking page',
      render: (_, service) =>
        service.isActive ? <Tag color="green">Shown</Tag> : <Tag>Hidden</Tag>,
    },
    {
      key: 'actions',
      title: '',
      align: 'end',
      render: (_, service) => (
        <Space>
          <Button
            icon={<EditOutlined />}
            aria-label={`Edit ${service.name}`}
            onClick={() => onEdit(service)}
          />
          <Popconfirm
            title={`Delete ${service.name}?`}
            description="A service with bookings is hidden instead, so its bookings stay."
            okText="Delete"
            okButtonProps={{ danger: true }}
            onConfirm={() => onDelete(service)}
          >
            <Button danger icon={<DeleteOutlined />} aria-label={`Delete ${service.name}`} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Wrapper>
      <Table<OwnerService>
        rowKey="id"
        columns={columns}
        dataSource={services}
        loading={isLoading}
        pagination={false}
        locale={{ emptyText: 'No services yet. Add the first one customers can book.' }}
      />
    </Wrapper>
  );
}
