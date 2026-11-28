import { useEffect } from 'react';
import { Button, Form, Input, InputNumber, Space, Switch } from 'antd';
import type { OwnerService, ServiceInput } from '@appt/shared';
import { rupeesToMinor } from '../../../utils/format';
import { Wrapper } from './ServicesFormDrawer.styles';

interface ServiceFormValues {
  name: string;
  description?: string;
  durationMinutes: number;
  priceRupees: number;
  isActive: boolean;
}

export interface ServicesFormDrawerProps {
  /** The service to edit; null to add a new one */
  service: OwnerService | null;
  isOpen: boolean;
  isSaving: boolean;
  onSave: (service: ServiceInput) => void;
  onClose: () => void;
}

const NEW_SERVICE: ServiceFormValues = {
  name: '',
  description: '',
  durationMinutes: 30,
  priceRupees: 0,
  isActive: true,
};

/** Add or edit a service: name, description, duration in 5-minute steps, price in rupees. */
export function ServicesFormDrawer({
  service,
  isOpen,
  isSaving,
  onSave,
  onClose,
}: ServicesFormDrawerProps) {
  function handleFinish(values: ServiceFormValues) {
    onSave({
      name: values.name,
      description: values.description ?? null,
      durationMinutes: values.durationMinutes,
      priceMinor: rupeesToMinor(values.priceRupees),
      isActive: values.isActive,
    });
  }

  const [form] = Form.useForm<ServiceFormValues>();

  useEffect(() => {
    if (!isOpen) return;
    form.setFieldsValue(
      service
        ? {
            name: service.name,
            description: service.description ?? '',
            durationMinutes: service.durationMinutes,
            priceRupees: service.price.amountMinor / 100,
            isActive: service.isActive,
          }
        : NEW_SERVICE,
    );
  }, [isOpen, service, form]);

  return (
    <Wrapper
      title={service ? `Edit ${service.name}` : 'Add a service'}
      open={isOpen}
      onClose={onClose}
      size="default"
      forceRender
      extra={
        <Space>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" loading={isSaving} onClick={() => form.submit()}>
            Save
          </Button>
        </Space>
      }
    >
      <Form<ServiceFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={handleFinish}
        disabled={isSaving}
      >
        <Form.Item
          label="Name"
          name="name"
          rules={[{ required: true, whitespace: true, message: 'Please enter a name.' }]}
        >
          <Input maxLength={100} placeholder="e.g. Haircut" />
        </Form.Item>
        <Form.Item label="Description (optional)" name="description">
          <Input.TextArea maxLength={500} rows={3} placeholder="Shown to customers when booking" />
        </Form.Item>
        <Form.Item
          label="Duration"
          name="durationMinutes"
          extra="In steps of 5 minutes."
          rules={[
            { required: true, message: 'Please enter a duration.' },
            {
              validator: (_, value: number | null) =>
                value && value % 5 === 0
                  ? Promise.resolve()
                  : Promise.reject(new Error('Use steps of 5 minutes, e.g. 30 or 45.')),
            },
          ]}
        >
          <InputNumber className="duration-input" min={5} max={720} step={5} suffix="min" />
        </Form.Item>
        <Form.Item
          label="Price"
          name="priceRupees"
          extra="0 for a free service."
          rules={[{ required: true, message: 'Please enter a price.' }]}
        >
          <InputNumber className="price-input" min={0} max={1_000_000} step={100} prefix="Rs" />
        </Form.Item>
        <Form.Item label="Show on the booking page" name="isActive" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Wrapper>
  );
}
