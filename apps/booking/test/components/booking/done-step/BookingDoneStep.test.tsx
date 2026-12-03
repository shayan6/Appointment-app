import { describe, expect, it } from 'vitest';
import type { ConfirmResponse } from '@appt/shared';
import { BookingDoneStep } from '../../../../src/components/booking/done-step/BookingDoneStep';
import { renderInLanguage } from '../../../render';
import { business, chosen, service } from '../fixtures';

describe('BookingDoneStep', () => {
  const booking: ConfirmResponse = {
    refCode: 'K7P-4QX',
    manageToken: 'secret',
    startsAt: chosen.slot.startsAt,
    endsAt: chosen.slot.endsAt,
    phone: '+923001234567',
    reminderChannels: ['whatsapp'],
    // 18:00 the day before, in Karachi
    reminderSendAt: '2026-12-01T13:00:00.000Z',
  };

  function doneStep(overrides: Partial<ConfirmResponse> = {}) {
    return (
      <BookingDoneStep
        business={business}
        service={service}
        chosen={chosen}
        booking={{ ...booking, ...overrides }}
        onBookAnother={() => {}}
      />
    );
  }

  it('shows the reference and how the customer will be reminded', () => {
    const html = renderInLanguage('en', doneStep());
    expect(html).toContain('Booking confirmed');
    expect(html).toContain('K7P-4QX');
    expect(html).toContain('remind you on Tue, 1 Dec at 6:00 pm by WhatsApp on 0300 1234567');
    expect(html).toContain('Add to calendar');
  });

  it('gives the customer their link to change or cancel', () => {
    const html = renderInLanguage('en', doneStep());
    expect(html).toContain('Change or cancel');
    expect(html).toContain('until 2 hours before');
    expect(html).toContain('/m/K7P-4QX?t=secret');
    expect(html).toContain('Copy link');
  });

  it('says there is no reminder when the booking is too soon for one', () => {
    const html = renderInLanguage('en', doneStep({ reminderSendAt: null }));
    expect(html).toContain('appointment is soon, so there won’t be a reminder');
    expect(html).not.toContain('remind you on');
    expect(renderInLanguage('ur', doneStep({ reminderSendAt: null }))).toContain(
      'یاد دہانی نہیں بھیجی جائے گی',
    );
  });

  it('asks the customer to note the time when there is no reminder, in Urdu too', () => {
    expect(renderInLanguage('en', doneStep({ reminderChannels: [] }))).toContain(
      'won’t get a reminder',
    );
    const ur = renderInLanguage('ur', doneStep({ reminderChannels: ['whatsapp', 'voice'] }));
    expect(ur).toContain('بکنگ کی تصدیق ہو گئی');
    expect(ur).toContain('K7P-4QX');
    expect(ur).toContain('واٹس ایپ');
    expect(ur).toContain('اردو میں وائس کال');
    expect(ur).toContain('دسمبر');
  });
});
