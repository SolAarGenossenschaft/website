import { expect, test } from '@playwright/test';

const url = '/api/offerte';

test('a form from the site itself is checked and gets field errors', async ({ request, baseURL }) => {
  const response = await request.post(url, { headers: { Origin: baseURL! }, form: { email: 'foo' } });
  expect(response.status()).toBe(422);
  expect((await response.json()).errors).toHaveProperty('email');
});

test('a form from another site is refused', async ({ request }) => {
  const response = await request.post(url, { headers: { Origin: 'https://evil.test' }, form: { email: 'foo' } });
  expect(response.status()).toBe(403);
});

test('a body over the size limit is refused', async ({ request, baseURL }) => {
  const response = await request.post(url, { headers: { Origin: baseURL! }, form: { message: 'x'.repeat(70_000) } });
  expect(response.status()).toBe(413);
  expect(await response.json()).toEqual({ status: 'oversized' });
});
