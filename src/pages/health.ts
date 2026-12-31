import type { APIRoute } from 'astro';

// Says only that the web server answers. It must not depend on the mail server.
export const GET: APIRoute = () => new Response('ok', { headers: { 'Content-Type': 'text/plain' } });
