const MIN_FILL_TIME_MS = 3000;

const time = (value: FormDataEntryValue | null) =>
  typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;

/**
 * The trap field is filled, or the form was sent faster than a person can type.
 * `startedAt` comes from our clock on the page /offerte. With JavaScript it comes
 * from the visitor's clock, which can be wrong: then `sentAt` from the same clock
 * takes the place of `now`.
 */
export function isSuspicious(data: FormData, now: number): boolean {
  if (data.get('website')) return true;
  const end = data.has('sentAt') ? time(data.get('sentAt')) : now;
  // Written so that a missing or unreadable time (NaN) is suspicious too.
  return !(end - time(data.get('startedAt')) >= MIN_FILL_TIME_MS);
}

/** At most `max` calls per key within any `windowMs`. */
export class RateLimiter {
  #times = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  get size(): number {
    return this.#times.size;
  }

  /** Forgets everything older than the window. */
  prune(now: number): void {
    for (const [other, times] of this.#times) {
      const recent = times.filter((time) => now - time < this.windowMs);
      if (recent.length > 0) this.#times.set(other, recent);
      else this.#times.delete(other);
    }
  }

  allow(key: string, now: number): boolean {
    this.prune(now);
    const times = this.#times.get(key) ?? [];
    if (times.length >= this.max) return false;
    this.#times.set(key, [...times, now]);
    return true;
  }
}

/**
 * Runs a task once per key within `windowMs`. A second call gets the result of
 * the first, also while that is still running. Results that `keep` turns down
 * are forgotten at once, so that trying again works.
 */
export class OnceOnly<T> {
  #runs = new Map<string, { since: number; result: Promise<T> }>();

  constructor(
    private readonly windowMs: number,
    private readonly keep: (result: T) => boolean,
  ) {}

  get size(): number {
    return this.#runs.size;
  }

  prune(now: number): void {
    for (const [key, { since }] of this.#runs) if (now - since >= this.windowMs) this.#runs.delete(key);
  }

  async run(key: string, now: number, task: () => Promise<T>): Promise<T> {
    this.prune(now);
    const earlier = this.#runs.get(key);
    if (earlier) return earlier.result;
    const run = { since: now, result: task() };
    this.#runs.set(key, run);
    let kept = false;
    try {
      const result = await run.result;
      kept = this.keep(result);
      return result;
    } finally {
      if (!kept && this.#runs.get(key) === run) this.#runs.delete(key);
    }
  }
}
