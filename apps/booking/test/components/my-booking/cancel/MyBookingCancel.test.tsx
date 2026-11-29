import { describe, expect, it } from 'vitest';
import { MyBookingCancel } from '../../../../src/components/my-booking/cancel/MyBookingCancel';
import { renderInLanguage } from '../../../render';
import { myBooking } from '../fixtures';

describe('MyBookingCancel', () => {
  it('asks before cancelling, showing what will be cancelled', () => {
    const html = renderInLanguage('en', <MyBookingCancel data={myBooking()} error={null} />);
    expect(html).toContain('Cancel this booking?');
    expect(html).toContain('can’t be undone');
    expect(html).toContain('Haircut');
    expect(html).toContain('Monday, 30 November, 10:00 am');
  });

  it('shows why the last try failed', () => {
    const html = renderInLanguage('en', <MyBookingCancel data={myBooking()} error="Try again." />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('Try again.');
  });
});
