import { describe, expect, it } from 'vitest';
import { isSuspicious, OnceOnly, RateLimiter } from '../../src/lib/enquiry/spam';
import { form, NOW } from './enquiry-form';

describe('isSuspicious', () => {
  it('lets a normal enquiry through', () => expect(isSuspicious(form(), NOW)).toBe(false));
  it('notices the filled trap field', () => expect(isSuspicious(form({ website: 'x' }), NOW)).toBe(true));
  it.each([['', true], ['abc', true], [NOW - 2999, true], [NOW + 1, true], [NOW - 3000, false]])('startedAt %s', (value, bad) =>
    expect(isSuspicious(form({ startedAt: String(value) }), NOW)).toBe(bad));
  it('notices a missing startedAt', () => {
    const data = form();
    data.delete('startedAt');
    expect(isSuspicious(data, NOW)).toBe(true);
  });
  // With JavaScript both times come from the visitor's clock, which can be wrong.
  it.each([[3_600_000, 2999, true], [3_600_000, 3000, false], [-3_600_000, 2999, true], [-3_600_000, 3000, false]])(
    'visitor clock off by %s ms, form open for %s ms',
    (offset, open, bad) => {
      const sentAt = NOW + offset;
      expect(isSuspicious(form({ startedAt: String(sentAt - open), sentAt: String(sentAt) }), NOW)).toBe(bad);
    },
  );
  it('notices a sentAt that is no number', () =>
    expect(isSuspicious(form({ sentAt: 'abc' }), NOW)).toBe(true));
});

describe('RateLimiter', () => {
  it('allows again once the window has passed', () => {
    const limiter = new RateLimiter(2, 1000);
    expect([0, 1, 2, 999].map((now) => limiter.allow('a', now))).toEqual([true, true, false, false]);
    expect(limiter.allow('a', 1000)).toBe(true);
    expect(limiter.allow('a', 1000)).toBe(false);
  });
  it('counts each visitor separately', () => {
    const limiter = new RateLimiter(1, 1000);
    expect(limiter.allow('a', 0)).toBe(true);
    expect(limiter.allow('b', 0)).toBe(true);
  });
  it('forgets visitors whose window has passed', () => {
    const limiter = new RateLimiter(1, 1000);
    for (let i = 0; i < 100; i++) limiter.allow(`visitor ${i}`, 0);
    limiter.allow('later', 1000);
    expect(limiter.size).toBe(1);
  });
  it('forgets them without a further visitor too', () => {
    const limiter = new RateLimiter(1, 1000);
    limiter.allow('a', 0);
    limiter.prune(999);
    expect(limiter.size).toBe(1);
    limiter.prune(1000);
    expect(limiter.size).toBe(0);
  });
});

describe('OnceOnly', () => {
  it('forgets after the window', async () => {
    const once = new OnceOnly<string>(1000, () => true);
    expect(await once.run('a', 0, async () => 'first')).toBe('first');
    expect(await once.run('a', 999, async () => 'second')).toBe('first');
    once.prune(1000);
    expect(once.size).toBe(0);
    expect(await once.run('a', 1000, async () => 'third')).toBe('third');
  });
});
