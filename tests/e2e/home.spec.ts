import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { figureCount, projects, team } from './content';

const anchors = ['was-wir-tun', 'projekte', 'angebot', 'team', 'mitglied', 'kontakt'];

test('all sections in order', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('section[id]').evaluateAll((s) => s.map((e) => e.id))).toEqual(anchors);
});

test('all key figures', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main dl').first().locator('dt')).toHaveCount(figureCount());
});

test('accessible', async ({ page }) => {
  await page.goto('/');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('featured projects and team', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#projekte article h3')).toHaveText(
    projects().filter(({ featured }) => featured === 'true').map(({ title }) => title!),
  );
  await expect(page.locator('#team article')).toHaveCount(team().length);
  await expect(page.getByRole('link', { name: /Alle Projekte/ })).toHaveAttribute('href', '/projekte');
});

test('no phone number, initials where a photo is missing', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('123 45 67');
  for (const { name, photo } of team()) {
    const card = page.locator('#team article').filter({ has: page.getByRole('heading', { name, exact: true }) });
    await expect(card.locator('img'), name).toHaveCount(photo ? 1 : 0);
    if (!photo) await expect(card).toContainText(name!.split(' ').map((part) => part[0]).join(''));
  }
});

test.describe('slider', () => {
  const current = (page: import('@playwright/test').Page) =>
    page.locator('[data-slide][data-active]').getAttribute('data-slide');

  test('moves on by itself', async ({ page }) => {
    await page.goto('/');
    expect(await current(page)).toBe('0');
    await expect(page.locator('[data-slide="1"][data-active]')).toBeVisible({ timeout: 6000 });
  });

  test('stands still with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const before = await current(page);
    await page.waitForTimeout(4000);
    expect(await current(page)).toBe(before);
  });

  test('is endless and stops for good once used', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Vorheriges Bild' }).click();
    expect(await current(page)).toBe('4');
    await page.getByRole('button', { name: 'Nächstes Bild' }).click();
    expect(await current(page)).toBe('0');
    await page.keyboard.press('ArrowRight');
    expect(await current(page)).toBe('1');
    await page.waitForTimeout(4000);
    expect(await current(page)).toBe('1');
  });

  test('can be paused', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Bildwechsel anhalten' }).click();
    const before = await current(page);
    await page.waitForTimeout(4000);
    expect(await current(page)).toBe(before);
    await expect(page.getByRole('button', { name: 'Bildwechsel starten' })).toBeVisible();
  });
});

for (const width of [1384, 1024, 800, 767, 479, 360])
  test(`no sideways scrolling at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
