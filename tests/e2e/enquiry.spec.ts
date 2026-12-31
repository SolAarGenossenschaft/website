import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:18025';
const FAILED = { status: 502, json: { status: 'failed' } };

// Tests run at the same time and share one mail server: each has its own
// sender address to find its mail, and its own visitor address for the rate limit.
let email = '';
test.beforeEach(async ({ context }) => {
  const id = crypto.randomUUID();
  email = `zoe-${id}@example.org`;
  await context.setExtraHTTPHeaders({ 'x-envoy-external-address': id });
});

type Received = { Subject: string; ReplyTo: { Name: string; Address: string }[] };
async function mails(): Promise<Received[]> {
  const response = await fetch(`${MAILPIT}/api/v1/messages?limit=500`);
  const { messages } = (await response.json()) as { messages: Received[] };
  return messages.filter((mail) => mail.ReplyTo.some(({ Address }) => Address === email));
}

/** Enters the minimum, then waits until the form no longer looks sent by a robot. */
async function fill(page: Page) {
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel('PV-Anlage').check();
  await page.getByLabel('Vorname').fill('Zoë');
  await page.getByLabel('Nachname').fill('Müller');
  await page.getByLabel('Adresse', { exact: true }).fill('Dorfstrasse 1');
  await page.getByLabel('PLZ').fill('5000');
  await page.getByLabel('Ort', { exact: true }).fill('Aarau');
  await page.waitForTimeout(3100);
}

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Offerte anfragen' });
const send = (page: Page) => page.getByRole('button', { name: 'Absenden' });
const thanks = (page: Page) => page.getByRole('heading', { name: /^Danke/ });

