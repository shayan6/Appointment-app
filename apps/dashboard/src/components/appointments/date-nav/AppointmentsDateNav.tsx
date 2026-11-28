import { Button, DatePicker, Space, Tooltip } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { shiftDate } from '../../../utils/local-date';

export interface AppointmentsDateNavProps {
  /** The day shown, "2026-12-01" */
  date: string;
  /** Today at the business */
  today: string;
  onChange: (date: string) => void;
}

/** Previous day, today, next day, and a calendar to jump to any day. */
export function AppointmentsDateNav({ date, today, onChange }: AppointmentsDateNavProps) {
  return (
    <Space wrap>
      <Space.Compact>
        <Tooltip title="Previous day">
          <Button
            icon={<LeftOutlined />}
            aria-label="Previous day"
            onClick={() => onChange(shiftDate(date, -1))}
          />
        </Tooltip>
        <Button onClick={() => onChange(today)} disabled={date === today}>
          Today
        </Button>
        <Tooltip title="Next day">
          <Button
            icon={<RightOutlined />}
            aria-label="Next day"
            onClick={() => onChange(shiftDate(date, 1))}
          />
        </Tooltip>
      </Space.Compact>
      <DatePicker
        value={dayjs(date)}
        format="ddd, D MMM YYYY"
        allowClear={false}
        aria-label="Choose a day"
        onChange={(value) => {
          if (value) onChange(value.format('YYYY-MM-DD'));
        }}
      />
    </Space>
  );
}
