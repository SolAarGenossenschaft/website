import type { Result } from './handle';
import { INTERESTS, type Interest } from './schema';

/** What the form shows. The dialog keeps it while it is closed. */
export class FormState {
  email = $state('');
  interests = $state<Interest[]>([]);
  membership = $state(false);
  firstName = $state('');
  lastName = $state('');
  street = $state('');
  zip = $state('');
  city = $state('');
  phone = $state('');
  roof = $state('');
  canton = $state('');
  message = $state('');

  result = $state<Result>();
  sending = $state(false);
  /** When the visitor first saw the form, in milliseconds. */
  startedAt = $state(0);

  constructor(values: Record<string, string | string[]> = {}) {
    const text = (name: string) => (typeof values[name] === 'string' ? values[name] : '');
    for (const name of ['email', 'firstName', 'lastName', 'street', 'zip', 'city', 'phone', 'roof', 'canton', 'message'] as const) {
      this[name] = text(name);
    }
    this.interests = INTERESTS.filter((interest) => [values.interests ?? []].flat().includes(interest));
    this.membership = values.membership === 'on';
  }
}
