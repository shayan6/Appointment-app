import { describe, expect, it } from 'vitest';
import type { ReminderSettings } from '@appt/shared';
import { RemindersSettingsForm } from '../../../../src/components/reminders/settings-form/RemindersSettingsForm';
import { render } from '../../../render';

const settings: ReminderSettings = {
  channels: [
    { channel: 'whatsapp', isOn: true },
    { channel: 'sms', isOn: false },
    { channel: 'voice', isOn: false },
  ],
  sendTime: 'day_before_18',
  messageLanguage: 'en',
};

function form(overrides: Partial<ReminderSettings> = {}) {
  return render(
    <RemindersSettingsForm
      settings={{ ...settings, ...overrides }}
      isSaving={false}
      onSave={() => {}}
    />,
  );
}

describe('RemindersSettingsForm', () => {
  it('has a switch for each channel the platform allows, on or off as saved', () => {
    const html = form();
    expect(html).toContain('aria-label="WhatsApp"');
    expect(html).toContain('aria-label="SMS"');
    expect(html).toContain('aria-label="Voice call"');
    // WhatsApp on, the others off.
    expect(html.match(/role="switch" aria-checked="true"/g)).toHaveLength(1);
    expect(html.match(/role="switch" aria-checked="false"/g)).toHaveLength(2);
  });

  it('says voice calls aren’t placed yet', () => {
    expect(form()).toContain('calls in Urdu aren’t placed yet');
    expect(form({ channels: [{ channel: 'sms', isOn: true }] })).not.toContain('placed yet');
  });

  it('offers the three send times and both languages', () => {
    const html = form();
    expect(html).toContain('18:00 the day before');
    expect(html).toContain('10:00 the day before');
    expect(html).toContain('24 hours before');
    expect(html).toContain('only between 08:00 and 21:00');
    expect(html).toContain('English');
    expect(html).toContain('Urdu (اردو)');
  });

  it('explains when the platform has no reminders for the business', () => {
    const html = form({ channels: [] });
    expect(html).toContain('Reminders aren’t switched on for your business');
    expect(html).not.toContain('role="switch"');
  });
});
