import { describe, expect, it } from 'vitest';
import type { ContactDetails } from '../../../../src/utils/contact-details';
import { BookingDetailsStep } from '../../../../src/components/booking/details-step/BookingDetailsStep';
import { renderInLanguage } from '../../../render';
import { TIME_ZONE, chosen, details, service } from '../fixtures';

function detailsStep(channels: ContactDetails['reminderChannels']) {
  return (
    <BookingDetailsStep
      service={service}
      chosen={chosen}
      timeZone={TIME_ZONE}
      channels={channels}
      details={{ ...details, reminderChannels: channels.slice(0, 1) }}
      onChange={() => {}}
      onSubmit={() => {}}
      onBack={() => {}}
    />
  );
}

describe('BookingDetailsStep', () => {
  it('offers only the reminder channels the business has switched on', () => {
    const html = renderInLanguage('en', detailsStep(['whatsapp', 'sms']));
    expect(html).toContain('Step 3 of 5');
    expect(html).toContain('Remind me the day before by');
    expect(html).toContain('WhatsApp');
    expect(html).toContain('SMS');
    expect(html).not.toContain('Voice call');
    expect(html.match(/type="checkbox"/g)?.length).toBe(2);
    // The first offered channel is ticked
    expect(html.match(/checked=""/g)?.length).toBe(1);
  });

  it('leaves out the reminder choice when no channel is switched on', () => {
    const html = renderInLanguage('en', detailsStep([]));
    expect(html).not.toContain('Remind me');
    expect(html).not.toContain('type="checkbox"');
  });

  it('keeps the phone number left to right on the Urdu page', () => {
    const html = renderInLanguage('ur', detailsStep(['voice']));
    expect(html).toContain('موبائل نمبر');
    expect(html).toContain('اردو میں وائس کال');
    expect(html).toMatch(/<input id="details-phone" type="tel"[^>]* dir="ltr"/);
  });
});