/** Loads a page and waits until its scripts have taken over. */
async function load(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

/** Opens the dialog. Before its script has loaded, the link would lead to /offerte. */
async function open(page: Page, where = '[data-section=hero]', name = /Offerte anfragen/i) {
  await load(page, '/');
  await page.locator(where).getByRole('link', { name }).first().click();
  await expect(dialog(page)).toBeVisible();
}

for (const where of ['nav', '[data-section=hero]', '#angebot', '#kontakt']) {
  test(`opens from ${where}`, async ({ page }) => {
    await open(page, where);
    await expect(page).toHaveURL(/\/(#.*)?$/);
    await expect(page.getByLabel(/Genossenschafter/)).not.toBeChecked();
  });
}

test('membership is ticked from the contact section', async ({ page }) => {
  await open(page, '#kontakt', /Mitglied werden/i);
  await expect(page.getByLabel(/Genossenschafter/)).toBeChecked();
});

test('a click with Ctrl opens the page in a new tab, not the dialog', async ({ page, context }) => {
  await load(page, '/');
  const opened = context.waitForEvent('page');
  await page.locator('nav').getByRole('link', { name: 'Offerte anfragen' }).click({ modifiers: ['ControlOrMeta'] });
  await expect(await opened).toHaveURL(/\/offerte$/);
  await expect(dialog(page)).toBeHidden();
});

test('sends and confirms', async ({ page }) => {
  await open(page);
  await fill(page);
  await send(page).click();
  await expect(thanks(page)).toBeVisible();
  await expect(thanks(page)).toBeFocused();
  const received = await mails();
  expect(received).toHaveLength(1);
  expect(received[0]).toMatchObject({
    Subject: 'Offertanfrage: Zoë Müller, Aarau',
    ReplyTo: [{ Name: 'Zoë Müller', Address: email }],
  });
  // The next enquiry starts empty.
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await page.locator('nav').getByRole('link', { name: 'Offerte anfragen' }).click();
  await expect(page.getByLabel('Vorname')).toHaveValue('');
});

test('double submit sends one mail', async ({ page }) => {
  await open(page);
  await fill(page);
  await send(page).dblclick();
  await expect(thanks(page)).toBeVisible();
  expect(await mails()).toHaveLength(1);
});

test('pressing Enter twice sends one mail', async ({ page }) => {
  await open(page);
  await fill(page);
  await page.getByLabel('Vorname').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(thanks(page)).toBeVisible();
  expect(await mails()).toHaveLength(1);
});

test('shows errors at the field and keeps input', async ({ page }) => {
  await open(page);
  await fill(page);
  const field = page.getByLabel('E-Mail-Adresse');
  await field.fill('foo');
  await send(page).click();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription('Bitte prüfe deine E-Mail-Adresse.');
  await expect(field).toBeFocused();
  // The focused field looks different from the other fields with an error.
  await page.getByLabel('Vorname').fill('');
  await send(page).click();
  await expect(field).toBeFocused();
  const ring = (label: string) => page.getByLabel(label).evaluate((element) => getComputedStyle(element).boxShadow);
  await expect.poll(async () => (await ring('E-Mail-Adresse')) !== (await ring('Vorname'))).toBe(true);
  await page.getByLabel('Vorname').fill('Zoë');
  await expect(field).toHaveValue('foo');
  await expect(page.getByLabel('Vorname')).toHaveValue('Zoë');
  await expect(page.getByLabel('PV-Anlage')).toBeChecked();
  expect(await mails()).toHaveLength(0);
});

test('keeps the text when closed and reopened', async ({ page }) => {
  await open(page);
  await page.getByLabel(/Nachricht/).fill('Zeile 1\nZeile 2');
  await page.getByLabel('Ladestation').check();
  await page.getByLabel(/Kanton/).selectOption('Solothurn');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator('[data-section=hero]').getByRole('link', { name: 'Offerte anfragen' })).toBeFocused();
  await page.locator('nav').getByRole('link', { name: 'Offerte anfragen' }).click();
  await expect(page.getByLabel(/Nachricht/)).toHaveValue('Zeile 1\nZeile 2');
  await expect(page.getByLabel('Ladestation')).toBeChecked();
  await expect(page.getByLabel(/Kanton/)).toHaveValue('Solothurn');
});

const failures = {
  'mail server down': FAILED,
  rejected: { status: 400, json: { status: 'rejected' } },
  limited: { status: 429, json: { status: 'limited' } },
  'an unknown answer': { status: 503, json: { message: 'no healthy upstream' } },
  'an answer that is not ours': { status: 200, body: '<html>Wartung</html>' },
};
for (const [name, answer] of Object.entries(failures)) {
  test(`${name}: shows kontakt@solaar.ch and keeps the text`, async ({ page }) => {
    await page.route('**/api/offerte', (route) => route.fulfill(answer));
    await open(page);
    await fill(page);
    await page.getByLabel(/Nachricht/).fill('Mein Dach');
    await send(page).click();
    await expect(page.getByRole('alert')).toContainText('kontakt@solaar.ch');
    await expect(page.getByLabel(/Nachricht/)).toHaveValue('Mein Dach');
    await expect(thanks(page)).toBeHidden();
    // Trying again works.
    await page.unroute('**/api/offerte');
    await send(page).click();
    await expect(thanks(page)).toBeVisible();
    expect(await mails()).toHaveLength(1);
  });
}

test('gives up when there is no answer', async ({ page }) => {
  await page.clock.install();
  await page.route('**/api/offerte', () => {});
  await open(page);
  await fill(page);
  await page.clock.fastForward(4000);
  await send(page).click();
  await expect(page.getByRole('button', { name: 'Wird gesendet' })).toBeDisabled();
  await page.clock.fastForward(20_000);
  await expect(page.getByRole('alert')).toContainText('kontakt@solaar.ch');
  await expect(page.getByLabel('Vorname')).toHaveValue('Zoë');
});

test('a filled trap field never claims success', async ({ page }) => {
  await open(page);
  await fill(page);
  await page.locator('input[name=website]').evaluate((input: HTMLInputElement) => { input.value = 'x'; });
  await send(page).click();
  await expect(page.getByRole('alert')).toContainText('kontakt@solaar.ch');
  await expect(thanks(page)).toBeHidden();
  expect(await mails()).toHaveLength(0);
});

test('after the trap field was filled, trying again works', async ({ page }) => {
  await open(page);
  await fill(page);
  await page.locator('input[name=website]').evaluate((input: HTMLInputElement) => { input.value = 'x'; });
  await send(page).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await send(page).click();
  await expect(thanks(page)).toBeVisible();
});

test('reading the Datenschutz page keeps the text', async ({ page, context }) => {
  await open(page);
  await page.getByLabel(/Nachricht/).fill('Mein Dach');
  const opened = context.waitForEvent('page');
  await dialog(page).getByRole('link', { name: /Datenschutz/ }).click();
  await expect(await opened).toHaveURL(/\/datenschutz$/);
  await expect(page.getByLabel(/Nachricht/)).toHaveValue('Mein Dach');
});

test('closed while sending: the thanks appear on reopening, once', async ({ page }) => {
  let answer = () => {};
  const wait = new Promise<void>((resolve) => { answer = resolve; });
  await page.route('**/api/offerte', async (route) => { await wait; await route.continue(); });
  await open(page);
  await fill(page);
  await send(page).click();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  const answered = page.waitForResponse('**/api/offerte');
  answer();
  await answered;
  const link = page.locator('nav').getByRole('link', { name: 'Offerte anfragen' });
  await link.click();
  await expect(thanks(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await link.click();
  await expect(page.getByLabel('Vorname')).toHaveValue('');
});

test('the page /offerte sends with JavaScript', async ({ page }) => {
  await load(page, '/offerte?mitglied=1');
  await expect(page.getByLabel(/Genossenschafter/)).toBeChecked();
  await fill(page);
  await send(page).click();
  await expect(thanks(page)).toBeVisible();
  expect(await mails()).toHaveLength(1);
});

test('no accessibility findings', async ({ page }) => {
  await open(page);
  // Wait for the opening animation: half-transparent text has too little contrast.
  await dialog(page).evaluate((element) => Promise.all(element.getAnimations({ subtree: true }).map((a) => a.finished)));
  await send(page).click();
  await expect(page.getByLabel('Vorname')).toHaveAttribute('aria-invalid', 'true');
  expect((await new AxeBuilder({ page }).include('[role=dialog]').analyze()).violations).toEqual([]);
  await page.goto('/offerte');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

for (const width of [1384, 800, 360]) {
  test(`the form fits at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await open(page, 'nav');
    await send(page).scrollIntoViewIfNeeded();
    await expect(send(page)).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Schliessen' })).toBeInViewport();
    expect(await dialog(page).evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.goto('/offerte');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('button leads to /offerte and the form works', async ({ page }) => {
    await page.goto('/');
    await page.locator('nav').getByRole('link', { name: 'Offerte anfragen' }).click();
    await expect(page).toHaveURL(/\/offerte$/);
    await fill(page);
    await send(page).click();
    await expect(thanks(page)).toBeVisible();
    await expect(page).toHaveURL(/\/offerte\?gesendet=1$/);
    expect(await mails()).toHaveLength(1);
  });

  test('double click sends one mail', async ({ page }) => {
    await page.goto('/offerte');
    await fill(page);
    await send(page).dblclick();
    await expect(thanks(page)).toBeVisible();
    expect(await mails()).toHaveLength(1);
    await page.getByRole('link', { name: 'Weitere Anfrage' }).click();
    await expect(page.getByLabel('Vorname')).toHaveValue('');
  });

  test('a quick correction is not taken for a robot', async ({ page }) => {
    await page.goto('/offerte');
    await fill(page);
    await page.getByLabel('E-Mail-Adresse').fill('zoe@example');
    await send(page).click();
    await expect(page.getByLabel('E-Mail-Adresse')).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('E-Mail-Adresse').fill(email);
    await send(page).click();
    await expect(thanks(page)).toBeVisible();
  });

  test('errors keep the input', async ({ page }) => {
    await page.goto('/offerte');
    await fill(page);
    // Passes the browser's own check, but not ours.
    await page.getByLabel('E-Mail-Adresse').fill('zoe@example');
    await page.getByLabel(/Nachricht/).fill('Zeile 1\nZeile 2 <b>');
    await page.getByLabel(/Kanton/).selectOption('Aargau');
    const [response] = await Promise.all([page.waitForResponse('**/offerte'), send(page).click()]);
    expect(response.status()).toBe(422);
    await expect(page.getByLabel('E-Mail-Adresse')).toHaveAccessibleDescription('Bitte prüfe deine E-Mail-Adresse.');
    await expect(page.getByLabel('E-Mail-Adresse')).toHaveValue('zoe@example');
    await expect(page.getByLabel(/Nachricht/)).toHaveValue('Zeile 1\nZeile 2 <b>');
    await expect(page.getByLabel(/Kanton/)).toHaveValue('Aargau');
    await expect(page.getByLabel('PV-Anlage')).toBeChecked();
    expect(await mails()).toHaveLength(0);
  });
});
