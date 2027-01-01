import { defineConfig, envField, fontProviders } from 'astro/config';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';
import svelte from '@astrojs/svelte';
import tailwindcss from '@tailwindcss/vite';

// "secret" means: read when the server starts, never baked into the build.
const runtime = { context: 'server', access: 'secret' };

const moved = (destination) => ({ status: 301, destination });

export default defineConfig({
  site: 'https://www.solaar.ch',
  output: 'server',
  adapter: node({ mode: 'standalone', bodySizeLimit: 131072 }),
  // The sitemap names the pages as the canonical links do, without a final slash.
  integrations: [svelte(), sitemap({ serialize: (item) => ({ ...item, url: item.url.replace(/(?<!\.ch)\/$/, '') }) })],
  // Addresses of the old website.
  redirects: {
    '/selbstbau': moved('/#mitglied'),
    '/referenzen': moved('/projekte'),
    '/galerie': moved('/projekte'),
    '/kontakt': moved('/#kontakt'),
    '/mitglied-werden': moved('/offerte?mitglied=1'),
    '/über-uns': moved('/#team'),
  },
  security: {
    allowedDomains: [
      { hostname: 'www.solaar.ch', protocol: 'https' },
      // The browser tests, on this machine and against the container.
      { hostname: '127.0.0.1', protocol: 'http' },
    ],
  },
  env: {
    schema: {
      SMTP_HOST: envField.string({ ...runtime, default: 'localhost' }),
      SMTP_PORT: envField.number({ ...runtime, default: 587 }),
      SMTP_USER: envField.string({ ...runtime, optional: true }),
      SMTP_PASSWORD: envField.string({ ...runtime, optional: true }),
      SMTP_REQUIRE_TLS: envField.boolean({ ...runtime, default: true }),
      MAIL_FROM: envField.string({ ...runtime, default: 'website@solaar.ch' }),
      MAIL_TO: envField.string({ ...runtime, default: 'kontakt@solaar.ch' }),
      SITE_INDEXABLE: envField.boolean({ ...runtime, default: false }),
    },
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Inter',
      cssVariable: '--font-inter',
      weights: [400, 500, 600, 700],
      styles: ['normal'],
      subsets: ['latin'],
    },
    {
      provider: fontProviders.fontsource(),
      name: 'Arimo',
      cssVariable: '--font-arimo',
      weights: [400, 700],
      styles: ['normal'],
      subsets: ['latin'],
    },
    {
      provider: fontProviders.fontsource(),
      name: 'Ubuntu',
      cssVariable: '--font-ubuntu',
      weights: [300, 400, 500],
      styles: ['normal'],
      subsets: ['latin'],
    },
  ],
  vite: {
    // Everything the server needs goes into dist, so that the container needs no
    // node_modules: they are 228 MB, nearly all of it for building.
    ssr: { noExternal: true },
    plugins: [tailwindcss()],
    resolve: { noExternal: ['@lucide/svelte', 'bits-ui', 'runed', 'svelte-toolbelt'] },
  },
});
