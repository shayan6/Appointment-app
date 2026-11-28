import { describe, expect, it } from 'vitest';
import { BookingConfirmStep } from '../../../../src/components/booking/confirm-step/BookingConfirmStep';
import { renderInLanguage } from '../../../render';
import { TIME_ZONE, chosen, details, service } from '../fixtures';

describe('BookingConfirmStep', () => {
  it('shows the booking, who it is for, reminders and paying at the business', () => {
    const html = renderInLanguage(
      'en',
      <BookingConfirmStep
        service={service}
        chosen={chosen}
        timeZone={TIME_ZONE}
        details={details}
        error={null}
        onBack={() => {}}
      />,
    );
    expect(html).toContain('Step 4 of 5');
    expect(html).toContain('Haircut');
    expect(html).toContain('10:00 am');
    expect(html).toContain('Ayesha Khan');
    expect(html).toContain('0300 1234567');
    expect(html).toContain('WhatsApp and SMS');
    expect(html).toContain('First visit');
    expect(html).toContain('Pay at the business');
    expect(html).not.toContain('role="alert"');
  });

  it('says when there is no reminder, and shows why confirming failed', () => {
    const html = renderInLanguage(
      'en',
      <BookingConfirmStep
        service={service}
        chosen={chosen}
        timeZone={TIME_ZONE}
        details={{ ...details, reminderChannels: [], notes: ' ' }}
        error="confirm.rateLimited"
        onBack={() => {}}
      />,
    );
    expect(html).toContain('No reminder');
    expect(html).not.toContain('Note</dt>');
    expect(html).toContain('Too many attempts');
  });
});
