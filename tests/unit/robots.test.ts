import { expect, it } from 'vitest';
import { robotsTxt } from '../../src/lib/robots';

it('closes the preview and does not name the sitemap', () => {
  expect(robotsTxt(false, 'https://www.solaar.ch')).toBe('User-agent: *\nDisallow: /\n');
});
it('opens the live site and names the sitemap', () => {
  expect(robotsTxt(true, 'https://www.solaar.ch')).toBe(
    'User-agent: *\nAllow: /\n\nSitemap: https://www.solaar.ch/sitemap-index.xml\n',
  );
});
