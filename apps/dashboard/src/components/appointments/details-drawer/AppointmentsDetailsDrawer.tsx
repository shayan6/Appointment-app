import { Alert, Button, Drawer, Skeleton } from 'antd';
import type { AppointmentAction, AppointmentDetail, StatusChangeTarget } from '@appt/shared';
import type { ApiDataState } from '../../../hooks/useApiData';
import { AppointmentsDetails } from '../details/AppointmentsDetails';

export interface AppointmentsDetailsDrawerProps {
  isOpen: boolean;
  state: ApiDataState<AppointmentDetail | null>;
  /** Today at the business */
  today: string;
  /** The action being saved, to show its button as busy */
  busyAction: AppointmentAction | null;
  /** Bump to reload the reschedule slots, e.g. after "just booked" */
  slotsRefreshKey: number;
  onStatusChange: (status: StatusChangeTarget, reason: string | null) => void;
  onReschedule: (startsAt: string) => void;
  onRetry: () => void;
  onClose: () => void;
}

/** One appointment: its details, what can be done with it, and its history. */
export function AppointmentsDetailsDrawer({
  isOpen,
  state,
  today,
  busyAction,
  slotsRefreshKey,
  onStatusChange,
  onReschedule,
  onRetry,
  onClose,
}: AppointmentsDetailsDrawerProps) {
  const appointment = state.status === 'ready' ? state.data : null;

  return (
    <Drawer
      title={appointment ? `${appointment.customer.name} · ${appointment.refCode}` : 'Appointment'}
      open={isOpen}
      onClose={onClose}
      size="large"
      destroyOnHidden
    >
      {state.status === 'loading' && <Skeleton active paragraph={{ rows: 8 }} />}
      {state.status === 'error' && (
        <Alert
          type="error"
          title="Couldn't load this appointment."
          action={
            <Button size="small" onClick={onRetry}>
              Try again
            </Button>
          }
        />
      )}
      {appointment && (
        // Keyed by id, time and status, so the reschedule panel and cancel reason start fresh
        // for each appointment and after each change.
        <AppointmentsDetails
          key={`${appointment.id}:${appointment.startsAt}:${appointment.status}`}
          appointment={appointment}
          today={today}
          busyAction={busyAction}
          slotsRefreshKey={slotsRefreshKey}
          onStatusChange={onStatusChange}
          onReschedule={onReschedule}
        />
      )}
    </Drawer>
  );
}
