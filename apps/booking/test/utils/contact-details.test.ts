import { describe, expect, it } from 'vitest';
import { confirmRequest } from '@appt/shared';
import {
  emptyContactDetails,
  toConfirmRequest,
  validateContactDetails,
} from '../../src/utils/contact-details';

describe('emptyContactDetails', () => {
  it('ticks the first channel the business offers, or none', () => {
    expect(emptyContactDetails(['whatsapp', 'sms']).reminderChannels).toEqual(['whatsapp']);
    expect(emptyContactDetails(['sms', 'voice']).reminderChannels).toEqual(['sms']);
    expect(emptyContactDetails([]).reminderChannels).toEqual([]);
  });
});

describe('validateContactDetails', () => {
  const valid = { name: 'Ayesha', phone: '0300 1234567', reminderChannels: [], notes: '' };

  it('accepts a name and a Pakistani mobile number in the usual formats', () => {
    expect(validateContactDetails(valid)).toEqual({});
    expect(validateContactDetails({ ...valid, phone: '+92 300 1234567' })).toEqual({});
    expect(validateContactDetails({ ...valid, phone: '0300-1234567' })).toEqual({});
  });

  it('asks for a name, a valid number and a short enough note', () => {
    expect(
      validateContactDetails({ ...valid, name: '  ', phone: '1234', notes: 'x'.repeat(501) }),
    ).toEqual({
      name: 'details.nameRequired',
      phone: 'details.phoneInvalid',
      notes: 'details.notesTooLong',
    });
  });
});

describe('toConfirmRequest', () => {
  const details = {
    name: 'Ayesha Khan',
    phone: '0300 1234567',
    reminderChannels: ['whatsapp' as const],
    notes: '  ',
  };

  it('sends the language the customer is using, for their messages', () => {
    expect(toConfirmRequest(details, 'ur').language).toBe('ur');
    expect(toConfirmRequest(details, 'en').language).toBe('en');
  });

  it('sends empty notes as none, and is accepted by the API’s schema', () => {
    const request = toConfirmRequest(details, 'ur');
    expect(request.notes).toBeNull();
    expect(confirmRequest.parse(request)).toMatchObject({
      name: 'Ayesha Khan',
      reminderChannels: ['whatsapp'],
      language: 'ur',
    });
  });
});
