import { Button, DatePicker, Form, Input } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import type { TimeOffInput } from '@appt/shared';
import { Wrapper } from './DaysOffForm.styles';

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
    <Wrapper title="Add days off">
      <Form<DaysOffFormValues>
        form={form}
        layout="inline"
        onFinish={(values) => void handleFinish(values)}
        disabled={isSaving}
      >
        <Form.Item name="dates" rules={[{ required: true, message: 'Choose the days.' }]}>
          <DatePicker.RangePicker
            format="ddd, D MMM YYYY"
            disabledDate={(date) => date.isBefore(dayjs(), 'day')}
            placeholder={['First day', 'Last day']}
          />
        </Form.Item>
        <Form.Item name="reason">
          <Input
            className="reason-input"
            placeholder="Reason (optional), e.g. Eid"
            maxLength={200}
          />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={isSaving}>
            Add
          </Button>
        </Form.Item>
      </Form>
    </Wrapper>
  );
}
