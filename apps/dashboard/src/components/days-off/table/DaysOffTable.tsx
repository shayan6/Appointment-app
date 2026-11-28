import { Button, Popconfirm, Table, type TableProps } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import type { TimeOffEntry } from '@appt/shared';
import { formatDate } from '../../../utils/format';
import { Wrapper } from './DaysOffTable.styles';

export interface DaysOffTableProps {
  daysOff: TimeOffEntry[];
  isLoading: boolean;
  onDelete: (timeOff: TimeOffEntry) => void;
}

function describeDays(timeOff: TimeOffEntry): string {
  if (timeOff.startDate === timeOff.endDate) return formatDate(timeOff.startDate);
  return `${formatDate(timeOff.startDate)} – ${formatDate(timeOff.endDate)}`;
}

/** Upcoming closures in a card, soonest first. */
export function DaysOffTable({ daysOff, isLoading, onDelete }: DaysOffTableProps) {
  const columns: TableProps<TimeOffEntry>['columns'] = [
    { key: 'days', title: 'Closed', render: (_, timeOff) => describeDays(timeOff) },
    { key: 'reason', title: 'Reason', render: (_, timeOff) => timeOff.reason ?? '—' },
    {
      key: 'actions',
      title: '',
      align: 'end',
      render: (_, timeOff) => (
        <Popconfirm
          title="Remove these days off?"
          description="Customers can book these days again."
          okText="Remove"
          onConfirm={() => onDelete(timeOff)}
        >
          <Button icon={<DeleteOutlined />} aria-label={`Remove ${describeDays(timeOff)}`} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <Wrapper>
      <Table<TimeOffEntry>
        rowKey="id"
        columns={columns}
        dataSource={daysOff}
        loading={isLoading}
        pagination={false}
        locale={{ emptyText: 'No days off planned.' }}
      />
    </Wrapper>
  );
}
