import { describe, expect, it } from 'vitest';
import {
  renderMessage,
  type MessageFacts,
} from '../../../../src/modules/messaging/message-texts.js';

const facts: MessageFacts = {
  businessName: 'Glow Salon',
  serviceName: 'Haircut',
  // 10:30 in Karachi (UTC+5)
  startsAt: new Date('2026-12-03T05:30:00Z'),
  timezone: 'Asia/Karachi',
  refCode: 'K7P-4QX',
  manageLink: 'https://book.example.pk/m/K7P-4QX?t=secret',
};

describe('renderMessage', () => {
  it('fills the confirmation with the booking, in the business time zone', () => {
    const { body, params } = renderMessage('booking_confirmed', 'en', facts);
    expect(body).toBe(
      `Glow Salon: your booking for Haircut on ${params[2]} at ${params[3]} is confirmed. ` +
        'Ref K7P-4QX. To change or cancel: https://book.example.pk/m/K7P-4QX?t=secret',
    );
    expect(params[2]).toMatch(/Thu.*3.*Dec/);
    expect(params[3]).toMatch(/^10:30\s?am$/i);
  });

  it('gives the WhatsApp template its values in a fixed order', () => {
    const { params } = renderMessage('booking_confirmed', 'en', facts);
    expect(params).toEqual([
      'Glow Salon',
      'Haircut',
      expect.any(String),
      expect.any(String),
      'K7P-4QX',
      'https://book.example.pk/m/K7P-4QX?t=secret',
    ]);
    const { params: cancelled } = renderMessage('booking_cancelled', 'en', facts);
    expect(cancelled).toHaveLength(5);
  });

  it('writes Urdu messages with Urdu dates', () => {
    const { body } = renderMessage('booking_moved', 'ur', facts);
    expect(body).toContain('Glow Salon');
    expect(body).toContain('K7P-4QX');
    expect(body).toContain('دسمبر');
  });

  it('leaves no placeholder unfilled', () => {
    for (const kind of [
      'booking_confirmed',
      'booking_cancelled',
      'booking_moved',
      'booking_reminder',
    ] as const) {
      for (const language of ['en', 'ur'] as const) {
        expect(renderMessage(kind, language, facts).body).not.toMatch(/\{\d\}/);
      }
    }
  });

  it('never sends a confirmation without the manage link', () => {
    expect(() =>
      renderMessage('booking_confirmed', 'en', { ...facts, manageLink: undefined }),
    ).toThrow();
  });

  it('uses the business’s calendar day, not UTC’s', () => {
    // 00:30 on Friday 4 Dec in Karachi is still Thursday 3 Dec in UTC.
    const { params } = renderMessage('booking_moved', 'en', {
      ...facts,
      startsAt: new Date('2026-12-03T19:30:00Z'),
    });
    expect(params[2]).toMatch(/Fri.*4.*Dec/);
    expect(params[3]).toMatch(/^12:30\s?am$/i);
  });

  it('puts the manage link into the Urdu confirmation unchanged', () => {
    const { body } = renderMessage('booking_confirmed', 'ur', facts);
    expect(body).toContain('https://book.example.pk/m/K7P-4QX?t=secret');
    expect(body).toContain('کنفرم');
  });

  it('leaves the link out of change notices', () => {
    for (const kind of ['booking_cancelled', 'booking_moved'] as const) {
      expect(renderMessage(kind, 'en', facts).body).not.toContain('?t=');
    }
  });

  it('writes the day-before reminder without the link, in both languages', () => {
    const en = renderMessage('booking_reminder', 'en', { ...facts, manageLink: undefined });
    expect(en.body).toBe(
      `Glow Salon: a reminder of your booking for Haircut on ${en.params[2]} at ${en.params[3]}. ` +
        'Ref K7P-4QX. See you then!',
    );
    expect(en.params).toHaveLength(5);
    const ur = renderMessage('booking_reminder', 'ur', facts);
    expect(ur.body).toContain('یاد دہانی');
    expect(ur.body).not.toContain('?t=');
  });
});
