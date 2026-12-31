import { singleLine, type Enquiry } from './schema';

export type MailConfig = { from: string; to: string };
export type Mail = {
  from: string;
  to: string;
  replyTo: { name: string; address: string };
  subject: string;
  text: string;
};

export function buildMail(enquiry: Enquiry, cfg: MailConfig): Mail {
  // parseEnquiry cleans these too; repeated here because they end up in headers.
  const name = singleLine(`${enquiry.firstName} ${enquiry.lastName}`);
  const city = singleLine(enquiry.city);
  const kind = enquiry.interests.length > 0 ? 'Offertanfrage' : 'Mitgliedschaft';

  const fields: [label: string, value: string | undefined][] = [
    ['Interesse', enquiry.interests.join(', ')],
    ['Mitgliedschaft', enquiry.membership ? 'ja' : 'nein'],
    ['Name', name],
    ['E-Mail', enquiry.email],
    ['Adresse', `${enquiry.street}, ${enquiry.zip} ${city}`],
    ['Telefon', enquiry.phone],
    ['Dachart', enquiry.roof],
    ['Kanton', enquiry.canton],
  ];
  const lines = fields.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`);
  if (enquiry.message) lines.push('', 'Nachricht:', enquiry.message);

  return {
    from: cfg.from,
    to: cfg.to,
    replyTo: { name, address: enquiry.email },
    subject: `${kind}: ${name}, ${city}`,
    text: `${lines.join('\n')}\n`,
  };
}
