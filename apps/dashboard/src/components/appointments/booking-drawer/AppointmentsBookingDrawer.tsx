import { useState } from 'react';
import { AutoComplete, Button, Checkbox, Form, Input, Select, Space } from 'antd';
import type { ManualBookingRequest, OwnerService, ReminderChannel } from '@appt/shared';
import { useApiData } from '../../../hooks/useApiData';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import * as customersService from '../../../services/customers.service';
import { CHANNEL_LABELS } from '../../../utils/appointments';
import { formatDuration, formatPhone, formatPrice } from '../../../utils/format';
import { AppointmentsSlotPicker } from '../slot-picker/AppointmentsSlotPicker';
import { Wrapper } from './AppointmentsBookingDrawer.styles';

export interface AppointmentsBookingFormValues {
  serviceId?: string;
  startsAt?: string | null;
  phone?: string;
  name?: string;
  reminderChannels: ReminderChannel[];
  notes?: string;
}

export interface AppointmentsBookingDrawerProps {
  isOpen: boolean;
  /** Services that can be booked (hidden ones are left out) */
  services: OwnerService[];
  timeZone: string;
  today: string;
  /** The day the slot picker starts on: the day the owner is looking at */
  initialDate: string;
  /** Reminder channels switched on for the business */
  reminderChannels: ReminderChannel[];
  isSaving: boolean;
  /** Bump to reload the slots, e.g. after "just booked" */
  slotsRefreshKey: number;
  onSave: (booking: ManualBookingRequest) => void;
  onClose: () => void;
}

/** Fewer characters would match almost every customer. */
const MIN_SEARCH_LENGTH = 3;

/** The form values as the API's request. Pure, so it's easy to test. */
export function toManualBooking(values: AppointmentsBookingFormValues): ManualBookingRequest {
  return {
    serviceId: values.serviceId ?? '',
    startsAt: values.startsAt ?? '',
    name: values.name?.trim() ?? '',
    phone: values.phone?.trim() ?? '',
    reminderChannels: values.reminderChannels,
    notes: values.notes?.trim() || null,
  };
}

/** A booking taken by phone or for a walk-in: service, time, customer, reminders and notes. */
export function AppointmentsBookingDrawer({
  isOpen,
  services,
  timeZone,
  today,
  initialDate,
  reminderChannels,
  isSaving,
  slotsRefreshKey,
  onSave,
  onClose,
}: AppointmentsBookingDrawerProps) {
  const initialValues: AppointmentsBookingFormValues = {
    serviceId: services.length === 1 ? services[0]?.id : undefined,
    startsAt: null,
    reminderChannels: [],
  };

  function loadSuggestions(signal: AbortSignal) {
    if (search.trim().length < MIN_SEARCH_LENGTH) return Promise.resolve(null);
    return customersService.searchCustomers(search, signal);
  }

  // Options are keyed by phone number, which is unique per customer, so the field shows the number.
  function handlePickCustomer(phone: string) {
    const customer = suggestions.find((c) => formatPhone(c.phone) === phone);
    if (customer) form.setFieldsValue({ phone, name: customer.name });
  }

  const [form] = Form.useForm<AppointmentsBookingFormValues>();
  const serviceId = Form.useWatch('serviceId', form) ?? null;
  const [phoneText, setPhoneText] = useState('');
  const search = useDebouncedValue(phoneText);
  const { state: suggestionsState } = useApiData(loadSuggestions, [search]);
  const suggestions =
    suggestionsState.status === 'ready' ? (suggestionsState.data?.customers ?? []) : [];

  return (
    <Wrapper
      title="New booking"
      open={isOpen}
      onClose={onClose}
      size="large"
      destroyOnHidden
      extra={
        <Space>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" loading={isSaving} onClick={() => form.submit()}>
            Book
          </Button>
        </Space>
      }
    >
      <Form<AppointmentsBookingFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={initialValues}
        disabled={isSaving}
        onValuesChange={(changed: Partial<AppointmentsBookingFormValues>) => {
          // A time chosen for one service may not fit another.
          if ('serviceId' in changed) form.setFieldValue('startsAt', null);
        }}
        onFinish={(values) => onSave(toManualBooking(values))}
      >
        <Form.Item
          label="Service"
          name="serviceId"
          rules={[{ required: true, message: 'Choose a service.' }]}
        >
          <Select
            placeholder="Choose a service"
            options={services.map((service) => ({
              value: service.id,
              label: `${service.name} · ${formatDuration(service.durationMinutes)} · ${formatPrice(service.price)}`,
            }))}
          />
        </Form.Item>
        <Form.Item
          label="Time"
          name="startsAt"
          rules={[{ required: true, message: 'Choose a time.' }]}
        >
          <AppointmentsSlotPicker
            serviceId={serviceId}
            timeZone={timeZone}
            today={today}
            initialDate={initialDate < today ? today : initialDate}
            refreshKey={slotsRefreshKey}
          />
        </Form.Item>
        <Form.Item
          label="Phone"
          name="phone"
          extra="Start typing to find a customer who has booked before."
          rules={[{ required: true, whitespace: true, message: 'Please enter a phone number.' }]}
        >
          <AutoComplete
            className="phone-input"
            placeholder="0300 1234567"
            onSearch={setPhoneText}
            onSelect={(phone: string) => handlePickCustomer(phone)}
            options={suggestions.map((customer) => ({
              value: formatPhone(customer.phone),
              label: `${customer.name} · ${formatPhone(customer.phone)}`,
            }))}
          >
            <Input inputMode="tel" maxLength={30} autoComplete="off" />
          </AutoComplete>
        </Form.Item>
        <Form.Item
          label="Name"
          name="name"
          rules={[{ required: true, whitespace: true, message: 'Please enter a name.' }]}
        >
          <Input maxLength={100} placeholder="Customer's name" />
        </Form.Item>
        {reminderChannels.length > 0 && (
          <Form.Item label="Remind the customer by" name="reminderChannels">
            <Checkbox.Group
              options={reminderChannels.map((channel) => ({
                value: channel,
                label: CHANNEL_LABELS[channel],
              }))}
            />
          </Form.Item>
        )}
        <Form.Item label="Notes (optional)" name="notes">
          <Input.TextArea maxLength={500} rows={3} placeholder="e.g. Walk-in, prefers Dr. Sana" />
        </Form.Item>
      </Form>
    </Wrapper>
  );
}
