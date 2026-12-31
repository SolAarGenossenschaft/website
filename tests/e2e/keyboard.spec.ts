import { expect, test, type Locator, type Page } from '@playwright/test';

/** Presses Tab until the element has the focus. */
async function tabTo(page: Page, target: Locator, key = 'Tab') {
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press(key);
    if (await target.evaluate((element) => element === document.activeElement)) return;
  }
  throw new Error('not reachable with the keyboard');
}

test('dialog', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const link = page.locator('nav').getByRole('link', { name: 'Offerte anfragen' });
  await tabTo(page, link);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await tabTo(page, page.getByLabel('E-Mail-Adresse'));
  await page.keyboard.type('zoe@example.org');
  await tabTo(page, page.getByLabel('Ladestation'));
  await page.keyboard.press('Space');
  await expect(page.getByLabel('Ladestation')).toBeChecked();
  await tabTo(page, page.getByRole('button', { name: 'Absenden' }));
  // The focus stays inside the dialog.
  await tabTo(page, page.getByLabel('E-Mail-Adresse'));
  await tabTo(page, page.getByRole('button', { name: 'Schliessen' }), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(link).toBeFocused();
});

test('mobile menu', async ({ page }) => {
  await page.setViewportSize({ width: 479, height: 900 });
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Menü' });
  await expect(button).toBeEnabled();
  await tabTo(page, button);
  await page.keyboard.press('Enter');
  await tabTo(page, page.getByRole('dialog').getByRole('link', { name: 'Unser Angebot' }));
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(button).toBeFocused();
});

test('slider', async ({ page }) => {
  await page.goto('/');
  const active = page.locator('[data-slide][data-active]');
  const toggle = page.getByRole('button', { name: /^Bildwechsel/ });
  await tabTo(page, toggle);
  await page.keyboard.press('Space');
  await expect(toggle).toHaveAccessibleName('Bildwechsel starten');
  const before = Number(await active.getAttribute('data-slide'));
  await page.keyboard.press('ArrowRight');
  await expect(active).toHaveAttribute('data-slide', String((before + 1) % 5));
  await tabTo(page, page.getByRole('button', { name: 'Vorheriges Bild' }), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(active).toHaveAttribute('data-slide', String(before));
});
