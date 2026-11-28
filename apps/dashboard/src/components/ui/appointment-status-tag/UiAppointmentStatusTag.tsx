import { Tag } from 'antd';
import type { AppointmentStatus } from '@appt/shared';
import { STATUS_DISPLAY } from '../../../utils/appointments';

export interface UiAppointmentStatusTagProps {
  status: AppointmentStatus;
}

/** "Booked", "Completed", "No-show" or "Cancelled", each in its own colour. */
export function UiAppointmentStatusTag({ status }: UiAppointmentStatusTagProps) {
  const { label, color } = STATUS_DISPLAY[status];
  return <Tag color={color}>{label}</Tag>;
}
