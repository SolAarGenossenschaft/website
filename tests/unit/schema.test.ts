import { describe, expect, it } from 'vitest';
import { parseEnquiry } from '../../src/lib/enquiry/schema';
import { form } from './enquiry-form';

const errors = (overrides: Parameters<typeof form>[0]) => {
  const result = parseEnquiry(form(overrides));
  return result.ok ? {} : result.errors;
};
const enquiry = (overrides: Parameters<typeof form>[0]) => {
  const result = parseEnquiry(form(overrides));
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.enquiry;
};

describe('parseEnquiry', () => {
  it('accepts the minimum', () => expect(parseEnquiry(form()).ok).toBe(true));

  it.each(['email', 'firstName', 'lastName', 'street', 'zip', 'city'])('%s is required', (field) =>
    expect(errors({ [field]: '  ' })).toHaveProperty(field));

  it('reports a missing field that was not submitted at all in German', () => {
    const data = form();
    data.delete('city');
    expect(parseEnquiry(data)).toEqual({ ok: false, errors: { city: 'Bitte gib deinen Ort an.' } });
  });

  it.each(['zoe', 'zoe@example', 'a@example.org, b@example.org'])('rejects the address %s', (email) =>
    expect(errors({ email })).toHaveProperty('email'));

  it('needs an interest or membership', () => {
    expect(errors({ interests: [] })).toHaveProperty('interests');
    expect(errors({ interests: [], membership: 'on' })).toEqual({});
  });

  it('reports all errors at once', () =>
    expect(Object.keys(errors({ email: '', interests: [], city: '' })).sort()).toEqual(['city', 'email', 'interests']));

  it('rejects unknown choices', () => {
    expect(errors({ interests: ['Atomkraft'] })).toHaveProperty('interests');
    expect(errors({ canton: 'Bern' })).toHaveProperty('canton');
  });

  it('limits lengths', () => {
    expect(errors({ message: 'x'.repeat(5001) })).toHaveProperty('message');
    expect(errors({ message: 'x'.repeat(5000) })).toEqual({});
    expect(errors({ lastName: 'x'.repeat(201) })).toHaveProperty('lastName');
    expect(errors({ lastName: 'x'.repeat(200) })).toEqual({});
  });

  it('counts a line break in the message once, as the visitor does', () =>
    expect(errors({ message: 'x\r\n'.repeat(2499) + 'xx' })).toEqual({}));

  it('accepts foreign postcodes', () => expect(errors({ zip: 'D-79761' })).toEqual({}));

  it('trims, and replaces control characters in single-line fields', () =>
    expect(enquiry({ lastName: ' Müller\r\nBcc: x\u0000y ' }).lastName).toBe('Müller Bcc: x y'));

  it('keeps line breaks in the message', () =>
    expect(enquiry({ message: ' Zeile 1\r\nZeile 2\u0000 ' }).message).toBe('Zeile 1\nZeile 2'));

  it('leaves out optional fields that are empty', () =>
    expect(enquiry({ phone: ' ', roof: '', canton: '', message: '' })).toEqual({
      email: 'zoe@example.org',
      interests: ['PV-Anlage'],
      membership: false,
      firstName: 'Zoë',
      lastName: 'Müller',
      street: 'Dorfstrasse 1',
      zip: '5000',
      city: 'Aarau',
    }));
});
