import type { APIRoute } from 'astro';
import { SITE_INDEXABLE } from 'astro:env/server';
import { robotsTxt } from '$lib/robots';

export const GET: APIRoute = ({ site }) =>
  new Response(robotsTxt(SITE_INDEXABLE, site!.href), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
