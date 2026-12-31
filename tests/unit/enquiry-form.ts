type Overrides = Record<string, string | string[]>;

export const NOW = Date.UTC(2027, 0, 4, 12);

/** A valid enquiry as the browser submits it; overrides replace single fields. */
export function form(overrides: Overrides = {}): FormData {
  const fields: Overrides = {
    email: 'zoe@example.org',
    interests: ['PV-Anlage'],
    firstName: 'Zoë',
    lastName: 'Müller',
    street: 'Dorfstrasse 1',
    zip: '5000',
    city: 'Aarau',
    website: '',
    startedAt: String(NOW - 60_000),
    ...overrides,
  };
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const single of [value].flat()) data.append(name, single);
  }
  return data;
}
