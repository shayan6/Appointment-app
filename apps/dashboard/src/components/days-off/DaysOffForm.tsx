import { Button, Card, DatePicker, Form, Input } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import type { TimeOffInput } from '@appt/shared';

interface DaysOffFormValues {
  dates: [Dayjs, Dayjs];
  reason?: string;
}

export interface DaysOffFormProps {
  isSaving: boolean;
  onAdd: (timeOff: TimeOffInput) => Promise<boolean>;
}

/** Add a closure: first and last day (both included) and an optional reason. */
export function DaysOffForm({ isSaving, onAdd }: DaysOffFormProps) {
  async function handleFinish(values: DaysOffFormValues) {
    const added = await onAdd({
      startDate: values.dates[0].format('YYYY-MM-DD'),
      endDate: values.dates[1].format('YYYY-MM-DD'),
      reason: values.reason ?? null,
    });
    if (added) form.resetFields();
  }

  const [form] = Form.useForm<DaysOffFormValues>();

  return (
    <Card title="Add days off" style={{ marginBottom: 24 }}>
      <Form<DaysOffFormValues>
        form={form}
        layout="inline"
        onFinish={(values) => void handleFinish(values)}
        disabled={isSaving}
        style={{ rowGap: 12 }}
      >
        <Form.Item name="dates" rules={[{ required: true, message: 'Choose the days.' }]}>
          <DatePicker.RangePicker
            format="ddd, D MMM YYYY"
            disabledDate={(date) => date.isBefore(dayjs(), 'day')}
            placeholder={['First day', 'Last day']}
          />
        </Form.Item>
        <Form.Item name="reason">
          <Input placeholder="Reason (optional), e.g. Eid" maxLength={200} style={{ width: 240 }} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={isSaving}>
            Add
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}
