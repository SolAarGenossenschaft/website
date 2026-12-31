const MIN_FILL_TIME_MS = 3000;

/** The trap field is filled, or the form was sent faster than a person can type. */
export function isSuspicious(data: FormData, now: number): boolean {
  if (data.get('website')) return true;
  const startedAt = data.get('startedAt');
  if (typeof startedAt !== 'string' || !/^\d+$/.test(startedAt)) return true;
  return now - Number(startedAt) < MIN_FILL_TIME_MS;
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

  allow(key: string, now: number): boolean {
    for (const [other, times] of this.#times) {
      const recent = times.filter((time) => now - time < this.windowMs);
      if (recent.length > 0) this.#times.set(other, recent);
      else this.#times.delete(other);
    }
    const times = this.#times.get(key) ?? [];
    if (times.length >= this.max) return false;
    this.#times.set(key, [...times, now]);
    return true;
  }
}
