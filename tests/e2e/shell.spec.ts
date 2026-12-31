import { expect, test } from '@playwright/test';

test('health', async ({ request }) => {
  const r = await request.get('/health');
  expect(r.status()).toBe(200);
  expect(await r.text()).toBe('ok');
});

test('robots keeps the preview out of search engines', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /');
});

test('unknown page', async ({ page }) => {
  expect((await page.goto('/gibt-es-nicht'))!.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Diese Seite gibt es nicht');
});

test('mobile menu', async ({ page }) => {
  await page.setViewportSize({ width: 479, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menü' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Projekte' }).click();
  await expect(page).toHaveURL(/#projekte$/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#projekte')).toBeInViewport();
});

test('no third parties', async ({ page, baseURL }) => {
  const foreign: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(baseURL!) && !r.url().startsWith('data:')) foreign.push(r.url());
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(foreign).toEqual([]);
});
