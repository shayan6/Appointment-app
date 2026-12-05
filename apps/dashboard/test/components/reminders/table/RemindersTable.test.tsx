import { describe, expect, it } from 'vitest';
import type { DayReminder } from '@appt/shared';
import { RemindersTable } from '../../../../src/components/reminders/table/RemindersTable';
import { plain, render } from '../../../render';

function reminder(overrides: Partial<DayReminder> = {}): DayReminder {
  return {
    id: '00000000-0000-4000-8000-000000000041',
    channel: 'whatsapp',
    status: 'scheduled',
    // 18:00 on Wed 2 Dec in Karachi
    sendAt: '2026-12-02T13:00:00.000Z',
    sentAt: null,
    attempts: 0,
    lastError: null,
    appointment: {
      id: '00000000-0000-4000-8000-000000000042',
      refCode: 'K7P-4QX',
      // 10:30 on Thu 3 Dec in Karachi
      startsAt: '2026-12-03T05:30:00.000Z',
      status: 'confirmed',
      serviceName: 'Consultation',
      customerName: 'Ayesha Khan',
      customerPhone: '+923001234567',
    },
    ...overrides,
  };
}

function table(reminders: DayReminder[]) {
  return plain(
    render(
      <RemindersTable
        reminders={reminders}
        timeZone="Asia/Karachi"
        isLoading={false}
        retryingId={null}
        onRetry={() => {}}
      />,
    ),
  );
}

describe('RemindersTable', () => {
  it('shows the appointment, customer, channel, status and when it’s due', () => {
    const html = table([reminder()]);
    expect(html).toContain('10:30 am');
    expect(html).toContain('Ayesha Khan');
    expect(html).toContain('0300 1234567');
    expect(html).toContain('Consultation');
    expect(html).toContain('WhatsApp');
    expect(html).toContain('Scheduled');
    expect(html).toContain('Due Wed, 2 Dec, 6:00 pm');
    expect(html).not.toContain('Retry');
  });

  it('shows when a reminder was sent', () => {
    const html = table([reminder({ status: 'sent', sentAt: '2026-12-02T13:00:30.000Z' })]);
    expect(html).toContain('Sent Wed, 2 Dec, 6:00 pm');
  });

  it('offers a retry for failed reminders only', () => {
    const html = table([
      reminder({ status: 'failed', attempts: 3, lastError: 'provider unavailable' }),
      reminder({
        id: '00000000-0000-4000-8000-000000000043',
        status: 'skipped',
        lastError: 'The business has switched this channel off',
      }),
    ]);
    expect(html.match(/Retry/g)).toHaveLength(1);
    expect(html).toContain('Failed');
    expect(html).toContain('Skipped');
  });

  it('says when there are none', () => {
    expect(table([])).toContain('No reminders for this day.');
  });
});
