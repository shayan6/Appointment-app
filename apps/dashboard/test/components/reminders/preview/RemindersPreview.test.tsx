import { describe, expect, it } from 'vitest';
import type { ReminderPreview } from '@appt/shared';
import { RemindersPreview } from '../../../../src/components/reminders/preview/RemindersPreview';
import { render } from '../../../render';

const english: ReminderPreview = {
  channel: 'whatsapp',
  language: 'en',
  text: 'City Clinic: a reminder of your booking for Consultation on Thu, 3 Dec at 10:00 am.',
};

function preview(overrides: Partial<Parameters<typeof RemindersPreview>[0]> = {}) {
  return render(
    <RemindersPreview
      channels={['whatsapp', 'sms']}
      channel="whatsapp"
      language="en"
      preview={english}
      hasError={false}
      onChange={() => {}}
      {...overrides}
    />,
  );
}

describe('RemindersPreview', () => {
  it('shows the text and lets the owner pick the channel and language', () => {
    const html = preview();
    expect(html).toContain('a reminder of your booking for Consultation');
    expect(html).toContain('WhatsApp');
    expect(html).toContain('SMS');
    expect(html).toContain('Urdu (اردو)');
    expect(html).toContain('dir="ltr"');
    expect(html).toContain('An example booking');
  });

  it('writes Urdu right to left', () => {
    const html = preview({
      language: 'ur',
      preview: { channel: 'whatsapp', language: 'ur', text: 'یاد دہانی' },
    });
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('یاد دہانی');
  });

  it('calls a voice preview what the call will say', () => {
    const html = preview({
      channels: ['voice'],
      channel: 'voice',
      preview: { ...english, channel: 'voice' },
    });
    expect(html).toContain('What the call will say');
  });

  it('shows a placeholder while loading and a message when loading failed', () => {
    expect(preview({ preview: null })).toContain('ant-skeleton');
    expect(preview({ preview: null, hasError: true })).toContain('couldn’t be loaded');
  });
});
