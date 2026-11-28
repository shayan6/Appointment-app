import { Alert, Button, Card, Form, Input, Select } from 'antd';
import type { BusinessProfile, UpdateBusinessRequest } from '@appt/shared';
import { bookingLinkBase } from '../../utils/booking-link';

interface BusinessFormValues {
  name: string;
  slug: string;
  timezone: string;
  address?: string;
  phone?: string;
  logoUrl?: string;
}

export interface BusinessFormProps {
  business: BusinessProfile;
  /** Show the logo field (custom branding) */
  canBrand: boolean;
  isSaving: boolean;
  onSave: (details: UpdateBusinessRequest) => void;
}

const TIME_ZONES = Intl.supportedValuesOf('timeZone').map((zone) => ({ value: zone, label: zone }));

/** The business's name, booking link, time zone and contact details. */
export function BusinessForm({ business, canBrand, isSaving, onSave }: BusinessFormProps) {
  function handleFinish(values: BusinessFormValues) {
    onSave({
      name: values.name,
      slug: values.slug,
      timezone: values.timezone,
      address: values.address ?? null,
      phone: values.phone ?? null,
      // Leave the logo alone unless the field is shown
      ...(canBrand ? { logoUrl: values.logoUrl ?? null } : {}),
    });
  }

  const [form] = Form.useForm<BusinessFormValues>();
  const slug = Form.useWatch('slug', form);

  return (
    <Form<BusinessFormValues>
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{
        name: business.name,
        slug: business.slug,
        timezone: business.timezone,
        address: business.address ?? '',
        phone: business.phone ?? '',
        logoUrl: business.logoUrl ?? '',
      }}
      onFinish={handleFinish}
      disabled={isSaving}
      style={{ maxWidth: 560 }}
    >
      <Card title="Business details">
        <Form.Item
          label="Business name"
          name="name"
          rules={[{ required: true, whitespace: true, message: 'Please enter the name.' }]}
        >
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item
          label="Booking link"
          name="slug"
          extra="Lowercase letters, numbers and hyphens."
          normalize={(value: string) => value.toLowerCase()}
          rules={[
            { required: true, message: 'Please enter a link name.' },
            {
              pattern: /^[a-z0-9]+(-[a-z0-9]+)*$/,
              message: 'Use lowercase letters, numbers and single hyphens, e.g. city-clinic.',
            },
          ]}
        >
          <Input
            prefix={<span style={{ color: 'rgba(0,0,0,0.45)' }}>{bookingLinkBase()}</span>}
            maxLength={63}
          />
        </Form.Item>
        {slug && slug !== business.slug && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 24 }}
            title="Changing the link breaks links and QR codes you've already shared."
          />
        )}
        <Form.Item
          label="Time zone"
          name="timezone"
          extra="Opening hours and bookings use this time zone."
        >
          <Select showSearch options={TIME_ZONES} />
        </Form.Item>
        <Form.Item
          label="Address (optional)"
          name="address"
          extra="Shown to customers and in calendar invites."
        >
          <Input.TextArea maxLength={300} rows={2} />
        </Form.Item>
        <Form.Item label="Contact phone (optional)" name="phone">
          <Input maxLength={30} inputMode="tel" />
        </Form.Item>
        {canBrand && (
          <Form.Item
            label="Logo (optional)"
            name="logoUrl"
            extra="A link to your logo image, starting with https://. Shown on your booking page."
            rules={[{ type: 'url', message: 'Use a full link, e.g. https://example.pk/logo.png' }]}
          >
            <Input maxLength={500} placeholder="https://" />
          </Form.Item>
        )}
        <Button type="primary" htmlType="submit" loading={isSaving}>
          Save
        </Button>
      </Card>
    </Form>
  );
}
