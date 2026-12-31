import { buildMail, type Mail, type MailConfig } from './mail';
import { parseEnquiry, type FieldErrors } from './schema';
import { isSuspicious, type RateLimiter } from './spam';

export type Result =
  | { status: 'sent' }
  | { status: 'invalid'; errors: FieldErrors }
  | { status: 'rejected' }
  | { status: 'limited' }
  | { status: 'oversized' }
  | { status: 'failed' };

export const HTTP_STATUS: Record<Result['status'], number> = {
  sent: 200,
  invalid: 422,
  rejected: 400,
  limited: 429,
  oversized: 413,
  failed: 502,
};

export type Deps = {
  send(mail: Mail): Promise<void>;
  limiter: RateLimiter;
  now(): number;
  log(message: string): void;
  cfg: MailConfig;
};

/** "sent" is only ever returned after the mail server has accepted the mail. */
export async function handleEnquiry(data: FormData, client: string, deps: Deps): Promise<Result> {
  const parsed = parseEnquiry(data);
  if (!parsed.ok) return { status: 'invalid', errors: parsed.errors };
  if (isSuspicious(data, deps.now())) return { status: 'rejected' };
  if (!deps.limiter.allow(client, deps.now())) return { status: 'limited' };
  try {
    await deps.send(buildMail(parsed.enquiry, deps.cfg));
  } catch (error) {
    // The message of the error can contain the visitor's address: log the codes only.
    const { code, responseCode } = (error ?? {}) as { code?: unknown; responseCode?: unknown };
    deps.log(`enquiry: sending failed, code=${code} responseCode=${responseCode}`);
    return { status: 'failed' };
  }
  return { status: 'sent' };
}

/** Reads a submitted form without ever holding more than `limit` bytes. */
export async function readForm(request: Request, limit: number): Promise<FormData | Result> {
  if (Number(request.headers.get('content-length')) > limit) return { status: 'oversized' };
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return { status: 'oversized' };
    }
    chunks.push(value);
  }
  try {
    const type = request.headers.get('content-type') ?? '';
    return await new Response(new Blob(chunks), { headers: { 'content-type': type } }).formData();
  } catch {
    return { status: 'rejected' };
  }
}
