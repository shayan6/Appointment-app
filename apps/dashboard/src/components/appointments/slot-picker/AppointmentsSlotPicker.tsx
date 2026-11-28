import { useState } from 'react';
import { Alert, Button, DatePicker, Empty, Flex, Skeleton, Typography } from 'antd';
import dayjs from 'dayjs';
import type { OwnerSlotsResponse } from '@appt/shared';
import { useApiData, type ApiDataState } from '../../../hooks/useApiData';
import * as appointmentsService from '../../../services/appointments.service';
import { formatTime } from '../../../utils/format';
import { Wrapper } from './AppointmentsSlotPicker.styles';

export interface AppointmentsSlotPickerProps {
  /** null until a service is chosen */
  serviceId: string | null;
  timeZone: string;
  /** Today at the business: earlier days can't be chosen. */
  today: string;
  /** The day to start on */
  initialDate: string;
  /** When rescheduling: the appointment being moved, so its own time counts as free. */
  appointmentId?: string;
  /** The chosen start time (ISO). `value` and `onChange` let it sit inside a Form.Item. */
  value?: string | null;
  onChange?: (startsAt: string | null) => void;
  /** Change it to load the slots again, e.g. after "This time has just been booked". */
  refreshKey?: number;
}

/** A day, and its free start times as buttons. Taken times are shown but can't be chosen. */
export function AppointmentsSlotPicker({
  serviceId,
  timeZone,
  today,
  initialDate,
  appointmentId,
  value = null,
  onChange,
  refreshKey = 0,
}: AppointmentsSlotPickerProps) {
  function load(signal: AbortSignal): Promise<OwnerSlotsResponse | null> {
    if (!serviceId) return Promise.resolve(null);
    return appointmentsService.getSlots({ serviceId, date, appointmentId }, signal);
  }

  function handleDateChange(newDate: string) {
    setDate(newDate);
    onChange?.(null);
  }

  const [date, setDate] = useState(initialDate);
  const { state, reload } = useApiData(load, [serviceId, date, appointmentId, refreshKey]);

  return (
    <Wrapper vertical gap="middle">
      <DatePicker
        className="slot-date"
        value={dayjs(date)}
        format="ddd, D MMM YYYY"
        allowClear={false}
        aria-label="Day"
        disabledDate={(day) => day.format('YYYY-MM-DD') < today}
        onChange={(day) => {
          if (day) handleDateChange(day.format('YYYY-MM-DD'));
        }}
      />
      <SlotList
        state={state}
        isServiceChosen={Boolean(serviceId)}
        timeZone={timeZone}
        value={value}
        onPick={(startsAt) => onChange?.(startsAt)}
        onRetry={reload}
      />
    </Wrapper>
  );
}

interface SlotListProps {
  state: ApiDataState<OwnerSlotsResponse | null>;
  isServiceChosen: boolean;
  timeZone: string;
  value: string | null;
  onPick: (startsAt: string) => void;
  onRetry: () => void;
}

function SlotList({ state, isServiceChosen, timeZone, value, onPick, onRetry }: SlotListProps) {
  if (!isServiceChosen) {
    return (
      <Typography.Text type="secondary">Choose a service to see the free times.</Typography.Text>
    );
  }
  if (state.status === 'loading') return <Skeleton.Input active block />;
  if (state.status === 'error' || !state.data) {
    return (
      <Alert
        type="error"
        title="Couldn't load the free times."
        action={
          <Button size="small" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    );
  }

  const { day } = state.data;
  if (day.isClosed) return <Empty description="Closed on this day." />;
  if (day.slots.length === 0) return <Empty description="No times left on this day." />;
  const isFull = day.slots.every((slot) => !slot.isAvailable);

  return (
    <>
      {isFull && <Alert type="info" title="Every time on this day is taken." />}
      <Flex wrap gap="small" role="group" aria-label="Start times">
        {day.slots.map((slot) => (
          <Button
            key={slot.startsAt}
            className="slot-button"
            type={slot.startsAt === value ? 'primary' : 'default'}
            disabled={!slot.isAvailable}
            aria-pressed={slot.startsAt === value}
            title={slot.isAvailable ? undefined : 'Already booked'}
            onClick={() => onPick(slot.startsAt)}
          >
            {formatTime(slot.startsAt, timeZone)}
          </Button>
        ))}
      </Flex>
    </>
  );
}
