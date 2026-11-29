import { describe, expect, it } from 'vitest';
import { MyBookingDetails } from '../../../../src/components/my-booking/details/MyBookingDetails';
import { renderInLanguage } from '../../../render';
import { DAY_BEFORE, myBooking } from '../fixtures';

describe('MyBookingDetails', () => {
  it('shows the booking and until when it can be changed', () => {
    const html = renderInLanguage('en', <MyBookingDetails data={myBooking()} now={DAY_BEFORE} />);
    expect(html).toContain('Your booking');
    expect(html).toContain('Booked');
    expect(html).toContain('Haircut');
    expect(html).toContain('Monday, 30 November, 10:00 am');
    expect(html).toContain('K7P-4QX');
    expect(html).toContain('Ayesha Khan');
    expect(html).toContain('0300 1234567');
    expect(html).toContain('WhatsApp and SMS');
    expect(html).toContain('Shop 4, Main Road');
    expect(html).toContain('You can change or cancel online until Monday, 30 November, 8:00 am.');
    expect(html).toContain('href="tel:+923001112223"');
  });

  it('says to call the business once it is too late to change online', () => {
    const html = renderInLanguage(
      'en',
      <MyBookingDetails
        data={myBooking({ canChange: false, changeableUntil: null })}
        now={DAY_BEFORE}
      />,
    );
    expect(html).toContain('less than 2 hours to your appointment');
    expect(html).toContain('Call 0300 1112223');
  });

  it('says when it has passed, or was cancelled', () => {
    const afterwards = new Date('2026-12-01T00:00:00Z');
    expect(
      renderInLanguage(
        'en',
        <MyBookingDetails
          data={myBooking({ canChange: false, changeableUntil: null })}
          now={afterwards}
        />,
      ),
    ).toContain('This appointment has passed.');

    const cancelled = myBooking({ canChange: false, changeableUntil: null });
    cancelled.booking.status = 'cancelled';
    const html = renderInLanguage('en', <MyBookingDetails data={cancelled} now={DAY_BEFORE} />);
    expect(html).toContain('Cancelled');
    expect(html).toContain('This booking was cancelled.');
    expect(html).not.toContain('Call ');
  });

  it('works in Urdu', () => {
    const html = renderInLanguage('ur', <MyBookingDetails data={myBooking()} now={DAY_BEFORE} />);
    expect(html).toContain('آپ کی بکنگ');
    expect(html).toContain('بک شدہ');
    expect(html).toContain('K7P-4QX');
    expect(html).toContain('آن لائن وقت تبدیل یا بکنگ منسوخ');
  });
});
