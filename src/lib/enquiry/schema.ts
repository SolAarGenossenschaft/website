// The rules of the enquiry form. The browser and the server both use this file,
// so it must not import anything that only exists on the server.
import { z } from 'zod';

export const INTERESTS = ['PV-Anlage', 'Batteriespeicher', 'Balkonkraftwerk', 'Ladestation', 'Energiemanagementsystem'] as const;
export const CANTONS = ['Aargau', 'Solothurn', 'anderer'] as const;

export type Interest = (typeof INTERESTS)[number];
export type Canton = (typeof CANTONS)[number];

export type Enquiry = {
  email: string;
  interests: Interest[];
  membership: boolean;
  firstName: string;
  lastName: string;
  street: string;
  zip: string;
  city: string;
  phone?: string;
  roof?: string;
  canton?: Canton;
  message?: string;
};
export type FieldErrors = Partial<Record<keyof Enquiry, string>>;

const MAX_LINE = 200;
const MAX_MESSAGE = 5000;

/** Control characters and line separators become spaces: such a value is safe in a mail header. */
export const singleLine = (value: string) => value.replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').trim();

/** Line breaks as \n; other control characters except the tab are dropped. */
const multiLine = (value: string) =>
  value.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim();

const line = z.string().max(MAX_LINE, `Bitte höchstens ${MAX_LINE} Zeichen.`);
const required = (error: string) => line.min(1, error);
const optional = line.transform((value) => value || undefined);

const schema = z.object({
  email: required('Bitte gib deine E-Mail-Adresse an.').pipe(z.email('Bitte prüfe deine E-Mail-Adresse.')),
  interests: z.array(z.enum(INTERESTS, 'Bitte wähle aus der Liste.')),
  membership: z.boolean(),
  firstName: required('Bitte gib deinen Vornamen an.'),
  lastName: required('Bitte gib deinen Nachnamen an.'),
  street: required('Bitte gib deine Adresse an.'),
  zip: required('Bitte gib deine PLZ an.'),
  city: required('Bitte gib deinen Ort an.'),
  phone: optional,
  roof: optional,
  canton: z.enum(CANTONS, 'Bitte wähle aus der Liste.').optional(),
  message: z
    .string()
    .max(MAX_MESSAGE, `Bitte höchstens ${MAX_MESSAGE} Zeichen.`)
    .transform((value) => value || undefined),
});

export function parseEnquiry(data: FormData): { ok: true; enquiry: Enquiry } | { ok: false; errors: FieldErrors } {
  const raw = (name: keyof Enquiry) => {
    const value = data.get(name);
    return typeof value === 'string' ? value : '';
  };
  const text = (name: keyof Enquiry) => singleLine(raw(name));

  const interests = [...new Set(data.getAll('interests'))];
  const membership = raw('membership') === 'on';
  const result = schema.safeParse({
    email: text('email'),
    interests,
    membership,
    firstName: text('firstName'),
    lastName: text('lastName'),
    street: text('street'),
    zip: text('zip'),
    city: text('city'),
    phone: text('phone'),
    roof: text('roof'),
    canton: text('canton') || undefined,
    message: multiLine(raw('message')),
  });

  const errors: FieldErrors = {};
  for (const issue of result.error?.issues ?? []) {
    errors[issue.path[0] as keyof Enquiry] ??= issue.message;
  }
  // Not a rule of the schema: Zod would skip it while any other field is wrong.
  if (interests.length === 0 && !membership) {
    errors.interests = 'Bitte wähle mindestens ein Interesse oder die Mitgliedschaft.';
  }
  if (!result.success || Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, enquiry: result.data };
}
