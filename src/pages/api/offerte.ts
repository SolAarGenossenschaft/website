import type { APIRoute } from 'astro';
import { HTTP_STATUS } from '$lib/enquiry/handle';
import { processRequest } from '$lib/enquiry/server';

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const result = await processRequest(request, clientAddress);
  return Response.json(result, { status: HTTP_STATUS[result.status] });
};
