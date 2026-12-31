import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { documentCount, projects } from './content';

const pages = ['/', '/offerte', '/projekte', '/dokumente', '/impressum', '/datenschutz', '/gibt-es-nicht'];

const moved: [from: string, to: string][] = [
  ['/selbstbau', '/#mitglied'],
  ['/referenzen', '/projekte'],
  ['/galerie', '/projekte'],
  ['/kontakt', '/#kontakt'],
  ['/mitglied-werden', '/offerte?mitglied=1'],
  ['/%C3%BCber-uns', '/#team'],
];
for (const [from, to] of moved) {
  test(`${from} moved`, async ({ request }) => {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers().location).toBe(to);
  });
}

test('all projects, each with photo and power', async ({ page }) => {
  await page.goto('/projekte');
  await expect(page.locator('article h2')).toHaveText(projects().map(({ title }) => title!));
  for (const card of await page.locator('article').all()) {
    await expect(card.locator('img')).toHaveCount(1);
    await expect(card).toContainText('kWp');
  }
});

test('every document can be downloaded', async ({ page, request }) => {
  await page.goto('/dokumente');
  const links = await page
    .locator('main a[download]')
    .evaluateAll((anchors) => anchors.map((a) => (a as HTMLAnchorElement).href));
  expect(links).toHaveLength(documentCount());
  for (const link of links) {
    const response = await request.get(link);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('application/pdf');
  }
});

for (const path of pages) {
  test(`accessible: ${path}`, async ({ page }) => {
    await page.goto(path);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
  for (const width of [800, 360]) {
    test(`no sideways scrolling at ${width}: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}

test('no dead internal links, and every page can be reached', async ({ page, baseURL }) => {
  const links = new Set<string>();
  const ids = new Map<string, string[]>();
  for (const path of pages) {
    await page.goto(path);
    ids.set(path, await page.locator('[id]').evaluateAll((elements) => elements.map((e) => e.id)));
    const hrefs = await page.locator('a[href]').evaluateAll((a) => a.map((e) => (e as HTMLAnchorElement).href));
    hrefs.filter((href) => href.startsWith(baseURL!)).forEach((href) => links.add(href));
  }
  const reached = new Set<string>();
  for (const link of links) {
    const { pathname, hash } = new URL(link);
    reached.add(pathname);
    if (hash) expect(ids.get(pathname), link).toContain(decodeURIComponent(hash.slice(1)));
    else expect((await page.request.get(link)).status(), link).toBeLessThan(400);
  }
  for (const path of pages.filter((path) => path !== '/gibt-es-nicht')) expect([...reached]).toContain(path);
});

test('the sitemap names each page by its canonical address', async ({ page, request }) => {
  const xml = await (await request.get('/sitemap-0.xml')).text();
  const listed = [...xml.matchAll(/<loc>([^<]+)/g)].map((match) => match[1]).sort();
  const canonical: string[] = [];
  for (const path of pages.filter((path) => path !== '/gibt-es-nicht')) {
    await page.goto(path);
    canonical.push((await page.locator('link[rel=canonical]').getAttribute('href'))!);
  }
  expect(listed).toEqual(canonical.sort());
});
