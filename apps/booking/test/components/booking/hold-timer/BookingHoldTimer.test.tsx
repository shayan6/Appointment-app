import { describe, expect, it } from 'vitest';
import { BookingHoldTimer } from '../../../../src/components/booking/hold-timer/BookingHoldTimer';
import { renderInLanguage } from '../../../render';

describe('BookingHoldTimer', () => {
  it('counts down from the time left', () => {
    const html = renderInLanguage(
      'en',
      <BookingHoldTimer deadline={Date.now() + 10 * 60_000} onExpire={() => {}} />,
    );
    expect(html).toContain('Time reserved for you: 10:00');
  });
});
