import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleEnquiry, readForm, type Result } from '../../src/lib/enquiry/handle';
import type { Mail } from '../../src/lib/enquiry/mail';
import { OnceOnly, RateLimiter } from '../../src/lib/enquiry/spam';
import { form, NOW } from './enquiry-form';

const newDeps = () => ({
  send: vi.fn<(mail: Mail) => Promise<void>>(async () => {}),
  log: vi.fn<(message: string) => void>(),
  limiter: new RateLimiter(5, 600_000),
  once: new OnceOnly<Result>(600_000, (result) => result.status === 'sent'),
  now: () => NOW,
  cfg: { from: 'website@solaar.ch', to: 'kontakt@solaar.ch' },
});
let deps = newDeps();
beforeEach(() => { deps = newDeps(); });

describe('handleEnquiry', () => {
  it('sends once and reports success', async () => {
    expect(await handleEnquiry(form(), 'a', deps)).toEqual({ status: 'sent' });
    expect(deps.send).toHaveBeenCalledTimes(1);
    expect(deps.send.mock.calls[0]![0].subject).toBe('Offertanfrage: Zoë Müller, Aarau');
  });
  it('reports success only after the mail server has accepted the mail', async () => {
    let accept = () => {};
    deps.send.mockReturnValue(new Promise((resolve) => { accept = resolve; }));
    let done = false;
    const result = handleEnquiry(form(), 'a', deps).finally(() => { done = true; });
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(done).toBe(false);
    accept();
    expect(await result).toEqual({ status: 'sent' });
  });
  it('sends the same form only once, also while the first is still being sent', async () => {
    let accept = () => {};
    deps.send.mockReturnValue(new Promise((resolve) => { accept = resolve; }));
    const both = [handleEnquiry(form({ sentAt: String(NOW) }), 'a', deps), handleEnquiry(form({ sentAt: String(NOW + 5) }), 'a', deps)];
    accept();
    expect(await Promise.all(both)).toEqual([{ status: 'sent' }, { status: 'sent' }]);
    expect(await handleEnquiry(form(), 'a', deps)).toEqual({ status: 'sent' });
    expect(deps.send).toHaveBeenCalledTimes(1);
  });
  it('sends a changed form, and the same form again after a failure', async () => {
    deps.send.mockRejectedValueOnce(new Error('down'));
    expect(await handleEnquiry(form(), 'a', deps)).toEqual({ status: 'failed' });
    expect(await handleEnquiry(form(), 'a', deps)).toEqual({ status: 'sent' });
    expect(await handleEnquiry(form({ message: 'Nachtrag' }), 'a', deps)).toEqual({ status: 'sent' });
    expect(deps.send).toHaveBeenCalledTimes(3);
  });
  it('trap field never claims success', async () => {
    expect(await handleEnquiry(form({ website: 'x' }), 'a', deps)).toEqual({ status: 'rejected' });
    expect(deps.send).not.toHaveBeenCalled();
  });
  it('returns the field errors', async () => {
    expect(await handleEnquiry(form({ city: '' }), 'a', deps)).toEqual({
      status: 'invalid',
      errors: { city: 'Bitte gib deinen Ort an.' },
    });
    expect(deps.send).not.toHaveBeenCalled();
  });
  it('reports a failed mail server and logs no personal data', async () => {
    deps.send.mockRejectedValue(Object.assign(new Error('550 zoe@example.org refused'), { code: 'EENVELOPE', responseCode: 550 }));
    expect(await handleEnquiry(form(), 'a', deps)).toEqual({ status: 'failed' });
    expect(deps.log).toHaveBeenCalledTimes(1);
    expect(deps.log.mock.calls[0]![0]).toMatch(/EENVELOPE.*550/);
    expect(JSON.stringify(deps.log.mock.calls)).not.toMatch(/zoe|Müller|Aarau/);
  });
  it('limits per visitor; invalid input does not count', async () => {
    for (let i = 0; i < 9; i++) await handleEnquiry(form({ email: '' }), 'a', deps);
    for (let i = 0; i < 5; i++) expect((await handleEnquiry(form({ message: `${i}` }), 'a', deps)).status).toBe('sent');
    expect((await handleEnquiry(form({ message: 'x' }), 'a', deps)).status).toBe('limited');
    expect((await handleEnquiry(form({ message: 'x' }), 'b', deps)).status).toBe('sent');
  });
});

describe('readForm', () => {
  const post = (body: BodyInit, headers: HeadersInit = {}) =>
    new Request('http://localhost/api/offerte', { method: 'POST', body, headers, duplex: 'half' } as RequestInit);
  const chunks = (count: number) =>
    new ReadableStream({
      start(controller) {
        for (let i = 0; i < count; i++) controller.enqueue(new Uint8Array(100));
        controller.close();
      },
    });

  it('reads both encodings of a form', async () => {
    const multipart = await readForm(post(form()), 10_000);
    const encoded = await readForm(post(new URLSearchParams({ city: 'Zürich' })), 10_000);
    expect(multipart).toBeInstanceOf(FormData);
    expect((multipart as FormData).get('firstName')).toBe('Zoë');
    expect((encoded as FormData).get('city')).toBe('Zürich');
  });
  it('refuses a body over the limit, also without a declared length', async () => {
    expect(await readForm(post('x'.repeat(301), { 'content-length': '301' }), 300)).toEqual({ status: 'oversized' });
    expect(await readForm(post(chunks(4)), 300)).toEqual({ status: 'oversized' });
  });
  it('refuses a body that is not a form', async () =>
    expect(await readForm(post('{}', { 'content-type': 'application/json' }), 300)).toEqual({ status: 'rejected' }));
});
