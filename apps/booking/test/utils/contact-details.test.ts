import { describe, expect, it } from 'vitest';
import { emptyContactDetails, validateContactDetails } from '../../src/utils/contact-details';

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
