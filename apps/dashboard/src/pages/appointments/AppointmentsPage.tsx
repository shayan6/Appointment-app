import { useState } from 'react';
import { App, Button, Flex, Result, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router';
import {
  ErrorCodes,
  enabledReminderChannels,
  type AppointmentAction,
  type ManualBookingRequest,
  type ReminderChannel,
  type StatusChangeTarget,
} from '@appt/shared';
import { useAuth } from '../../auth/useAuth';
import { AppointmentsBookingDrawer } from '../../components/appointments/booking-drawer/AppointmentsBookingDrawer';
import { AppointmentsDateNav } from '../../components/appointments/date-nav/AppointmentsDateNav';
import { AppointmentsDetailsDrawer } from '../../components/appointments/details-drawer/AppointmentsDetailsDrawer';
import { AppointmentsTable } from '../../components/appointments/table/AppointmentsTable';
import { UiLoadError } from '../../components/ui/load-error/UiLoadError';
import { UiPageHeader } from '../../components/ui/page-header/UiPageHeader';
import { useApiData } from '../../hooks/useApiData';
import { ApiRequestError } from '../../services/api-client';
import * as appointmentsService from '../../services/appointments.service';
import * as servicesService from '../../services/services.service';
import { apiErrorMessage } from '../../utils/api-errors';
import { formatDate, formatDateTime } from '../../utils/format';
import { isLocalDate, localDateOf, todayIn } from '../../utils/local-date';
import { Wrapper } from './AppointmentsPage.styles';

const STATUS_CHANGED: Record<StatusChangeTarget, string> = {
  cancelled: 'Appointment cancelled',
  completed: 'Marked as completed',
  no_show: 'Marked as no-show',
};

/** The day's appointments. ?date=2026-12-01 picks the day, ?appointment=<id> opens one. */
export function AppointmentsPage() {
  const { state } = useAuth();
  if (state.status !== 'logged-in') return null;
  const { business, features } = state.me;

  if (!business) {
    return <Result status="info" title="This account has no business, so no appointments." />;
  }
  return (
    <Schedule timeZone={business.timezone} reminderChannels={enabledReminderChannels(features)} />
  );
}

interface ScheduleProps {
  timeZone: string;
  reminderChannels: ReminderChannel[];
}

function Schedule({ timeZone, reminderChannels }: ScheduleProps) {
  const today = todayIn(timeZone);

  /** Changes the address, so the day and the open appointment survive a reload and Back works. */
  function navigateTo(next: { date?: string; appointmentId?: string | null }) {
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      if (next.date) params.set('date', next.date);
      if (next.appointmentId === null) params.delete('appointment');
      else if (next.appointmentId) params.set('appointment', next.appointmentId);
      return params;
    });
  }

  /** "Just booked" or "not a slot": the free times shown are out of date, so load them again. */
  function refreshSlotsAfter(error: unknown) {
    const isSlotError =
      error instanceof ApiRequestError &&
      (error.code === ErrorCodes.SLOT_TAKEN || error.code === ErrorCodes.SLOT_UNAVAILABLE);
    if (isSlotError) setSlotsRefreshKey((key) => key + 1);
  }

  async function handleStatusChange(status: StatusChangeTarget, reason: string | null) {
    if (!appointmentId) return;
    setBusyAction(status);
    try {
      detail.setData(await appointmentsService.changeStatus(appointmentId, { status, reason }));
      message.success(STATUS_CHANGED[status]);
      list.reload();
    } catch (error) {
      message.error(apiErrorMessage(error));
      // Someone else may have changed it meanwhile: show how it is now.
      detail.reload();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReschedule(startsAt: string) {
    if (!appointmentId) return;
    setBusyAction('reschedule');
    try {
      const moved = await appointmentsService.reschedule(appointmentId, startsAt);
      detail.setData(moved);
      message.success(`Moved to ${formatDateTime(moved.startsAt, timeZone)}`);
      // Follow the appointment to its new day.
      navigateTo({ date: localDateOf(moved.startsAt, timeZone) });
      list.reload();
    } catch (error) {
      message.error(apiErrorMessage(error));
      refreshSlotsAfter(error);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleBook(booking: ManualBookingRequest) {
    setIsSavingBooking(true);
    try {
      const created = await appointmentsService.createBooking(booking);
      message.success(
        `Booked ${created.customer.name} for ${formatDateTime(created.startsAt, timeZone)}`,
      );
      setIsBooking(false);
      navigateTo({ date: localDateOf(created.startsAt, timeZone), appointmentId: created.id });
      list.reload();
    } catch (error) {
      message.error(apiErrorMessage(error));
      refreshSlotsAfter(error);
    } finally {
      setIsSavingBooking(false);
    }
  }

  const { message } = App.useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const dateParam = searchParams.get('date');
  const date = isLocalDate(dateParam) ? dateParam : today;
  const appointmentId = searchParams.get('appointment');
  const list = useApiData((signal) => appointmentsService.getAppointments(date, signal), [date]);
  const detail = useApiData(
    (signal) =>
      appointmentId
        ? appointmentsService.getAppointment(appointmentId, signal)
        : Promise.resolve(null),
    [appointmentId],
  );
  const services = useApiData((signal) => servicesService.getServices(signal));
  const [busyAction, setBusyAction] = useState<AppointmentAction | null>(null);
  const [isBooking, setIsBooking] = useState(false);
  const [isSavingBooking, setIsSavingBooking] = useState(false);
  const [slotsRefreshKey, setSlotsRefreshKey] = useState(0);

  const appointments = list.state.status === 'ready' ? list.state.data.appointments : [];
  const booked = appointments.filter((appointment) => appointment.status !== 'cancelled');
  const cancelledCount = appointments.length - booked.length;
  const bookableServices =
    services.state.status === 'ready' ? services.state.data.filter((s) => s.isActive) : [];

  return (
    <Wrapper>
      <UiPageHeader
        title="Appointments"
        description={date === today ? `Today, ${formatDate(date)}` : formatDate(date)}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsBooking(true)}>
            New booking
          </Button>
        }
      />
      <Flex className="toolbar" justify="space-between" align="center" wrap gap="middle">
        <AppointmentsDateNav
          date={date}
          today={today}
          onChange={(day) => navigateTo({ date: day })}
        />
        {list.state.status === 'ready' && (
          <Typography.Text type="secondary">
            {booked.length === 1 ? '1 appointment' : `${booked.length} appointments`}
            {cancelledCount > 0 && `, ${cancelledCount} cancelled`}
          </Typography.Text>
        )}
      </Flex>
      {list.state.status === 'error' ? (
        <UiLoadError onRetry={list.reload} />
      ) : (
        <AppointmentsTable
          appointments={appointments}
          timeZone={timeZone}
          isLoading={list.state.status === 'loading'}
          onOpen={(appointment) => navigateTo({ appointmentId: appointment.id })}
        />
      )}
      <AppointmentsDetailsDrawer
        isOpen={Boolean(appointmentId)}
        state={detail.state}
        today={today}
        busyAction={busyAction}
        slotsRefreshKey={slotsRefreshKey}
        onStatusChange={(status, reason) => void handleStatusChange(status, reason)}
        onReschedule={(startsAt) => void handleReschedule(startsAt)}
        onRetry={detail.reload}
        onClose={() => navigateTo({ appointmentId: null })}
      />
      <AppointmentsBookingDrawer
        isOpen={isBooking}
        services={bookableServices}
        timeZone={timeZone}
        today={today}
        initialDate={date}
        reminderChannels={reminderChannels}
        isSaving={isSavingBooking}
        slotsRefreshKey={slotsRefreshKey}
        onSave={(booking) => void handleBook(booking)}
        onClose={() => setIsBooking(false)}
      />
    </Wrapper>
  );
}
