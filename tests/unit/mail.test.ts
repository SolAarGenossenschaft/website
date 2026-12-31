import nodemailer from 'nodemailer';
import { describe, expect, it } from 'vitest';
import { buildMail, type Mail } from '../../src/lib/enquiry/mail';
import type { Enquiry } from '../../src/lib/enquiry/schema';

const cfg = { from: 'website@solaar.ch', to: 'kontakt@solaar.ch' };
const valid: Enquiry = {
  email: 'zoe@example.org',
  interests: ['PV-Anlage'],
  membership: false,
  firstName: 'Zoë',
  lastName: 'Müller',
  street: 'Dorfstrasse 1',
  zip: '5000',
  city: 'Aarau',
};

/** The message as it goes to the mail server, with folded header lines joined. */
async function render(mail: Mail): Promise<string> {
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const { message } = await transport.sendMail(mail);
  return message.toString().replace(/\r\n[ \t]+/g, ' ');
}

describe('buildMail', () => {
  it('subject and sender', () => {
    const mail = buildMail(valid, cfg);
    expect(mail.subject).toBe('Offertanfrage: Zoë Müller, Aarau');
    expect(mail.from).toBe('website@solaar.ch');
    expect(mail.to).toBe('kontakt@solaar.ch');
    expect(mail.replyTo).toEqual({ name: 'Zoë Müller', address: 'zoe@example.org' });
  });

  it('membership only', () =>
    expect(buildMail({ ...valid, interests: [], membership: true }, cfg).subject).toBe('Mitgliedschaft: Zoë Müller, Aarau'));

  it('membership together with an interest is an enquiry', () => {
    const mail = buildMail({ ...valid, membership: true }, cfg);
    expect(mail.subject).toMatch(/^Offertanfrage: /);
    expect(mail.text).toContain('Mitgliedschaft: ja');
  });

  it('keeps line breaks out of headers', async () => {
    const mail = buildMail({ ...valid, lastName: 'Müller, "Zoo"\r\nBcc: x@evil.test' }, cfg);
    expect(mail.subject).not.toMatch(/[\r\n]/);
    expect(mail.replyTo.name).not.toMatch(/[\r\n]/);
    const raw = await render(mail);
    expect(raw).not.toMatch(/^Bcc:/m);
    expect(raw).toMatch(/^Reply-To: .*<zoe@example\.org>$/m);
  });

  it('text lists every filled field with its label', () => {
    const { text } = buildMail(
      { ...valid, interests: ['PV-Anlage', 'Ladestation'], phone: '062 000 00 00', canton: 'Aargau', message: 'Zeile 1\nZeile 2' },
      cfg,
    );
    for (const line of [
      'Interesse: PV-Anlage, Ladestation',
      'Mitgliedschaft: nein',
      'Name: Zoë Müller',
      'E-Mail: zoe@example.org',
      'Adresse: Dorfstrasse 1, 5000 Aarau',
      'Telefon: 062 000 00 00',
      'Kanton: Aargau',
      'Zeile 1\nZeile 2',
    ]) expect(text).toContain(line);
    expect(text).not.toContain('Dachart');
  });

  it('names the roof type', () =>
    expect(buildMail({ ...valid, roof: 'Flachdach' }, cfg).text).toContain('Dachart: Flachdach'));
});
