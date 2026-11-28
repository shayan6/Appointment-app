import { Button, Card, Flex, Form, Space, Switch, TimePicker, Typography } from 'antd';
import { CopyOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { WEEKDAY_NAMES, timeOfDay, type OpeningHoursFormDay } from '../../../utils/opening-hours';
import { Wrapper } from './OpeningHoursForm.styles';

export interface OpeningHoursFormValues {
  days: OpeningHoursFormDay[];
}

export interface OpeningHoursFormProps {
  initialDays: OpeningHoursFormDay[];
  isSaving: boolean;
  onSave: (days: OpeningHoursFormDay[]) => void;
}

/** Up to this many open periods a day, e.g. morning and afternoon around a lunch break. */
const MAX_RANGES = 4;

/**
 * The week, one row per day: open or closed, and one or more time ranges.
 * A gap between two ranges is a break.
 */
export function OpeningHoursForm({ initialDays, isSaving, onSave }: OpeningHoursFormProps) {
  function copyMondayToAll() {
    const days = form.getFieldValue('days') as OpeningHoursFormDay[];
    const monday = days[0];
    if (!monday) return;
    form.setFieldValue(
      'days',
      days.map((day) => ({
        ...day,
        isOpen: monday.isOpen,
        ranges: monday.ranges.map(([from, to]) => [from.clone(), to.clone()]),
      })),
    );
  }

  const [form] = Form.useForm<OpeningHoursFormValues>();

  return (
    <Wrapper
      form={form}
      initialValues={{ days: initialDays }}
      onFinish={(values) => onSave(values.days)}
      disabled={isSaving}
    >
      <Card
        title="Weekly hours"
        extra={
          <Button icon={<CopyOutlined />} onClick={copyMondayToAll}>
            Copy Monday to all days
          </Button>
        }
      >
        <Form.List name="days">
          {(dayFields) =>
            dayFields.map((dayField, index) => (
              <Flex key={dayField.key} className="day-row" gap={16} wrap align="flex-start">
                <Flex className="day-label" align="center" gap={12}>
                  <Form.Item name={[dayField.name, 'isOpen']} valuePropName="checked" noStyle>
                    <Switch aria-label={`${WEEKDAY_NAMES[index]} open`} />
                  </Form.Item>
                  <Typography.Text strong>{WEEKDAY_NAMES[index]}</Typography.Text>
                </Flex>
                <Form.Item noStyle dependencies={[['days', dayField.name, 'isOpen']]}>
                  {() =>
                    form.getFieldValue(['days', dayField.name, 'isOpen']) ? (
                      <Form.List name={[dayField.name, 'ranges']}>
                        {(rangeFields, { add, remove }) => (
                          <Space orientation="vertical" size={8}>
                            {rangeFields.map((rangeField) => (
                              <Space key={rangeField.key} align="start">
                                <Form.Item
                                  className="time-range"
                                  name={rangeField.name}
                                  rules={[{ required: true, message: 'Choose the times.' }]}
                                >
                                  <TimePicker.RangePicker
                                    format="HH:mm"
                                    minuteStep={5}
                                    needConfirm={false}
                                    order
                                  />
                                </Form.Item>
                                {rangeFields.length > 1 && (
                                  <Button
                                    type="text"
                                    icon={<DeleteOutlined />}
                                    aria-label="Remove these times"
                                    onClick={() => remove(rangeField.name)}
                                  />
                                )}
                              </Space>
                            ))}
                            {rangeFields.length < MAX_RANGES && (
                              <Button
                                className="add-times"
                                type="link"
                                icon={<PlusOutlined />}
                                onClick={() => add([timeOfDay('14:00'), timeOfDay('18:00')])}
                              >
                                Add times (e.g. after a break)
                              </Button>
                            )}
                          </Space>
                        )}
                      </Form.List>
                    ) : (
                      <Typography.Text className="closed-text" type="secondary">
                        Closed
                      </Typography.Text>
                    )
                  }
                </Form.Item>
              </Flex>
            ))
          }
        </Form.List>
      </Card>
      <Button className="save-button" type="primary" htmlType="submit" loading={isSaving}>
        Save opening hours
      </Button>
    </Wrapper>
  );
}
